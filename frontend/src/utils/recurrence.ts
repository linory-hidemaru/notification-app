import { EventRecord, WEEKDAY_LABELS } from "../types";

export function formatRecurrence(event: EventRecord): string {
  const config = event.recurrence_config as unknown as Record<string, unknown>;
  switch (event.recurrence_type) {
    case "ONCE":
      return String(config.date);
    case "YEARLY":
      return `毎年${config.month}月${config.day}日`;
    case "MONTHLY":
      return config.day === "LAST" ? "毎月末日" : `毎月${config.day}日`;
    case "WEEKLY":
      return `毎週${WEEKDAY_LABELS[config.weekday as number]}曜日`;
    case "EVERY_N_MONTHS":
      return `${config.interval_months}ヶ月毎（起算日: ${config.start_date}）`;
    default:
      return "-";
  }
}
