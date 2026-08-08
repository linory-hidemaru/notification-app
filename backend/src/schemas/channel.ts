import { z } from "zod";

export const channelInputSchema = z.object({
  name: z.string().min(1).max(50),
  type: z.literal("SLACK"),
  config: z.object({
    webhook_url: z
      .string()
      .url()
      .startsWith("https://hooks.slack.com/services/", {
        message: "webhook_url must start with https://hooks.slack.com/services/",
      }),
  }),
  enabled: z.boolean().default(true),
});

export type ChannelInputSchema = z.infer<typeof channelInputSchema>;
