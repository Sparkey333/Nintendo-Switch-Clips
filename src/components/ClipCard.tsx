import { useEffect, useMemo, useState } from "react";
import type { ClipMeta } from "../lib/db.ts";
import { getClip } from "../lib/db.ts";
import { gameNameForHash, saveCustomGameName } from "../lib/switchAlbum.ts";
import {
  SPICE_PRESETS,
  submitSpiceJob,
  type SpicePreset,
} from "../lib/higgsfield.ts";

interface Props {
  clip: ClipMeta;
  onDelete: (id: string) => void;
  onBackup: (id: string) => void;
  onRenamedGame: () => void;
  backingUp: boolean;
}

export default function ClipCard({
  clip,
  onDelete,
  onBackup,
  onRenamedGame,
  backingUp,
}: Props) {
  const [url, setUrl] = useState<string | null>(null);
  const [preset, setPreset] = useState<SpicePreset | null>(null);
  const [spiceNote, setSpiceNote] = useState<string | null>(null);

  useEffect(() => {
    let objectUrl: string | null = null;
    getClip(clip.id).then((rec) => {
      if (rec) {
        objectUrl = URL.createObjectURL(rec.blob);
        setUrl(objectUrl);
      }
    });
    return () => {
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [clip.id]);

  const gameName = useMemo(
    () => gameNameForHash(clip.gameHash),
    [clip.gameHash],
  );

  const when = clip.capturedAt
    ? new Date(clip.capturedAt).toLocaleString()
    : "Unknown date";

  async function applyPreset(p: SpicePreset | null) {
    setPreset(p);
    setSpiceNote(null);
    if (!p) return;
    try {
      const result = await submitSpiceJob(p, clip.name);
      setSpiceNote(result.message);
    } catch (err) {
      setSpiceNote(err instanceof Error ? err.message : String(err));
    }
  }

  function renameGame() {
    if (!clip.gameHash) return;
    const next = prompt(
      `Name this game (hash ${clip.gameHash.slice(0, 8)}…):`,
      gameName === "Unknown game" ? "" : gameName,
    );
    if (next === null) return;
    saveCustomGameName(clip.gameHash, next);
    onRenamedGame();
  }

  return (
    <article className="clip-card">
      <div className="clip-media" style={preset ? { filter: preset.cssFilter } : undefined}>
        {url ? (
          clip.kind === "video" ? (
            <video src={url} controls loop muted playsInline preload="metadata" />
          ) : (
            <img src={url} alt={clip.name} loading="lazy" />
          )
        ) : (
          <div className="clip-loading">Loading…</div>
        )}
        <span className={`clip-kind ${clip.kind}`}>
          {clip.kind === "video" ? "🎬 Clip" : "📸 Shot"}
        </span>
        {clip.backedUpFileId && (
          <span className="clip-backed-up" title="Backed up to Google Drive">
            ☁️ Saved
          </span>
        )}
      </div>

      <div className="clip-body">
        <button className="clip-game" onClick={renameGame} title="Click to rename game">
          {gameName}
        </button>
        <p className="clip-when">{when}</p>

        <div className="spice-row">
          <label>✨ Spice</label>
          <select
            value={preset?.id ?? ""}
            onChange={(e) =>
              applyPreset(
                SPICE_PRESETS.find((p) => p.id === e.target.value) ?? null,
              )
            }
          >
            <option value="">None</option>
            {SPICE_PRESETS.map((p) => (
              <option key={p.id} value={p.id}>
                {p.emoji} {p.label}
              </option>
            ))}
          </select>
        </div>
        {spiceNote && <p className="spice-note">{spiceNote}</p>}

        <div className="clip-actions">
          <button
            className="btn btn-small"
            disabled={backingUp || !!clip.backedUpFileId}
            onClick={() => onBackup(clip.id)}
          >
            {clip.backedUpFileId ? "Backed up" : backingUp ? "Uploading…" : "☁️ Back up"}
          </button>
          <button className="btn btn-small btn-danger" onClick={() => onDelete(clip.id)}>
            Delete
          </button>
        </div>
      </div>
    </article>
  );
}
