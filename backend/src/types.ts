export type Category =
  | "payment"
  | "deposit"
  | "birthday"
  | "anniversary"
  | "schedule"
  | "other";

export type RecurrenceType = "ONCE" | "YEARLY" | "MONTHLY" | "WEEKLY" | "EVERY_N_MONTHS";

export interface OnceConfig {
  date: string; // YYYY-MM-DD
}

export interface YearlyConfig {
  month: number; // 1-12
  day: number; // 1-31
}

export interface MonthlyConfig {
  day: number | "LAST"; // 1-31 or "LAST" for end of month
}

export interface WeeklyConfig {
  weekday: number; // 0=Sunday ... 6=Saturday
}

export interface EveryNMonthsConfig {
  start_date: string; // YYYY-MM-DD, 起算日（この日の"日"を毎回使う）
  interval_months: number; // 何ヶ月毎か（例: 4）
}

export type RecurrenceConfig =
  | OnceConfig
  | YearlyConfig
  | MonthlyConfig
  | WeeklyConfig
  | EveryNMonthsConfig;

export type MentionType = "NONE" | "CHANNEL" | "HERE" | "USER";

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

export interface SlackChannelConfig {
  webhook_url: string;
}

export interface ChannelRecord {
  channel_id: string;
  user_id: string;
  type: ChannelType;
  name: string;
  config: SlackChannelConfig;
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
  delivery_unknown?: boolean;
  created_at: string;
}
