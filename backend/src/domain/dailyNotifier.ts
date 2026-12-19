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
  /** Lambdaをエラー終了させる内部エラー（送信前の失敗、判定できないレコード）の件数 */
  errors: number;
}

export async function runDailyNotifier(now: Date = new Date()): Promise<DailyNotifierSummary> {
  const today = getJstToday(now);
  const events = await eventsRepo.listEvents({ enabled: true });

  let successCount = 0;
  let failureCount = 0;
  let skippedCount = 0;
  let errorCount = 0;

  // 判定できない壊れたレコードがあっても、他のイベントは通知する
  const targets = events.filter((event) => {
    try {
      return shouldNotifyToday(event, today);
    } catch (err) {
      failureCount++;
      errorCount++;
      console.error(`daily-notifier: cannot evaluate (${event.event_id})`, err);
      return false;
    }
  });

  // 1件の例外でバッチ全体を止めない（詳細設計書 6.3）
  for (const event of targets) {
    let unattempted = false;
    try {
      const channels = await channelsRepo.getChannelsByIds(event.channel_ids);
      for (const channel of channels.filter((c) => c.enabled)) {
        let sent = false;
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
          sent = result.status === "SUCCESS" || !!result.deliveryUnknown;
          await logsRepo.writeSendLog({
            event_id: event.event_id,
            channel_id: channel.channel_id,
            sent_at: new Date().toISOString(),
            status: result.status,
            error_message: result.errorMessage,
            delivery_unknown: result.deliveryUnknown,
          });
          result.status === "SUCCESS" ? successCount++ : failureCount++;
        } catch (err) {
          failureCount++;
          if (sent) {
            // 再実行すると二重送信になるため、再試行の対象(errors)には含めない
            console.error(
              `daily-notifier: sent but not logged (${event.event_id}/${channel.channel_id})`,
              err
            );
          } else {
            errorCount++;
            unattempted = true;
            console.error(`daily-notifier: error (${event.event_id}/${channel.channel_id})`, err);
          }
        }
      }

      // 送信を試みていないチャンネルがある単発イベントは、再実行できるよう有効のまま残す
      if (event.recurrence_type === "ONCE" && !unattempted) {
        const { event_id, user_id, created_at, updated_at, ...rest } = event;
        await eventsRepo.updateEvent(event_id, { ...rest, enabled: false });
      }
    } catch (err) {
      failureCount++;
      errorCount++;
      console.error(`daily-notifier: error (${event.event_id})`, err);
    }
  }

  const summary: DailyNotifierSummary = {
    date: today,
    target: targets.length,
    success: successCount,
    failure: failureCount,
    skipped: skippedCount,
    errors: errorCount,
  };
  console.log(`daily-notifier: ${JSON.stringify(summary)}`);
  return summary;
}
