import { UpdateCommand } from "@aws-sdk/lib-dynamodb";
import { ddb, TABLES } from "./dynamoClient";

type CounterName = "event" | "channel";

async function nextSequence(counterName: CounterName): Promise<number> {
  const result = await ddb.send(
    new UpdateCommand({
      TableName: TABLES.COUNTERS,
      Key: { counter_name: counterName },
      UpdateExpression: "ADD current_value :incr",
      ExpressionAttributeValues: { ":incr": 1 },
      ReturnValues: "UPDATED_NEW",
    })
  );
  return result.Attributes!.current_value as number;
}

export async function nextEventId(): Promise<string> {
  const seq = await nextSequence("event");
  return "E" + String(seq).padStart(6, "0");
}

export async function nextChannelId(): Promise<string> {
  const seq = await nextSequence("channel");
  return "N" + String(seq).padStart(6, "0");
}
