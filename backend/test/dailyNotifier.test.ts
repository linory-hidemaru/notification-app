// DynamoDB Localを使う結合テスト。事前に `docker compose up -d dynamodb-local` が必要。
import { after, before, beforeEach, mock, test } from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { createServer, Server } from "node:http";
import { AddressInfo } from "node:net";
import { DeleteTableCommand, DynamoDBClient } from "@aws-sdk/client-dynamodb";
import { PutCommand, ScanCommand, DeleteCommand, GetCommand, QueryCommand } from "@aws-sdk/lib-dynamodb";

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
  mock.restoreAll();
  const { Items = [] } = await db.ddb.send(new ScanCommand({ TableName: db.TABLES.EVENTS }));
  for (const { event_id } of Items) {
    await db.ddb.send(new DeleteCommand({ TableName: db.TABLES.EVENTS, Key: { event_id } }));
  }
  const logs = await db.ddb.send(new ScanCommand({ TableName: db.TABLES.SEND_LOGS }));
  for (const { log_id } of logs.Items ?? []) {
    await db.ddb.send(new DeleteCommand({ TableName: db.TABLES.SEND_LOGS, Key: { log_id } }));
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

async function putChannel(channel_id: string, type = "SLACK", url = slackUrl) {
  await db.ddb.send(
    new PutCommand({
      TableName: db.TABLES.CHANNELS,
      Item: { channel_id, type, name: channel_id, enabled: true, config: { webhook_url: url } },
    })
  );
}

async function putEvent(event_id: string, channel_ids: string[], overrides: object = {}) {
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
        ...overrides,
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

const ONCE_TODAY = { recurrence_type: "ONCE", recurrence_config: { date: "2026-12-19" } };

// SendLogsへの特定の操作だけを失敗させる（DynamoDBの一時的なエラーを再現）
function failSendLogs(command: typeof PutCommand | typeof QueryCommand) {
  const original = db.ddb.send.bind(db.ddb) as (c: any) => Promise<any>;
  mock.method(db.ddb, "send", async (c: any) => {
    if (c instanceof command && c.input.TableName === db.TABLES.SEND_LOGS) {
      throw new Error("temporary DynamoDB error");
    }
    return original(c);
  });
}

async function isEnabled(event_id: string) {
  const { Item } = await db.ddb.send(
    new GetCommand({ TableName: db.TABLES.EVENTS, Key: { event_id } })
  );
  return Item?.enabled;
}

test("送信を試みる前に失敗した単発イベントは、無効化しない", async () => {
  await putChannel("N-ok");
  await putEvent("E-once", ["N-ok"], ONCE_TODAY);
  failSendLogs(QueryCommand);

  await runDailyNotifier();

  assert.deepEqual(posted, []);
  assert.equal(await isEnabled("E-once"), true);
});

test("内部エラーがあれば、残りを送信した後でLambdaをエラー終了させる（再試行のため）", async () => {
  await putChannel("N-ok");
  await putEvent("E-bad", [""]);
  await putEvent("E-good", ["N-ok"]);
  const { handler } = await import("../src/handlers/dailyNotifier");

  await assert.rejects(handler(), /1 internal error/);
  assert.deepEqual(posted, ["E-good"]);
});

test("送信後のログ書き込みに失敗した場合は、二重送信を避けるためエラー終了させない", async () => {
  await putChannel("N-ok");
  await putEvent("E-once", ["N-ok"], ONCE_TODAY);
  failSendLogs(PutCommand);
  const { handler } = await import("../src/handlers/dailyNotifier");

  await handler();

  assert.deepEqual(posted, ["E-once"]);
  assert.equal(await isEnabled("E-once"), false);
});

test("応答しない通知先はタイムアウトにして再送せず、残りを送信する", { timeout: 20000 }, async () => {
  let requests = 0;
  const hanging = createServer(() => requests++); // 応答を返さない
  await new Promise<void>((resolve) => hanging.listen(0, "127.0.0.1", resolve));
  const url = `http://127.0.0.1:${(hanging.address() as AddressInfo).port}/`;
  try {
    await putChannel("N-ok");
    await putChannel("N-slow", "SLACK", url);
    await putEvent("E-slow", ["N-slow", "N-ok"]);

    const summary = await runDailyNotifier();

    // 届いている可能性があるので、タイムアウトは再送しない
    assert.equal(requests, 1);
    assert.deepEqual(posted, ["E-slow"]);
    assert.equal(summary.failure, 1);
  } finally {
    hanging.closeAllConnections();
    hanging.close();
  }
});

test("判定できない壊れたイベントがあっても、他のイベントを送信する", async () => {
  await putChannel("N-ok");
  await putEvent("E-unknown", ["N-ok"], { recurrence_type: "DAILY" });
  await putEvent("E-noconfig", ["N-ok"], { recurrence_config: null });
  await putEvent("E-good", ["N-ok"]);

  const summary = await runDailyNotifier();

  assert.deepEqual(posted, ["E-good"]);
  assert.equal(summary.failure, 2);
  assert.equal(summary.errors, 2);
});

test("タイムアウトした通知は、再実行しても送り直さない", { timeout: 20000 }, async () => {
  let requests = 0;
  const hanging = createServer(() => requests++);
  await new Promise<void>((resolve) => hanging.listen(0, "127.0.0.1", resolve));
  const url = `http://127.0.0.1:${(hanging.address() as AddressInfo).port}/`;
  try {
    await putChannel("N-slow", "SLACK", url);
    await putEvent("E-slow", ["N-slow"]);

    await runDailyNotifier();
    const second = await runDailyNotifier();

    assert.equal(requests, 1);
    assert.equal(second.skipped, 1);
  } finally {
    hanging.closeAllConnections();
    hanging.close();
  }
});
