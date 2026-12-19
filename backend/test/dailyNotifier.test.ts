// DynamoDB Localを使う結合テスト。事前に `docker compose up -d dynamodb-local` が必要。
import { after, before, beforeEach, mock, test } from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { createServer, Server } from "node:http";
import { AddressInfo } from "node:net";
import { DeleteTableCommand, DynamoDBClient } from "@aws-sdk/client-dynamodb";
import { PutCommand, ScanCommand, DeleteCommand } from "@aws-sdk/lib-dynamodb";

// 開発用のデータに触れないよう、実行ごとに専用のテーブルを使う
const prefix = `test-${process.pid}-${Date.now()}`;
Object.assign(process.env, {
  DYNAMODB_ENDPOINT: process.env.DYNAMODB_ENDPOINT || "http://localhost:8000",
  AWS_REGION: "ap-northeast-1",
  AWS_ACCESS_KEY_ID: "local",
  AWS_SECRET_ACCESS_KEY: "local",
  EVENTS_TABLE: `${prefix}-Events`,
  CHANNELS_TABLE: `${prefix}-Channels`,
  SEND_LOGS_TABLE: `${prefix}-SendLogs`,
  COUNTERS_TABLE: `${prefix}-Counters`,
});

// 定時実行の時刻: UTC 12/18 15:00 = JST 12/19 0:00
const SCHEDULED_RUN = new Date("2026-12-18T15:00:00Z");

let db: typeof import("../src/repositories/dynamoClient");
let runDailyNotifier: typeof import("../src/domain/dailyNotifier").runDailyNotifier;
let slack: Server;
let slackUrl: string;
let posted: string[] = [];

before(async () => {
  execFileSync(process.execPath, ["--import", "tsx", "src/cli/initTables.ts"], {
    env: process.env,
    stdio: "ignore",
  });
  db = await import("../src/repositories/dynamoClient");
  ({ runDailyNotifier } = await import("../src/domain/dailyNotifier"));

  // Slackの代わりに受信内容を記録するローカルサーバー
  slack = createServer((req, res) => {
    let body = "";
    req.on("data", (chunk) => (body += chunk));
    req.on("end", () => {
      posted.push(JSON.parse(body).text);
      res.end("ok");
    });
  });
  await new Promise<void>((resolve) => slack.listen(0, "127.0.0.1", resolve));
  slackUrl = `http://127.0.0.1:${(slack.address() as AddressInfo).port}/`;
});

beforeEach(async () => {
  posted = [];
  const { Items = [] } = await db.ddb.send(new ScanCommand({ TableName: db.TABLES.EVENTS }));
  for (const { event_id } of Items) {
    await db.ddb.send(new DeleteCommand({ TableName: db.TABLES.EVENTS, Key: { event_id } }));
  }
  mock.timers.reset();
  mock.timers.enable({ apis: ["Date"], now: SCHEDULED_RUN });
});

after(async () => {
  mock.timers.reset();
  slack.close();
  const client = new DynamoDBClient({ endpoint: process.env.DYNAMODB_ENDPOINT });
  for (const TableName of Object.values(db.TABLES)) {
    await client.send(new DeleteTableCommand({ TableName }));
  }
});

async function putChannel(channel_id: string, type = "SLACK") {
  await db.ddb.send(
    new PutCommand({
      TableName: db.TABLES.CHANNELS,
      Item: { channel_id, type, name: channel_id, enabled: true, config: { webhook_url: slackUrl } },
    })
  );
}

async function putEvent(event_id: string, channel_ids: string[]) {
  await db.ddb.send(
    new PutCommand({
      TableName: db.TABLES.EVENTS,
      Item: {
        event_id,
        title: event_id,
        category: "payment",
        recurrence_type: "MONTHLY",
        recurrence_config: { day: 19 },
        notify_offset_days: 0,
        mention_type: "NONE",
        slack_message: event_id,
        channel_ids,
        enabled: true,
      },
    })
  );
}

async function logsOf(eventId: string) {
  const { getLogsByEvent } = await import("../src/repositories/sendLogsRepository");
  return getLogsByEvent(eventId);
}

test("定時実行の後に同じ日のうちに再実行しても、二重送信しない", async () => {
  await putChannel("N-ok");
  await putEvent("E-rent", ["N-ok"]);

  await runDailyNotifier();
  mock.timers.setTime(new Date("2026-12-18T15:05:00Z").getTime());
  const second = await runDailyNotifier();

  assert.deepEqual(posted, ["E-rent"]);
  assert.equal(second.skipped, 1);
});

test("送信できない通知先があっても、失敗を記録して残りを送信する", async () => {
  await putChannel("N-ok");
  await putChannel("N-broken", "UNKNOWN");
  await putEvent("E-mixed", ["N-broken", "N-ok"]);
  await putEvent("E-other", ["N-ok"]);

  const summary = await runDailyNotifier();

  assert.deepEqual(posted.sort(), ["E-mixed", "E-other"]);
  assert.equal(summary.success, 2);
  assert.equal(summary.failure, 1);
  const failed = (await logsOf("E-mixed")).find((l) => l.channel_id === "N-broken");
  assert.equal(failed?.status, "FAILURE");
});

test("通知先の取得に失敗するイベントがあっても、他のイベントを送信する", async () => {
  await putChannel("N-ok");
  await putEvent("E-bad", [""]); // 空のキーはDynamoDBがエラーにする
  await putEvent("E-good", ["N-ok"]);

  const summary = await runDailyNotifier();

  assert.deepEqual(posted, ["E-good"]);
  assert.equal(summary.failure, 1);
});
