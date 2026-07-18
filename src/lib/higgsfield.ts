// "Spice It Up" — effect presets with an instant local CSS-filter preview and
// an optional Higgsfield AI hookup (bring your own API key) for real
// generative video effects.

export interface SpicePreset {
  id: string;
  label: string;
  emoji: string;
  /** CSS filter applied for the instant in-browser preview. */
  cssFilter: string;
  /** Prompt sent to Higgsfield when the AI hookup is configured. */
  prompt: string;
}

export const SPICE_PRESETS: SpicePreset[] = [
  {
    id: "victory-lap",
    label: "Victory Lap",
    emoji: "🏆",
    cssFilter: "saturate(1.6) contrast(1.15) brightness(1.05)",
    prompt: "epic victory montage, golden confetti, dramatic slow-motion zoom",
  },
  {
    id: "retro-crt",
    label: "Retro CRT",
    emoji: "📺",
    cssFilter: "sepia(0.35) hue-rotate(-10deg) contrast(1.25) saturate(1.3)",
    prompt: "retro CRT scanlines, VHS grain, 90s arcade glow",
  },
  {
    id: "neon-hyper",
    label: "Neon Hyper",
    emoji: "⚡",
    cssFilter: "saturate(2) hue-rotate(25deg) contrast(1.2)",
    prompt: "neon cyberpunk color grade, electric glow trails, hyper speed ramp",
  },
  {
    id: "dreamcore",
    label: "Dreamcore",
    emoji: "🌈",
    cssFilter: "blur(0.6px) saturate(1.4) brightness(1.15) hue-rotate(-15deg)",
    prompt: "dreamy pastel haze, soft bloom, floating particles, ethereal vibe",
  },
  {
    id: "boss-battle",
    label: "Boss Battle",
    emoji: "🔥",
    cssFilter: "contrast(1.35) saturate(1.5) brightness(0.95)",
    prompt: "intense boss battle grade, embers, screen-shake energy, cinematic teal-orange",
  },
];

const KEY_STORAGE = "switchclipse.higgsfieldKey";

export function getSavedHiggsfieldKey(): string {
  return localStorage.getItem(KEY_STORAGE) ?? "";
}

export function saveHiggsfieldKey(key: string) {
  localStorage.setItem(KEY_STORAGE, key.trim());
}

export interface SpiceJobResult {
  status: "queued" | "preview-only";
  message: string;
}

/**
 * Kick off a Higgsfield video-effect job for a clip. Without an API key this
 * resolves to preview-only mode so the UI still delivers the local effect.
 */
export async function submitSpiceJob(
  preset: SpicePreset,
  clipName: string,
): Promise<SpiceJobResult> {
  const apiKey = getSavedHiggsfieldKey();
  if (!apiKey) {
    return {
      status: "preview-only",
      message:
        "Local preview applied. Add a Higgsfield API key in settings to render this effect with AI.",
    };
  }
  const resp = await fetch("https://platform.higgsfield.ai/v1/jobs", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${apiKey}`,
    },
    body: JSON.stringify({
      type: "video-effect",
      prompt: preset.prompt,
      source: clipName,
    }),
  });
  if (!resp.ok) {
    throw new Error(
      `Higgsfield request failed (${resp.status}). Check your API key and plan.`,
    );
  }
  return {
    status: "queued",
    message: `"${preset.label}" queued on Higgsfield for ${clipName}. Check your Higgsfield dashboard for the render.`,
  };
}
