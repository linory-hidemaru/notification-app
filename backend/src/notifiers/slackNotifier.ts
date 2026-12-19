import { ChannelRecord, EventRecord } from "../types";
import { resolveMessage } from "../domain/defaultMessage";
import { Notifier, SendResult } from "./types";

// 応答しないWebhookでLambdaのタイムアウト(60秒)まで止まらないようにする
const SEND_TIMEOUT_MS = 5000;

async function postWithRetry(url: string, text: string, retries = 2): Promise<Response> {
  let lastError: unknown;
  for (let attempt = 0; attempt <= retries; attempt++) {
    try {
      return await fetch(url, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text }),
        signal: AbortSignal.timeout(SEND_TIMEOUT_MS),
      });
    } catch (err) {
      // タイムアウトはSlackに届いている可能性があるため、再送しない
      if (err instanceof Error && err.name === "TimeoutError") throw err;
      lastError = err;
      if (attempt < retries) {
        await new Promise((resolve) => setTimeout(resolve, 500));
      }
    }
  }
  throw lastError;
}

export class SlackNotifier implements Notifier {
  async send(channel: ChannelRecord, event: EventRecord): Promise<SendResult> {
    const text = resolveMessage(event);
    try {
      const response = await postWithRetry(channel.config.webhook_url, text);
      if (!response.ok) {
        const body = await response.text().catch(() => "");
        return {
          status: "FAILURE",
          errorMessage: `Slack responded with status ${response.status}: ${body}`.slice(0, 500),
        };
      }
      return { status: "SUCCESS" };
    } catch (err) {
      if (err instanceof Error && err.name === "TimeoutError") {
        return {
          status: "FAILURE",
          errorMessage: "タイムアウトしました（Slackに届いている可能性があります）",
          deliveryUnknown: true,
        };
      }
      return {
        status: "FAILURE",
        errorMessage: (err instanceof Error ? err.message : String(err)).slice(0, 500),
      };
    }
  }
}
