// Nintendo Switch (1 & 2) Album parsing.
//
// Captures live on the SD card under /Nintendo/Album/YYYY/MM/DD/ and are named
//   YYYYMMDDHHMMSSII-<32-hex-game-hash>.jpg|.mp4
// where II is a per-second index and the 32-hex suffix is a hash derived from
// the game's title ID (stable per game, shared by every player).

export type MediaKind = "video" | "screenshot";

export interface ParsedCapture {
  capturedAt: Date | null;
  gameHash: string | null;
  kind: MediaKind;
}

/** Community-documented game hashes for popular titles. Unknown hashes can be
 *  named by the user; those labels persist in localStorage. */
export const KNOWN_GAME_HASHES: Record<string, string> = {
  "0E7DF678130F4F0FA2C88AE72B47AFDF": "Super Smash Bros. Ultimate",
  F1C11A22FAEE3B82F21B330E1B786A39: "The Legend of Zelda: Breath of the Wild",
  "16851BE00BC6068871FE49D98876D6C5": "Mario Kart 8 Deluxe",
  "8AEDFF741E2D23FBED39474178692DAF": "Super Mario Odyssey",
  "397A963DA4660090D65D330174AC6B04": "Splatoon 2",
  "4CE9651EE88A979D41F24CE8D6EA1C23": "Animal Crossing: New Horizons",
  "57B4628D2267231D57E0FC1078C0596D": "Splatoon 3",
};

const CUSTOM_NAMES_KEY = "switchclipse.gameNames";

export function loadCustomGameNames(): Record<string, string> {
  try {
    return JSON.parse(localStorage.getItem(CUSTOM_NAMES_KEY) ?? "{}");
  } catch {
    return {};
  }
}

export function saveCustomGameName(hash: string, name: string) {
  const names = loadCustomGameNames();
  if (name.trim()) names[hash] = name.trim();
  else delete names[hash];
  localStorage.setItem(CUSTOM_NAMES_KEY, JSON.stringify(names));
}

export function gameNameForHash(hash: string | null): string {
  if (!hash) return "Unknown game";
  return (
    loadCustomGameNames()[hash] ?? KNOWN_GAME_HASHES[hash] ?? "Unknown game"
  );
}

const CAPTURE_RE = /^(\d{4})(\d{2})(\d{2})(\d{2})(\d{2})(\d{2})\d{2}-([0-9A-Fa-f]{32})\.(jpg|jpeg|png|mp4)$/;

export function parseCaptureFilename(name: string): ParsedCapture | null {
  const base = name.split("/").pop() ?? name;
  const ext = base.toLowerCase().split(".").pop() ?? "";
  const kind: MediaKind = ext === "mp4" ? "video" : "screenshot";
  if (!["jpg", "jpeg", "png", "mp4"].includes(ext)) return null;

  const m = base.match(CAPTURE_RE);
  if (!m) {
    // Not a stock Album name (e.g. renamed, or shared via the Switch 2 app) —
    // still importable, just without parsed metadata.
    return { capturedAt: null, gameHash: null, kind };
  }
  const [, y, mo, d, h, mi, s, hash] = m;
  const date = new Date(
    Number(y),
    Number(mo) - 1,
    Number(d),
    Number(h),
    Number(mi),
    Number(s),
  );
  return {
    capturedAt: isNaN(date.getTime()) ? null : date,
    gameHash: hash.toUpperCase(),
    kind,
  };
}

/** Guess which console generation a capture came from. Switch 2 records up to
 *  1080p/60 and screenshots HDR; Switch 1 caps at 720p30 video. Resolution is
 *  probed lazily by the UI — this is the filename-only fallback. */
export function consoleGenerationForFile(file: File): "switch-1" | "switch-2" | "unknown" {
  // No generation marker exists in filenames; default to unknown and let the
  // UI upgrade the guess once media dimensions are known.
  void file;
  return "unknown";
}
