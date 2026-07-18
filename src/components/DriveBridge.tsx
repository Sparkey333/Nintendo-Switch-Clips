import { useState } from "react";
import {
  connect,
  disconnect,
  getSavedClientId,
  isConnected,
  listBackups,
  saveClientId,
  type DriveBackupFile,
} from "../lib/googleDrive.ts";
import {
  getSavedHiggsfieldKey,
  saveHiggsfieldKey,
} from "../lib/higgsfield.ts";

interface Props {
  onConnectedChange: (connected: boolean) => void;
  onBackupAll: () => void;
  backingUp: boolean;
  pendingCount: number;
}

export default function DriveBridge({
  onConnectedChange,
  onBackupAll,
  backingUp,
  pendingCount,
}: Props) {
  const [clientId, setClientId] = useState(getSavedClientId());
  const [higgsKey, setHiggsKey] = useState(getSavedHiggsfieldKey());
  const [connected, setConnected] = useState(isConnected());
  const [status, setStatus] = useState<string | null>(null);
  const [backups, setBackups] = useState<DriveBackupFile[] | null>(null);
  const [showSettings, setShowSettings] = useState(!getSavedClientId());

  async function handleConnect() {
    saveClientId(clientId);
    setStatus("Opening Google sign-in…");
    try {
      await connect();
      setConnected(true);
      onConnectedChange(true);
      setStatus("Bridge online — Drive is connected. ✅");
    } catch (err) {
      setStatus(err instanceof Error ? err.message : String(err));
    }
  }

  function handleDisconnect() {
    disconnect();
    setConnected(false);
    setBackups(null);
    onConnectedChange(false);
    setStatus("Disconnected.");
  }

  async function refreshBackups() {
    setStatus("Loading Drive backups…");
    try {
      const files = await listBackups();
      setBackups(files);
      setStatus(`${files.length} file(s) in your SwitchClipse Backup folder.`);
    } catch (err) {
      setStatus(err instanceof Error ? err.message : String(err));
    }
  }

  return (
    <section className="panel bridge-panel" id="bridge">
      <div className="panel-head">
        <h2>🌉 Google Bridge</h2>
        <button className="btn btn-ghost" onClick={() => setShowSettings((v) => !v)}>
          {showSettings ? "Hide settings" : "⚙️ Settings"}
        </button>
      </div>
      <p className="panel-sub">
        Connect your Google account and back your capture library up to a
        private <strong>SwitchClipse Backup</strong> folder in Drive.
      </p>

      {showSettings && (
        <div className="settings-grid">
          <label>
            Google OAuth Client ID
            <input
              value={clientId}
              onChange={(e) => setClientId(e.target.value)}
              placeholder="1234567890-abc.apps.googleusercontent.com"
              spellCheck={false}
            />
          </label>
          <label>
            Higgsfield API key (optional, for AI spice renders)
            <input
              value={higgsKey}
              onChange={(e) => {
                setHiggsKey(e.target.value);
                saveHiggsfieldKey(e.target.value);
              }}
              placeholder="hf_…"
              spellCheck={false}
              type="password"
            />
          </label>
          <p className="hint">
            Create a free OAuth Client ID (type “Web application”) in Google
            Cloud Console → APIs &amp; Services → Credentials, enable the Drive
            API, and add this site's origin to “Authorized JavaScript origins”.
          </p>
        </div>
      )}

      <div className="bridge-actions">
        {!connected ? (
          <button className="btn btn-primary" onClick={handleConnect}>
            🔗 Connect Google Drive
          </button>
        ) : (
          <>
            <button
              className="btn btn-primary"
              onClick={onBackupAll}
              disabled={backingUp || pendingCount === 0}
            >
              {backingUp
                ? "Backing up…"
                : `☁️ Back up ${pendingCount} pending clip${pendingCount === 1 ? "" : "s"}`}
            </button>
            <button className="btn" onClick={refreshBackups}>
              📂 View Drive backups
            </button>
            <button className="btn btn-ghost" onClick={handleDisconnect}>
              Disconnect
            </button>
          </>
        )}
      </div>

      {status && <p className="bridge-status">{status}</p>}

      {backups && backups.length > 0 && (
        <ul className="backup-list">
          {backups.map((f) => (
            <li key={f.id}>
              <span>{f.name}</span>
              <span className="backup-meta">
                {f.size ? `${(Number(f.size) / 1024 / 1024).toFixed(1)} MB` : ""}
                {f.modifiedTime
                  ? ` · ${new Date(f.modifiedTime).toLocaleDateString()}`
                  : ""}
              </span>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
