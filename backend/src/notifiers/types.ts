import { ChannelRecord, EventRecord } from "../types";

export interface SendResult {
  status: "SUCCESS" | "FAILURE";
  errorMessage?: string;
}

export interface Notifier {
  send(channel: ChannelRecord, event: EventRecord): Promise<SendResult>;
}
