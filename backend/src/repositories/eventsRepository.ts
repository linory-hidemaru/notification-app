import { DeleteCommand, GetCommand, PutCommand, ScanCommand } from "@aws-sdk/lib-dynamodb";
import { ddb, TABLES } from "./dynamoClient";
import { EventInput, EventRecord } from "../types";
import { nextEventId } from "./countersRepository";

export interface EventFilter {
  category?: string;
  recurrence_type?: string;
  enabled?: boolean;
}

export async function listEvents(filter: EventFilter = {}): Promise<EventRecord[]> {
  const items: EventRecord[] = [];
  let ExclusiveStartKey: Record<string, unknown> | undefined;

  do {
    const result = await ddb.send(
      new ScanCommand({ TableName: TABLES.EVENTS, ExclusiveStartKey })
    );
    items.push(...((result.Items as EventRecord[]) ?? []));
    ExclusiveStartKey = result.LastEvaluatedKey;
  } while (ExclusiveStartKey);

  return items.filter((e) => {
    if (filter.category && e.category !== filter.category) return false;
    if (filter.recurrence_type && e.recurrence_type !== filter.recurrence_type) return false;
    if (filter.enabled !== undefined && e.enabled !== filter.enabled) return false;
    return true;
  });
}

export async function getEvent(eventId: string): Promise<EventRecord | undefined> {
  const result = await ddb.send(
    new GetCommand({ TableName: TABLES.EVENTS, Key: { event_id: eventId } })
  );
  return result.Item as EventRecord | undefined;
}

export async function createEvent(input: EventInput): Promise<EventRecord> {
  const event_id = await nextEventId();
  const now = new Date().toISOString();
  const record: EventRecord = {
    ...input,
    event_id,
    user_id: "default",
    created_at: now,
    updated_at: now,
  };
  await ddb.send(new PutCommand({ TableName: TABLES.EVENTS, Item: record }));
  return record;
}

export async function updateEvent(
  eventId: string,
  input: EventInput
): Promise<EventRecord | undefined> {
  const existing = await getEvent(eventId);
  if (!existing) return undefined;

  const record: EventRecord = {
    ...existing,
    ...input,
    event_id: existing.event_id,
    user_id: existing.user_id,
    created_at: existing.created_at,
    updated_at: new Date().toISOString(),
  };
  await ddb.send(new PutCommand({ TableName: TABLES.EVENTS, Item: record }));
  return record;
}

export async function deleteEvent(eventId: string): Promise<boolean> {
  const existing = await getEvent(eventId);
  if (!existing) return false;
  await ddb.send(new DeleteCommand({ TableName: TABLES.EVENTS, Key: { event_id: eventId } }));
  return true;
}
