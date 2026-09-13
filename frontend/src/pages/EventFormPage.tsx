import { FormEvent, useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { api } from "../api/client";
import {
  CATEGORY_LABELS,
  Category,
  ChannelRecord,
  EventInput,
  MENTION_LABELS,
  MentionType,
  RECURRENCE_LABELS,
  RecurrenceType,
  SendLogRecord,
  WEEKDAY_LABELS,
} from "../types";

const DEFAULT_CATEGORY: Category = "payment";
const DEFAULT_RECURRENCE: RecurrenceType = "MONTHLY";

export default function EventFormPage() {
  const { eventId } = useParams();
  const isEdit = Boolean(eventId);
  const navigate = useNavigate();

  const [channels, setChannels] = useState<ChannelRecord[]>([]);
  const [channelsLoading, setChannelsLoading] = useState(false);
  const [logs, setLogs] = useState<SendLogRecord[]>([]);
  const [loading, setLoading] = useState(isEdit);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [title, setTitle] = useState("");
  const [category, setCategory] = useState<Category>(DEFAULT_CATEGORY);
  const [recurrenceType, setRecurrenceType] = useState<RecurrenceType>(DEFAULT_RECURRENCE);
  const [onceDate, setOnceDate] = useState("");
  const [yearlyMonth, setYearlyMonth] = useState(1);
  const [yearlyDay, setYearlyDay] = useState(1);
  const [monthlyDay, setMonthlyDay] = useState<string>("1");
  const [weekday, setWeekday] = useState(0);
  const [intervalStartDate, setIntervalStartDate] = useState("");
  const [intervalMonths, setIntervalMonths] = useState(4);
  const [notifyOffsetDays, setNotifyOffsetDays] = useState<string>("0");
  const [slackMessage, setSlackMessage] = useState("");
  const [mentionType, setMentionType] = useState<MentionType>("NONE");
  const [mentionUserId, setMentionUserId] = useState("");
  const [memo, setMemo] = useState("");
  const [channelIds, setChannelIds] = useState<string[]>([]);
  const [enabled, setEnabled] = useState(true);

  useEffect(() => {
    api.listChannels().then(setChannels);
  }, []);

  async function reloadChannels() {
    setChannelsLoading(true);
    try {
      setChannels(await api.listChannels());
    } finally {
      setChannelsLoading(false);
    }
  }

  useEffect(() => {
    if (!eventId) return;
    setLoading(true);
    api
      .listEvents()
      .then((events) => {
        const event = events.find((e) => e.event_id === eventId);
        if (!event) {
          setError("イベントが見つかりません");
          return;
        }
        setTitle(event.title);
        setCategory(event.category);
        setRecurrenceType(event.recurrence_type);
        const config = event.recurrence_config as unknown as Record<string, unknown>;
        if (event.recurrence_type === "ONCE") setOnceDate(String(config.date));
        if (event.recurrence_type === "YEARLY") {
          setYearlyMonth(Number(config.month));
          setYearlyDay(Number(config.day));
        }
        if (event.recurrence_type === "MONTHLY") setMonthlyDay(String(config.day));
        if (event.recurrence_type === "WEEKLY") setWeekday(Number(config.weekday));
        if (event.recurrence_type === "EVERY_N_MONTHS") {
          setIntervalStartDate(String(config.start_date));
          setIntervalMonths(Number(config.interval_months));
        }
        setNotifyOffsetDays(String(event.notify_offset_days));
        setSlackMessage(event.slack_message || "");
        setMentionType(event.mention_type || "NONE");
        setMentionUserId(event.mention_user_id || "");
        setMemo(event.memo || "");
        setChannelIds(event.channel_ids);
        setEnabled(event.enabled);
      })
      .finally(() => setLoading(false));

    api.getEventLogs(eventId).then((res) => setLogs(res.logs));
  }, [eventId]);

  function buildRecurrenceConfig(): EventInput["recurrence_config"] {
    switch (recurrenceType) {
      case "ONCE":
        return { date: onceDate };
      case "YEARLY":
        return { month: yearlyMonth, day: yearlyDay };
      case "MONTHLY":
        return { day: monthlyDay === "LAST" ? "LAST" : Number(monthlyDay) };
      case "WEEKLY":
        return { weekday };
      case "EVERY_N_MONTHS":
        return { start_date: intervalStartDate, interval_months: intervalMonths };
    }
  }

  function toggleChannel(channelId: string) {
    setChannelIds((prev) =>
      prev.includes(channelId) ? prev.filter((id) => id !== channelId) : [...prev, channelId]
    );
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);

    if (!title.trim()) {
      setError("タイトルを入力してください");
      return;
    }
    if (channelIds.length === 0) {
      setError("通知先チャンネルを1つ以上選択してください");
      return;
    }
    if (recurrenceType === "ONCE" && !onceDate) {
      setError("日付を入力してください");
      return;
    }
    if (recurrenceType === "EVERY_N_MONTHS" && !intervalStartDate) {
      setError("起算日を入力してください");
      return;
    }
    if (mentionType === "USER" && !mentionUserId.trim()) {
      setError("メンション先のユーザーIDを入力してください");
      return;
    }
    if (!/^\d+$/.test(notifyOffsetDays.trim())) {
      setError("事前通知日数は0以上の整数で入力してください");
      return;
    }
    const notifyOffsetDaysValue = Number(notifyOffsetDays);
    if (notifyOffsetDaysValue > 365) {
      setError("事前通知日数は365以下で入力してください");
      return;
    }

    const input: EventInput = {
      title: title.trim(),
      category,
      recurrence_type: recurrenceType,
      recurrence_config: buildRecurrenceConfig(),
      notify_offset_days: notifyOffsetDaysValue,
      slack_message: slackMessage.trim() || undefined,
      mention_type: mentionType,
      mention_user_id: mentionType === "USER" ? mentionUserId.trim() : undefined,
      memo: memo.trim() || undefined,
      channel_ids: channelIds,
      enabled,
    };

    setSaving(true);
    try {
      if (isEdit && eventId) {
        await api.updateEvent(eventId, input);
      } else {
        await api.createEvent(input);
      }
      navigate("/");
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setSaving(false);
    }
  }

  if (loading) return <p>読み込み中...</p>;

  return (
    <div>
      <h1>{isEdit ? "イベント編集" : "イベント新規作成"}</h1>

      <form className="form-card" onSubmit={handleSubmit}>
        {isEdit && (
          <label className="form-field form-field-full">
            ID（変更不可）
            <input type="text" className="mono" value={eventId} disabled />
          </label>
        )}

        <label className="form-field form-field-full">
          タイトル
          <input
            type="text"
            value={title}
            maxLength={100}
            onChange={(e) => setTitle(e.target.value)}
            required
          />
        </label>

        <label className="form-field">
          カテゴリ
          <select value={category} onChange={(e) => setCategory(e.target.value as Category)}>
            {Object.entries(CATEGORY_LABELS).map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </select>
        </label>

        <label className="form-field">
          繰り返し種別
          <select
            value={recurrenceType}
            onChange={(e) => setRecurrenceType(e.target.value as RecurrenceType)}
          >
            {Object.entries(RECURRENCE_LABELS).map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </select>
        </label>

        {recurrenceType === "ONCE" && (
          <label className="form-field">
            日付
            <input type="date" value={onceDate} onChange={(e) => setOnceDate(e.target.value)} />
          </label>
        )}
        {recurrenceType === "YEARLY" && (
          <>
            <label className="form-field">
              月
              <input
                type="number"
                min={1}
                max={12}
                value={yearlyMonth}
                onChange={(e) => setYearlyMonth(Number(e.target.value))}
              />
            </label>
            <label className="form-field">
              日
              <input
                type="number"
                min={1}
                max={31}
                value={yearlyDay}
                onChange={(e) => setYearlyDay(Number(e.target.value))}
              />
            </label>
          </>
        )}
        {recurrenceType === "MONTHLY" && (
          <label className="form-field">
            日（毎月）
            <select value={monthlyDay} onChange={(e) => setMonthlyDay(e.target.value)}>
              {Array.from({ length: 31 }, (_, i) => i + 1).map((d) => (
                <option key={d} value={d}>
                  {d}日
                </option>
              ))}
              <option value="LAST">月末</option>
            </select>
          </label>
        )}
        {recurrenceType === "WEEKLY" && (
          <label className="form-field">
            曜日
            <select value={weekday} onChange={(e) => setWeekday(Number(e.target.value))}>
              {WEEKDAY_LABELS.map((label, i) => (
                <option key={i} value={i}>
                  {label}曜日
                </option>
              ))}
            </select>
          </label>
        )}
        {recurrenceType === "EVERY_N_MONTHS" && (
          <>
            <label className="form-field">
              起算日
              <input
                type="date"
                value={intervalStartDate}
                onChange={(e) => setIntervalStartDate(e.target.value)}
              />
            </label>
            <label className="form-field">
              間隔（ヶ月）
              <input
                type="number"
                min={2}
                max={60}
                value={intervalMonths}
                onChange={(e) => setIntervalMonths(Number(e.target.value))}
              />
              <span className="hint-text">
                起算日を基準に{intervalMonths || "N"}ヶ月毎に通知します（例: 4ヶ月毎の教育費積立）
              </span>
            </label>
          </>
        )}

        <label className="form-field">
          事前通知日数
          <input
            type="number"
            min={0}
            max={365}
            value={notifyOffsetDays}
            onChange={(e) => setNotifyOffsetDays(e.target.value)}
          />
        </label>

        <label className="form-field form-field-full">
          Slackメッセージ（任意）
          <textarea
            value={slackMessage}
            maxLength={500}
            placeholder="未設定時は自動生成された文言を送信します"
            onChange={(e) => setSlackMessage(e.target.value)}
          />
        </label>

        <label className="form-field">
          メンション
          <select
            value={mentionType}
            onChange={(e) => setMentionType(e.target.value as MentionType)}
          >
            {Object.entries(MENTION_LABELS).map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </select>
        </label>
        {mentionType === "USER" && (
          <label className="form-field">
            メンション先ユーザーID
            <input
              type="text"
              value={mentionUserId}
              maxLength={50}
              placeholder="例: U0123ABCDEF"
              onChange={(e) => setMentionUserId(e.target.value)}
            />
          </label>
        )}

        <div className="form-field form-field-full">
          <div className="field-label-row">
            通知先チャンネル
            <span className="field-label-actions">
              <button
                type="button"
                className="btn btn-small"
                onClick={() => window.open("/channels/new", "_blank")}
              >
                + 新規通知先を作成
              </button>
              <button
                type="button"
                className="btn btn-small"
                onClick={reloadChannels}
                disabled={channelsLoading}
              >
                {channelsLoading ? "再読込中..." : "一覧を再読込"}
              </button>
            </span>
          </div>
          <div className="checkbox-group">
            {channels.map((channel) => (
              <label key={channel.channel_id} className="checkbox-label">
                <input
                  type="checkbox"
                  checked={channelIds.includes(channel.channel_id)}
                  onChange={() => toggleChannel(channel.channel_id)}
                />
                {channel.name}
              </label>
            ))}
            {channels.length === 0 && <p className="hint-text">先に通知先を登録してください</p>}
          </div>
        </div>

        <label className="form-field form-field-full">
          メモ（任意）
          <textarea value={memo} maxLength={1000} onChange={(e) => setMemo(e.target.value)} />
        </label>

        <label className="checkbox-label">
          <input type="checkbox" checked={enabled} onChange={(e) => setEnabled(e.target.checked)} />
          有効にする
        </label>

        {error && <p className="error-text form-field-full">{error}</p>}

        <div className="form-actions form-field-full">
          <button type="button" className="btn" onClick={() => navigate("/")}>
            キャンセル
          </button>
          <button type="submit" className="btn btn-primary" disabled={saving}>
            保存
          </button>
        </div>
      </form>

      {isEdit && (
        <div className="card">
          <h2>送信履歴</h2>
          {logs.length === 0 ? (
            <p className="hint-text">送信履歴はまだありません</p>
          ) : (
            <table className="data-table">
              <thead>
                <tr>
                  <th>送信日時</th>
                  <th>チャンネルID</th>
                  <th>状態</th>
                  <th>エラー内容</th>
                </tr>
              </thead>
              <tbody>
                {logs.map((log) => (
                  <tr key={log.log_id}>
                    <td>{log.sent_at}</td>
                    <td className="mono">{log.channel_id}</td>
                    <td>
                      <span
                        className={`badge ${
                          log.status === "SUCCESS" ? "badge-success" : "badge-danger"
                        }`}
                      >
                        {log.status === "SUCCESS" ? "成功" : "失敗"}
                      </span>
                    </td>
                    <td>{log.error_message || "-"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      )}
    </div>
  );
}
