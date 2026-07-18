import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import ClipCard from "./components/ClipCard.tsx";
import DriveBridge from "./components/DriveBridge.tsx";
import {
  deleteClip,
  getClip,
  listClips,
  markBackedUp,
  putClip,
  type ClipMeta,
} from "./lib/db.ts";
import { isConnected, uploadClip } from "./lib/googleDrive.ts";
import { gameNameForHash, parseCaptureFilename } from "./lib/switchAlbum.ts";

type KindFilter = "all" | "video" | "screenshot";

export default function App() {
  const [clips, setClips] = useState<ClipMeta[]>([]);
  const [search, setSearch] = useState("");
  const [kindFilter, setKindFilter] = useState<KindFilter>("all");
  const [gameFilter, setGameFilter] = useState("all");
  const [importNote, setImportNote] = useState<string | null>(null);
  const [backingUpIds, setBackingUpIds] = useState<Set<string>>(new Set());
  const [driveConnected, setDriveConnected] = useState(isConnected());
  const [, forceRender] = useState(0);
  const fileInput = useRef<HTMLInputElement>(null);

  const refresh = useCallback(() => {
    listClips().then((all) =>
      setClips(all.map(({ blob: _blob, ...meta }) => meta)),
    );
  }, []);

  useEffect(refresh, [refresh]);

  async function importFiles(files: FileList | File[]) {
    const media = Array.from(files).filter((f) =>
      /\.(mp4|jpg|jpeg|png)$/i.test(f.name),
    );
    if (media.length === 0) {
      setImportNote("No .mp4 or .jpg captures found in that selection.");
      return;
    }
    let imported = 0;
    for (const file of media) {
      const parsed = parseCaptureFilename(file.name);
      if (!parsed) continue;
      const id = `${file.name}-${file.size}`;
      await putClip({
        id,
        name: file.name,
        kind: parsed.kind,
        gameHash: parsed.gameHash,
        capturedAt: parsed.capturedAt?.getTime() ?? null,
        importedAt: Date.now(),
        size: file.size,
        mimeType:
          file.type || (parsed.kind === "video" ? "video/mp4" : "image/jpeg"),
        generation: "unknown",
        backedUpFileId: null,
        blob: file,
      });
      imported++;
    }
    setImportNote(
      `Imported ${imported} capture${imported === 1 ? "" : "s"} into your library. 🎉`,
    );
    refresh();
  }

  async function handleBackup(id: string) {
    if (!isConnected()) {
      setImportNote("Connect the Google Bridge below before backing up. 🌉");
      document.getElementById("bridge")?.scrollIntoView({ behavior: "smooth" });
      return;
    }
    setBackingUpIds((s) => new Set(s).add(id));
    try {
      const rec = await getClip(id);
      if (rec) {
        const driveId = await uploadClip(rec.name, rec.blob, rec.mimeType);
        await markBackedUp(id, driveId);
      }
    } catch (err) {
      setImportNote(err instanceof Error ? err.message : String(err));
    } finally {
      setBackingUpIds((s) => {
        const next = new Set(s);
        next.delete(id);
        return next;
      });
      refresh();
    }
  }

  async function handleBackupAll() {
    for (const clip of clips) {
      if (!clip.backedUpFileId) await handleBackup(clip.id);
    }
  }

  async function handleDelete(id: string) {
    await deleteClip(id);
    refresh();
  }

  const games = useMemo(() => {
    const set = new Map<string, string>();
    for (const c of clips) {
      if (c.gameHash) set.set(c.gameHash, gameNameForHash(c.gameHash));
    }
    return [...set.entries()].sort((a, b) => a[1].localeCompare(b[1]));
  }, [clips]);

  const visible = clips.filter((c) => {
    if (kindFilter !== "all" && c.kind !== kindFilter) return false;
    if (gameFilter !== "all" && c.gameHash !== gameFilter) return false;
    if (
      search &&
      !`${c.name} ${gameNameForHash(c.gameHash)}`
        .toLowerCase()
        .includes(search.toLowerCase())
    )
      return false;
    return true;
  });

  const pendingCount = clips.filter((c) => !c.backedUpFileId).length;
  const videoCount = clips.filter((c) => c.kind === "video").length;

  return (
    <div className="app">
      <header className="hero">
        <div className="hero-badges">
          <span className="badge badge-red">Switch 1</span>
          <span className="badge badge-blue">Switch 2</span>
        </div>
        <h1>
          Switch<span className="grad">Clipse!</span>
        </h1>
        <p className="tagline">
          Your Nintendo Switch recordings &amp; screen clips — one library,
          bridged to Google Drive, spiced up with AI. ✨
        </p>
        <div className="hero-cta">
          <button className="btn btn-primary btn-big" onClick={() => fileInput.current?.click()}>
            📥 Import from SD card / folder
          </button>
          <a className="btn btn-big" href="#bridge">
            🌉 Set up Google Bridge
          </a>
        </div>
        <p className="hint">
          Pop your Switch's microSD into your computer and pick the{" "}
          <code>Nintendo/Album</code> folder — SwitchClipse reads the capture
          date and game for every file automatically.
        </p>
        <input
          ref={fileInput}
          type="file"
          multiple
          // @ts-expect-error non-standard folder-picker attribute
          webkitdirectory=""
          style={{ display: "none" }}
          onChange={(e) => e.target.files && importFiles(e.target.files)}
        />
      </header>

      <section
        className="dropzone"
        onDragOver={(e) => e.preventDefault()}
        onDrop={(e) => {
          e.preventDefault();
          importFiles(e.dataTransfer.files);
        }}
      >
        Drag &amp; drop clips or screenshots here (.mp4 / .jpg)
      </section>

      {importNote && <p className="import-note">{importNote}</p>}

      <section className="stats">
        <div className="stat">
          <strong>{clips.length}</strong>
          <span>captures</span>
        </div>
        <div className="stat">
          <strong>{videoCount}</strong>
          <span>video clips</span>
        </div>
        <div className="stat">
          <strong>{clips.length - videoCount}</strong>
          <span>screenshots</span>
        </div>
        <div className="stat">
          <strong>{clips.length - pendingCount}</strong>
          <span>backed up ☁️</span>
        </div>
      </section>

      <section className="toolbar">
        <input
          className="search"
          placeholder="🔍 Search clips or games…"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
        <select value={kindFilter} onChange={(e) => setKindFilter(e.target.value as KindFilter)}>
          <option value="all">All types</option>
          <option value="video">🎬 Video clips</option>
          <option value="screenshot">📸 Screenshots</option>
        </select>
        <select value={gameFilter} onChange={(e) => setGameFilter(e.target.value)}>
          <option value="all">All games</option>
          {games.map(([hash, name]) => (
            <option key={hash} value={hash}>
              {name}
            </option>
          ))}
        </select>
      </section>

      {visible.length === 0 ? (
        <div className="empty">
          <p>🕹️ No captures yet.</p>
          <p>Import your Switch Album folder above to fill your library.</p>
        </div>
      ) : (
        <main className="grid">
          {visible.map((clip) => (
            <ClipCard
              key={clip.id}
              clip={clip}
              onDelete={handleDelete}
              onBackup={handleBackup}
              onRenamedGame={() => forceRender((n) => n + 1)}
              backingUp={backingUpIds.has(clip.id)}
            />
          ))}
        </main>
      )}

      <DriveBridge
        onConnectedChange={setDriveConnected}
        onBackupAll={handleBackupAll}
        backingUp={backingUpIds.size > 0}
        pendingCount={pendingCount}
      />

      <footer className="footer">
        <p>
          SwitchClipse! — {driveConnected ? "bridge online ✅" : "bridge offline"} ·
          local-first: your clips stay in your browser &amp; your Drive.
        </p>
      </footer>
    </div>
  );
}
