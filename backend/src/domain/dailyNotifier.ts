import { getJstToday, shouldNotifyToday } from "./recurrence";
import * as eventsRepo from "../repositories/eventsRepository";
import * as channelsRepo from "../repositories/channelsRepository";
import * as logsRepo from "../repositories/sendLogsRepository";
import { getNotifier } from "../notifiers";

export interface DailyNotifierSummary {
  date: string;
  target: number;
  success: number;
  failure: number;
  skipped: number;
}

export async function runDailyNotifier(now: Date = new Date()): Promise<DailyNotifierSummary> {
  const today = getJstToday(now);
  const events = await eventsRepo.listEvents({ enabled: true });
  const targets = events.filter((event) => shouldNotifyToday(event, today));

  let successCount = 0;
  let failureCount = 0;
  let skippedCount = 0;

  for (const event of targets) {
    const channels = await channelsRepo.getChannelsByIds(event.channel_ids);
    for (const channel of channels.filter((c) => c.enabled)) {
      const alreadySent = await logsRepo.hasSentToday(event.event_id, channel.channel_id, today);
      if (alreadySent) {
        skippedCount++;
        continue;
      }

      const notifier = getNotifier(channel);
      const result = await notifier.send(channel, event);
      await logsRepo.writeSendLog({
        event_id: event.event_id,
        channel_id: channel.channel_id,
        sent_at: new Date().toISOString(),
        status: result.status,
        error_message: result.errorMessage,
      });
      result.status === "SUCCESS" ? successCount++ : failureCount++;
    }

    if (event.recurrence_type === "ONCE") {
      const { event_id, user_id, created_at, updated_at, ...rest } = event;
      await eventsRepo.updateEvent(event_id, { ...rest, enabled: false });
    }
  }

  const summary: DailyNotifierSummary = {
    date: today,
    target: targets.length,
    success: successCount,
    failure: failureCount,
    skipped: skippedCount,
  };
  console.log(`daily-notifier: ${JSON.stringify(summary)}`);
  return summary;
}
