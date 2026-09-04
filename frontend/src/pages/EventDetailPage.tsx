import { useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { api } from "../api/client";
import {
  CATEGORY_LABELS,
  ChannelRecord,
  EventRecord,
  MENTION_LABELS,
  SendLogRecord,
} from "../types";
import { formatRecurrence } from "../utils/recurrence";

export default function EventDetailPage() {
  const { eventId } = useParams();
  const navigate = useNavigate();

  const [event, setEvent] = useState<EventRecord | null>(null);
  const [channels, setChannels] = useState<ChannelRecord[]>([]);
  const [logs, setLogs] = useState<SendLogRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!eventId) return;
    setLoading(true);
    setError(null);
    Promise.all([api.listEvents(), api.listChannels(), api.getEventLogs(eventId)])
      .then(([events, channelList, logRes]) => {
        const found = events.find((e) => e.event_id === eventId);
        if (!found) {
          setError("イベントが見つかりません");
          return;
        }
        setEvent(found);
        setChannels(channelList);
        setLogs(logRes.logs);
      })
      .catch((err) => setError(err instanceof Error ? err.message : String(err)))
      .finally(() => setLoading(false));
  }, [eventId]);

  async function handleDelete() {
    if (!event) return;
    if (!window.confirm(`「${event.title}」を削除しますか？`)) return;
    await api.deleteEvent(event.event_id);
    navigate("/");
  }

  if (loading) return <p>読み込み中...</p>;
  if (error) return <p className="error-text">{error}</p>;
  if (!event) return null;

  const channelNames = event.channel_ids
    .map((id) => channels.find((c) => c.channel_id === id)?.name || id)
    .join(", ");

  return (
    <div>
      <div className="page-header">
        <h1>イベント詳細</h1>
        <div className="form-actions">
          <Link to="/" className="btn">
            一覧へ戻る
          </Link>
          <Link to={`/events/${event.event_id}/edit`} className="btn btn-primary">
            編集
          </Link>
          <button className="btn" onClick={handleDelete}>
            削除
          </button>
        </div>
      </div>

      <div className="form-card">
        <div className="form-field form-field-full">
          ID
          <span className="mono">{event.event_id}</span>
        </div>
        <div className="form-field form-field-full">
          タイトル
          <span>{event.title}</span>
        </div>
        <div className="form-field">
          カテゴリ
          <span>{CATEGORY_LABELS[event.category]}</span>
        </div>
        <div className="form-field">
          繰り返し
          <span>{formatRecurrence(event)}</span>
        </div>
        <div className="form-field">
          事前通知日数
          <span>{event.notify_offset_days}日前</span>
        </div>
        <div className="form-field">
          状態
          <span className={`badge ${event.enabled ? "badge-success" : "badge-muted"}`}>
            {event.enabled ? "有効" : "無効"}
          </span>
        </div>
        <div className="form-field form-field-full">
          Slackメッセージ
          <span>{event.slack_message || "（未設定：自動生成された文言を送信）"}</span>
        </div>
        <div className="form-field">
          メンション
          <span>{MENTION_LABELS[event.mention_type]}</span>
        </div>
        {event.mention_type === "USER" && (
          <div className="form-field">
            メンション先ユーザーID
            <span>{event.mention_user_id}</span>
          </div>
        )}
        <div className="form-field form-field-full">
          通知先チャンネル
          <span>{channelNames || "-"}</span>
        </div>
        <div className="form-field form-field-full">
          メモ
          <span>{event.memo || "-"}</span>
        </div>
        <div className="form-field">
          作成日時
          <span>{event.created_at}</span>
        </div>
        <div className="form-field">
          更新日時
          <span>{event.updated_at}</span>
        </div>
      </div>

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
    </div>
  );
}
