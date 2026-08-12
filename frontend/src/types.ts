export type Category =
  | "payment"
  | "deposit"
  | "birthday"
  | "anniversary"
  | "schedule"
  | "other";

export const CATEGORY_LABELS: Record<Category, string> = {
  payment: "支払日",
  deposit: "入金日",
  birthday: "誕生日",
  anniversary: "記念日",
  schedule: "予定",
  other: "その他",
};

export type RecurrenceType = "ONCE" | "YEARLY" | "MONTHLY" | "WEEKLY" | "EVERY_N_MONTHS";

export const RECURRENCE_LABELS: Record<RecurrenceType, string> = {
  ONCE: "単発",
  YEARLY: "毎年",
  MONTHLY: "毎月",
  WEEKLY: "毎週",
  EVERY_N_MONTHS: "指定間隔（Nヶ月毎）",
};

export const WEEKDAY_LABELS = ["日", "月", "火", "水", "木", "金", "土"];

export interface OnceConfig {
  date: string;
}
export interface YearlyConfig {
  month: number;
  day: number;
}
export interface MonthlyConfig {
  day: number | "LAST";
}
export interface WeeklyConfig {
  weekday: number;
}
export interface EveryNMonthsConfig {
  start_date: string;
  interval_months: number;
}

export type RecurrenceConfig =
  | OnceConfig
  | YearlyConfig
  | MonthlyConfig
  | WeeklyConfig
  | EveryNMonthsConfig;

export type MentionType = "NONE" | "CHANNEL" | "HERE" | "USER";

export const MENTION_LABELS: Record<MentionType, string> = {
  NONE: "メンションなし",
  CHANNEL: "@channel（チャンネル全員）",
  HERE: "@here（オンラインメンバー）",
  USER: "個人宛（ユーザーID指定）",
};

export interface EventRecord {
  event_id: string;
  user_id: string;
  title: string;
  category: Category;
  recurrence_type: RecurrenceType;
  recurrence_config: RecurrenceConfig;
  notify_offset_days: number;
  slack_message?: string;
  mention_type: MentionType;
  mention_user_id?: string;
  memo?: string;
  channel_ids: string[];
  enabled: boolean;
  created_at: string;
  updated_at: string;
}

export type EventInput = Omit<EventRecord, "event_id" | "user_id" | "created_at" | "updated_at">;

export type ChannelType = "SLACK";

export interface ChannelRecord {
  channel_id: string;
  user_id: string;
  type: ChannelType;
  name: string;
  config: { webhook_url: string };
  enabled: boolean;
  created_at: string;
}

export type ChannelInput = Omit<ChannelRecord, "channel_id" | "user_id" | "created_at">;

export interface SendLogRecord {
  log_id: string;
  event_id: string;
  sent_at: string;
  channel_id: string;
  status: "SUCCESS" | "FAILURE";
  error_message?: string;
}
