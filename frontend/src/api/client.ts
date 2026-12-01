import {
  ChannelInput,
  ChannelRecord,
  EventInput,
  EventRecord,
  SendLogRecord,
} from "../types";

// 本番はCloudFrontが同一オリジンの /api/* をAPIへ転送する（Basic認証もそこで適用される）
const API_BASE_URL =
  import.meta.env.VITE_API_BASE_URL || (import.meta.env.DEV ? "http://localhost:3000" : "/api");

interface ApiError {
  error: { code: string; message: string; details?: { field: string; message: string }[] };
}

async function request<T>(path: string, options?: RequestInit): Promise<T> {
  const response = await fetch(`${API_BASE_URL}${path}`, {
    headers: { "Content-Type": "application/json" },
    ...options,
  });
  if (response.status === 204) {
    return undefined as T;
  }
  const body = await response.json().catch(() => undefined);
  if (!response.ok) {
    const err = body as ApiError | undefined;
    throw new Error(err?.error?.message || `request failed with status ${response.status}`);
  }
  return body as T;
}

export const api = {
  listEvents: () => request<EventRecord[]>("/events"),
  getEventLogs: (eventId: string) =>
    request<{ event_id: string; logs: SendLogRecord[] }>(`/events/${eventId}/logs`),
  createEvent: (input: EventInput) =>
    request<EventRecord>("/events", { method: "POST", body: JSON.stringify(input) }),
  updateEvent: (eventId: string, input: EventInput) =>
    request<EventRecord>(`/events/${eventId}`, { method: "PUT", body: JSON.stringify(input) }),
  deleteEvent: (eventId: string) => request<void>(`/events/${eventId}`, { method: "DELETE" }),

  listChannels: () => request<ChannelRecord[]>("/channels"),
  createChannel: (input: ChannelInput) =>
    request<ChannelRecord>("/channels", { method: "POST", body: JSON.stringify(input) }),
  updateChannel: (channelId: string, input: ChannelInput) =>
    request<ChannelRecord>(`/channels/${channelId}`, {
      method: "PUT",
      body: JSON.stringify(input),
    }),
  deleteChannel: (channelId: string) =>
    request<void>(`/channels/${channelId}`, { method: "DELETE" }),
};
