import { DynamoDBClient } from "@aws-sdk/client-dynamodb";
import { DynamoDBDocumentClient } from "@aws-sdk/lib-dynamodb";

const client = new DynamoDBClient({
  endpoint: process.env.DYNAMODB_ENDPOINT || undefined,
  region: process.env.AWS_REGION || "ap-northeast-1",
});

export const ddb = DynamoDBDocumentClient.from(client, {
  marshallOptions: { removeUndefinedValues: true },
});

export const TABLES = {
  EVENTS: process.env.EVENTS_TABLE || "Events",
  CHANNELS: process.env.CHANNELS_TABLE || "Channels",
  SEND_LOGS: process.env.SEND_LOGS_TABLE || "SendLogs",
  COUNTERS: process.env.COUNTERS_TABLE || "Counters",
};
