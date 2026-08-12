import { z } from "zod";

export const categorySchema = z.enum([
  "payment",
  "deposit",
  "birthday",
  "anniversary",
  "schedule",
  "other",
]);

export const recurrenceTypeSchema = z.enum([
  "ONCE",
  "YEARLY",
  "MONTHLY",
  "WEEKLY",
  "EVERY_N_MONTHS",
]);

export const mentionTypeSchema = z.enum(["NONE", "CHANNEL", "HERE", "USER"]);

export const recurrenceConfigSchema = z.union([
  z.object({ date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "date must be YYYY-MM-DD") }),
  z.object({
    month: z.number().int().min(1).max(12),
    day: z.number().int().min(1).max(31),
  }),
  z.object({
    day: z.union([z.number().int().min(1).max(31), z.literal("LAST")]),
  }),
  z.object({ weekday: z.number().int().min(0).max(6) }),
  z.object({
    start_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "start_date must be YYYY-MM-DD"),
    interval_months: z.number().int().min(2).max(60),
  }),
]);

export const eventInputSchema = z
  .object({
    title: z.string().min(1).max(100),
    category: categorySchema,
    recurrence_type: recurrenceTypeSchema,
    recurrence_config: recurrenceConfigSchema,
    notify_offset_days: z.number().int().min(0).max(365).default(0),
    slack_message: z.string().max(500).optional(),
    mention_type: mentionTypeSchema.default("NONE"),
    mention_user_id: z.string().min(1).max(50).optional(),
    memo: z.string().max(1000).optional(),
    channel_ids: z.array(z.string()).min(1),
    enabled: z.boolean().default(true),
  })
  .superRefine((data, ctx) => {
    const config = data.recurrence_config as Record<string, unknown>;
    const requiredKeyByType: Record<string, string> = {
      ONCE: "date",
      YEARLY: "month",
      MONTHLY: "day",
      WEEKLY: "weekday",
      EVERY_N_MONTHS: "interval_months",
    };
    const requiredKey = requiredKeyByType[data.recurrence_type];
    if (requiredKey && !(requiredKey in config)) {
      ctx.addIssue({
        code: "custom",
        message: `recurrence_config for ${data.recurrence_type} must include "${requiredKey}"`,
        path: ["recurrence_config"],
      });
    }
    if (data.mention_type === "USER" && !data.mention_user_id) {
      ctx.addIssue({
        code: "custom",
        message: `mention_type が USER の場合、mention_user_id は必須です`,
        path: ["mention_user_id"],
      });
    }
  });

export type EventInputSchema = z.infer<typeof eventInputSchema>;
