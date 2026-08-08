import {
  CreateTableCommand,
  DynamoDBClient,
  ResourceInUseException,
} from "@aws-sdk/client-dynamodb";
import { PutCommand } from "@aws-sdk/lib-dynamodb";
import { ddb, TABLES } from "../repositories/dynamoClient";

const client = new DynamoDBClient({
  endpoint: process.env.DYNAMODB_ENDPOINT || undefined,
  region: process.env.AWS_REGION || "ap-northeast-1",
});

async function createTableIfNotExists(params: ConstructorParameters<typeof CreateTableCommand>[0]) {
  try {
    await client.send(new CreateTableCommand(params));
    console.log(`created table: ${params.TableName}`);
  } catch (err) {
    if (err instanceof ResourceInUseException) {
      console.log(`table already exists: ${params.TableName}`);
      return;
    }
    throw err;
  }
}

async function main() {
  await createTableIfNotExists({
    TableName: TABLES.EVENTS,
    BillingMode: "PAY_PER_REQUEST",
    AttributeDefinitions: [{ AttributeName: "event_id", AttributeType: "S" }],
    KeySchema: [{ AttributeName: "event_id", KeyType: "HASH" }],
  });

  await createTableIfNotExists({
    TableName: TABLES.CHANNELS,
    BillingMode: "PAY_PER_REQUEST",
    AttributeDefinitions: [{ AttributeName: "channel_id", AttributeType: "S" }],
    KeySchema: [{ AttributeName: "channel_id", KeyType: "HASH" }],
  });

  await createTableIfNotExists({
    TableName: TABLES.SEND_LOGS,
    BillingMode: "PAY_PER_REQUEST",
    AttributeDefinitions: [
      { AttributeName: "log_id", AttributeType: "S" },
      { AttributeName: "event_id", AttributeType: "S" },
      { AttributeName: "sent_at", AttributeType: "S" },
    ],
    KeySchema: [{ AttributeName: "log_id", KeyType: "HASH" }],
    GlobalSecondaryIndexes: [
      {
        IndexName: "event_id-index",
        KeySchema: [
          { AttributeName: "event_id", KeyType: "HASH" },
          { AttributeName: "sent_at", KeyType: "RANGE" },
        ],
        Projection: { ProjectionType: "ALL" },
      },
    ],
  });

  await createTableIfNotExists({
    TableName: TABLES.COUNTERS,
    BillingMode: "PAY_PER_REQUEST",
    AttributeDefinitions: [{ AttributeName: "counter_name", AttributeType: "S" }],
    KeySchema: [{ AttributeName: "counter_name", KeyType: "HASH" }],
  });

  // Countersの初期値をシードしておく（ADD演算はキー不在でも動作するが、明示しておく）
  for (const counterName of ["event", "channel"]) {
    await ddb.send(
      new PutCommand({
        TableName: TABLES.COUNTERS,
        Item: { counter_name: counterName, current_value: 0 },
        ConditionExpression: "attribute_not_exists(counter_name)",
      })
    ).catch(() => {
      // 既に存在する場合は何もしない
    });
  }

  console.log("table initialization complete");
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
