import { ChannelRecord, EventRecord } from "../types";

export interface SendResult {
  status: "SUCCESS" | "FAILURE";
  errorMessage?: string;
  /** 応答がなく、届いたかどうか分からない（再送すると二重になる可能性がある） */
  deliveryUnknown?: boolean;
}

export interface Notifier {
  send(channel: ChannelRecord, event: EventRecord): Promise<SendResult>;
}
