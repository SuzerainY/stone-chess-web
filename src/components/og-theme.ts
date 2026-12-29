import { readFile } from "node:fs/promises";
import { join } from "node:path";

export const ogSize = { width: 1200, height: 630 };

export const graphite = {
  background: "#0a0a0a",
  glow: "#262626",
  foreground: "#fafafa",
  muted: "#a1a1a1",
} as const;

export const ogBackground = {
  backgroundColor: graphite.background,
  backgroundImage: `radial-gradient(circle at 50% 0%, ${graphite.glow}, ${graphite.background} 70%)`,
  color: graphite.foreground,
} as const;

export async function crownSrc(): Promise<string> {
  const crown = await readFile(join(process.cwd(), "src/assets/stone-chess-crown.png"));
  return `data:image/png;base64,${crown.toString("base64")}`;
}
