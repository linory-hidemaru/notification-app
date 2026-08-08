import { ulid } from "ulid";
import { PutCommand, QueryCommand } from "@aws-sdk/lib-dynamodb";
import { ddb, TABLES } from "./dynamoClient";
import { SendLogRecord } from "../types";

export async function writeSendLog(
  input: Omit<SendLogRecord, "log_id" | "created_at">
): Promise<SendLogRecord> {
  const record: SendLogRecord = {
    ...input,
    log_id: ulid(),
    created_at: new Date().toISOString(),
  };
  await ddb.send(new PutCommand({ TableName: TABLES.SEND_LOGS, Item: record }));
  return record;
}

export async function getLogsByEvent(eventId: string, limit = 20): Promise<SendLogRecord[]> {
  const result = await ddb.send(
    new QueryCommand({
      TableName: TABLES.SEND_LOGS,
      IndexName: "event_id-index",
      KeyConditionExpression: "event_id = :eid",
      ExpressionAttributeValues: { ":eid": eventId },
      ScanIndexForward: false,
      Limit: limit,
    })
  );
  return (result.Items as SendLogRecord[]) ?? [];
}

export async function hasSentToday(
  eventId: string,
  channelId: string,
  today: string
): Promise<boolean> {
  const logs = await getLogsByEvent(eventId, 100);
  return logs.some(
    (l) => l.channel_id === channelId && l.status === "SUCCESS" && l.sent_at.startsWith(today)
  );
}
