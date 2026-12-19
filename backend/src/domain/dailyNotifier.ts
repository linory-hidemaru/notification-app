import { getJstToday, shouldNotifyToday } from "./recurrence";
import * as eventsRepo from "../repositories/eventsRepository";
import * as channelsRepo from "../repositories/channelsRepository";
import * as logsRepo from "../repositories/sendLogsRepository";
import { getNotifier, SendResult } from "../notifiers";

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

  // 1件の例外でバッチ全体を止めない（詳細設計書 6.3）
  for (const event of targets) {
    try {
      const channels = await channelsRepo.getChannelsByIds(event.channel_ids);
      for (const channel of channels.filter((c) => c.enabled)) {
        try {
          const alreadySent = await logsRepo.hasSentToday(event.event_id, channel.channel_id, today);
          if (alreadySent) {
            skippedCount++;
            continue;
          }

          let result: SendResult;
          try {
            result = await getNotifier(channel).send(channel, event);
          } catch (err) {
            console.error(`daily-notifier: send failed (${event.event_id}/${channel.channel_id})`, err);
            result = {
              status: "FAILURE",
              errorMessage: (err instanceof Error ? err.message : String(err)).slice(0, 500),
            };
          }
          await logsRepo.writeSendLog({
            event_id: event.event_id,
            channel_id: channel.channel_id,
            sent_at: new Date().toISOString(),
            status: result.status,
            error_message: result.errorMessage,
          });
          result.status === "SUCCESS" ? successCount++ : failureCount++;
        } catch (err) {
          failureCount++;
          console.error(`daily-notifier: error (${event.event_id}/${channel.channel_id})`, err);
        }
      }

      if (event.recurrence_type === "ONCE") {
        const { event_id, user_id, created_at, updated_at, ...rest } = event;
        await eventsRepo.updateEvent(event_id, { ...rest, enabled: false });
      }
    } catch (err) {
      failureCount++;
      console.error(`daily-notifier: error (${event.event_id})`, err);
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
