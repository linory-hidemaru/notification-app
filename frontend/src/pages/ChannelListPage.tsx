import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { api } from "../api/client";
import { ChannelRecord } from "../types";

export default function ChannelListPage() {
  const [channels, setChannels] = useState<ChannelRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  async function load() {
    setLoading(true);
    setError(null);
    try {
      setChannels(await api.listChannels());
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    load();
  }, []);

  async function handleDelete(channel: ChannelRecord) {
    if (!window.confirm(`「${channel.name}」を削除しますか？`)) return;
    try {
      await api.deleteChannel(channel.channel_id);
      load();
    } catch (err) {
      alert(err instanceof Error ? err.message : String(err));
    }
  }

  return (
    <div>
      <div className="page-header">
        <h1>通知先一覧</h1>
        <Link to="/channels/new" className="btn btn-primary">
          + 新規通知先
        </Link>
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
                <th>表示名</th>
                <th>種別</th>
                <th>状態</th>
                <th>操作</th>
              </tr>
            </thead>
            <tbody>
              {channels.map((channel) => (
                <tr key={channel.channel_id} data-label={channel.name}>
                  <td data-th="ID">
                    <span className="mono">{channel.channel_id}</span>
                  </td>
                  <td data-th="表示名">{channel.name}</td>
                  <td data-th="種別">{channel.type}</td>
                  <td data-th="状態">
                    <span className={`badge ${channel.enabled ? "badge-success" : "badge-muted"}`}>
                      {channel.enabled ? "有効" : "無効"}
                    </span>
                  </td>
                  <td data-th="操作">
                    <Link to={`/channels/${channel.channel_id}`}>編集</Link>{" "}
                    <button className="link-button" onClick={() => handleDelete(channel)}>
                      削除
                    </button>
                  </td>
                </tr>
              ))}
              {channels.length === 0 && (
                <tr>
                  <td colSpan={5} className="empty-row">
                    通知先がありません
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
