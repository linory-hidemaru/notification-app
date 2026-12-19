import { runDailyNotifier } from "../domain/dailyNotifier";

export const handler = async () => {
  const summary = await runDailyNotifier();
  // 全イベントを処理した後でエラー終了し、Lambdaの非同期リトライとErrorsメトリクスを働かせる。
  // 送信済みの分はSendLogsの確認でスキップされる。
  if (summary.errors > 0) {
    throw new Error(`daily-notifier: ${summary.errors} internal error(s)`);
  }
  return summary;
};
