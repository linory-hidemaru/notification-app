import { DeleteCommand, GetCommand, PutCommand, ScanCommand } from "@aws-sdk/lib-dynamodb";
import { ddb, TABLES } from "./dynamoClient";
import { ChannelInput, ChannelRecord } from "../types";
import { nextChannelId } from "./countersRepository";
import { listEvents } from "./eventsRepository";

export async function listChannels(): Promise<ChannelRecord[]> {
  const items: ChannelRecord[] = [];
  let ExclusiveStartKey: Record<string, unknown> | undefined;

  do {
    const result = await ddb.send(
      new ScanCommand({ TableName: TABLES.CHANNELS, ExclusiveStartKey })
    );
    items.push(...((result.Items as ChannelRecord[]) ?? []));
    ExclusiveStartKey = result.LastEvaluatedKey;
  } while (ExclusiveStartKey);

  return items;
}

export async function getChannel(channelId: string): Promise<ChannelRecord | undefined> {
  const result = await ddb.send(
    new GetCommand({ TableName: TABLES.CHANNELS, Key: { channel_id: channelId } })
  );
  return result.Item as ChannelRecord | undefined;
}

export async function getChannelsByIds(ids: string[]): Promise<ChannelRecord[]> {
  const results = await Promise.all(ids.map((id) => getChannel(id)));
  return results.filter((c): c is ChannelRecord => !!c);
}

export async function createChannel(input: ChannelInput): Promise<ChannelRecord> {
  const channel_id = await nextChannelId();
  const record: ChannelRecord = {
    ...input,
    channel_id,
    user_id: "default",
    created_at: new Date().toISOString(),
  };
  await ddb.send(new PutCommand({ TableName: TABLES.CHANNELS, Item: record }));
  return record;
}

export async function updateChannel(
  channelId: string,
  input: ChannelInput
): Promise<ChannelRecord | undefined> {
  const existing = await getChannel(channelId);
  if (!existing) return undefined;

  const record: ChannelRecord = {
    ...existing,
    ...input,
    channel_id: existing.channel_id,
    user_id: existing.user_id,
    created_at: existing.created_at,
  };
  await ddb.send(new PutCommand({ TableName: TABLES.CHANNELS, Item: record }));
  return record;
}

export async function deleteChannel(channelId: string): Promise<void> {
  await ddb.send(new DeleteCommand({ TableName: TABLES.CHANNELS, Key: { channel_id: channelId } }));
}

export async function isChannelReferenced(channelId: string): Promise<boolean> {
  const events = await listEvents({});
  return events.some((e) => e.channel_ids.includes(channelId));
}
