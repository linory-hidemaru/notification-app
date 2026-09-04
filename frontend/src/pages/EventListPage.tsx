import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { api } from "../api/client";
import {
  CATEGORY_LABELS,
  Category,
  EventRecord,
  EveryNMonthsConfig,
  RECURRENCE_LABELS,
  RecurrenceType,
} from "../types";
import { formatRecurrence } from "../utils/recurrence";

const RECURRENCE_ORDER: Record<RecurrenceType, number> = {
  ONCE: 0,
  WEEKLY: 1,
  MONTHLY: 2,
  EVERY_N_MONTHS: 3,
  YEARLY: 4,
};

function compareEvents(a: EventRecord, b: EventRecord): number {
  if (a.enabled !== b.enabled) return a.enabled ? -1 : 1;
  const orderDiff = RECURRENCE_ORDER[a.recurrence_type] - RECURRENCE_ORDER[b.recurrence_type];
  if (orderDiff !== 0) return orderDiff;
  if (a.recurrence_type === "EVERY_N_MONTHS" && b.recurrence_type === "EVERY_N_MONTHS") {
    const aInterval = (a.recurrence_config as EveryNMonthsConfig).interval_months;
    const bInterval = (b.recurrence_config as EveryNMonthsConfig).interval_months;
    return aInterval - bInterval;
  }
  return 0;
}

export default function EventListPage() {
  const [events, setEvents] = useState<EventRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [categoryFilter, setCategoryFilter] = useState<Category | "">("");
  const [recurrenceFilter, setRecurrenceFilter] = useState<RecurrenceType | "">("");
  const [enabledOnly, setEnabledOnly] = useState(false);

  async function load() {
    setLoading(true);
    setError(null);
    try {
      setEvents(await api.listEvents());
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    load();
  }, []);

  const filtered = useMemo(
    () =>
      events
        .filter((e) => {
          if (categoryFilter && e.category !== categoryFilter) return false;
          if (recurrenceFilter && e.recurrence_type !== recurrenceFilter) return false;
          if (enabledOnly && !e.enabled) return false;
          return true;
        })
        .sort(compareEvents),
    [events, categoryFilter, recurrenceFilter, enabledOnly]
  );

  async function handleDelete(event: EventRecord) {
    if (!window.confirm(`「${event.title}」を削除しますか？`)) return;
    await api.deleteEvent(event.event_id);
    load();
  }

  return (
    <div>
      <div className="page-header">
        <h1>イベント一覧</h1>
        <Link to="/events/new" className="btn btn-primary">
          + 新規イベント
        </Link>
      </div>

      <div className="filter-bar">
        <select value={categoryFilter} onChange={(e) => setCategoryFilter(e.target.value as Category | "")}>
          <option value="">カテゴリ: すべて</option>
          {Object.entries(CATEGORY_LABELS).map(([value, label]) => (
            <option key={value} value={value}>
              {label}
            </option>
          ))}
        </select>
        <select
          value={recurrenceFilter}
          onChange={(e) => setRecurrenceFilter(e.target.value as RecurrenceType | "")}
        >
          <option value="">繰り返し: すべて</option>
          {Object.entries(RECURRENCE_LABELS).map(([value, label]) => (
            <option key={value} value={value}>
              {label}
            </option>
          ))}
        </select>
        <label className="checkbox-label">
          <input
            type="checkbox"
            checked={enabledOnly}
            onChange={(e) => setEnabledOnly(e.target.checked)}
          />
          有効のみ
        </label>
      </div>

      {error && <p className="error-text">{error}</p>}
      {loading ? (
        <p>読み込み中...</p>
      ) : (
        <div className="table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                <th>ID</th>
                <th>タイトル</th>
                <th>カテゴリ</th>
                <th>繰り返し</th>
                <th>状態</th>
                <th>操作</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((event) => (
                <tr key={event.event_id} data-label={event.title}>
                  <td data-th="ID">
                    <Link to={`/events/${event.event_id}`} className="mono">
                      {event.event_id}
                    </Link>
                  </td>
                  <td data-th="タイトル">
                    <Link to={`/events/${event.event_id}`}>{event.title}</Link>
                  </td>
                  <td data-th="カテゴリ">{CATEGORY_LABELS[event.category]}</td>
                  <td data-th="繰り返し">{formatRecurrence(event)}</td>
                  <td data-th="状態">
                    <span className={`badge ${event.enabled ? "badge-success" : "badge-muted"}`}>
                      {event.enabled ? "有効" : "無効"}
                    </span>
                  </td>
                  <td data-th="操作">
                    <Link to={`/events/${event.event_id}/edit`}>編集</Link>{" "}
                    <button className="link-button" onClick={() => handleDelete(event)}>
                      削除
                    </button>
                  </td>
                </tr>
              ))}
              {filtered.length === 0 && (
                <tr>
                  <td colSpan={6} className="empty-row">
                    イベントがありません
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
