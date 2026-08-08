import { FormEvent, useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { api } from "../api/client";
import { ChannelInput } from "../types";

export default function ChannelFormPage() {
  const { channelId } = useParams();
  const isEdit = Boolean(channelId);
  const navigate = useNavigate();

  const [name, setName] = useState("");
  const [webhookUrl, setWebhookUrl] = useState("");
  const [enabled, setEnabled] = useState(true);
  const [loading, setLoading] = useState(isEdit);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!channelId) return;
    setLoading(true);
    api
      .listChannels()
      .then((channels) => {
        const channel = channels.find((c) => c.channel_id === channelId);
        if (!channel) {
          setError("通知先が見つかりません");
          return;
        }
        setName(channel.name);
        setWebhookUrl(channel.config.webhook_url);
        setEnabled(channel.enabled);
      })
      .finally(() => setLoading(false));
  }, [channelId]);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);

    if (!name.trim()) {
      setError("表示名を入力してください");
      return;
    }
    if (!webhookUrl.startsWith("https://hooks.slack.com/services/")) {
      setError("Webhook URLは https://hooks.slack.com/services/ で始まる形式で入力してください");
      return;
    }

    const input: ChannelInput = {
      name: name.trim(),
      type: "SLACK",
      config: { webhook_url: webhookUrl.trim() },
      enabled,
    };

    setSaving(true);
    try {
      if (isEdit && channelId) {
        await api.updateChannel(channelId, input);
      } else {
        await api.createChannel(input);
      }
      navigate("/channels");
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setSaving(false);
    }
  }

  if (loading) return <p>読み込み中...</p>;

  return (
    <div>
      <h1>{isEdit ? "通知先編集" : "通知先新規作成"}</h1>

      <form className="form-card" onSubmit={handleSubmit}>
        {isEdit && (
          <label className="form-field form-field-full">
            ID（変更不可）
            <input type="text" className="mono" value={channelId} disabled />
          </label>
        )}

        <label className="form-field">
          表示名
          <input
            type="text"
            value={name}
            maxLength={50}
            onChange={(e) => setName(e.target.value)}
            required
          />
        </label>

        <label className="form-field">
          種別
          <select value="SLACK" disabled>
            <option value="SLACK">Slack</option>
          </select>
        </label>

        <label className="form-field form-field-full">
          Webhook URL
          <input
            type="text"
            value={webhookUrl}
            placeholder="https://hooks.slack.com/services/..."
            onChange={(e) => setWebhookUrl(e.target.value)}
          />
        </label>

        <label className="checkbox-label">
          <input type="checkbox" checked={enabled} onChange={(e) => setEnabled(e.target.checked)} />
          有効にする
        </label>

        {error && <p className="error-text form-field-full">{error}</p>}

        <div className="form-actions form-field-full">
          <button type="button" className="btn" onClick={() => navigate("/channels")}>
            キャンセル
          </button>
          <button type="submit" className="btn btn-primary" disabled={saving}>
            保存
          </button>
        </div>
      </form>
    </div>
  );
}
