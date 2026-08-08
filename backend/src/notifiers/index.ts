import { ChannelRecord } from "../types";
import { Notifier } from "./types";
import { SlackNotifier } from "./slackNotifier";

export function getNotifier(channel: ChannelRecord): Notifier {
  switch (channel.type) {
    case "SLACK":
      return new SlackNotifier();
    default:
      throw new Error(`Unsupported channel type: ${channel.type}`);
  }
}

export type { Notifier, SendResult } from "./types";
