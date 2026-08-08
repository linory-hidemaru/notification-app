import { Category, EventRecord } from "../types";

const CATEGORY_EMOJI: Record<Category, string> = {
  payment: "\u{1F4B0}",
  deposit: "\u{1F4B4}",
  birthday: "\u{1F382}",
  anniversary: "\u{1F389}",
  schedule: "\u{1F4C5}",
  other: "\u{1F514}",
};

export function buildDefaultMessage(event: EventRecord): string {
  const emoji = CATEGORY_EMOJI[event.category] ?? CATEGORY_EMOJI.other;
  return `${emoji} ${event.title} は本日です`;
}

export function buildMentionPrefix(event: EventRecord): string {
  switch (event.mention_type) {
    case "CHANNEL":
      return "<!channel> ";
    case "HERE":
      return "<!here> ";
    case "USER":
      return event.mention_user_id ? `<@${event.mention_user_id}> ` : "";
    default:
      return "";
  }
}

export function resolveMessage(event: EventRecord): string {
  const body =
    event.slack_message && event.slack_message.trim().length > 0
      ? event.slack_message
      : buildDefaultMessage(event);
  return `${buildMentionPrefix(event)}${body}`;
}
