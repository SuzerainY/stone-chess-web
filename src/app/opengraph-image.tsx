import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { ImageResponse } from "next/og";

import { site } from "@/content/site";

export const alt = `${site.name}. ${site.tagline}`;
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

const graphite = {
  background: "#0a0a0a",
  glow: "#262626",
  foreground: "#fafafa",
  muted: "#a1a1a1",
} as const;

const crownSize = 200;

const crown = await readFile(join(process.cwd(), "src/assets/stone-chess-crown.png"));
const crownSrc = `data:image/png;base64,${crown.toString("base64")}`;

export default function OpenGraphImage() {
  return new ImageResponse(
    <div
      style={{
        width: "100%",
        height: "100%",
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        justifyContent: "center",
        padding: "0 120px",
        backgroundColor: graphite.background,
        backgroundImage: `radial-gradient(circle at 50% 0%, ${graphite.glow}, ${graphite.background} 70%)`,
        color: graphite.foreground,
        textAlign: "center",
      }}
    >
      <div
        style={{
          width: crownSize,
          height: crownSize,
          backgroundImage: `url(${crownSrc})`,
          backgroundSize: `${crownSize}px ${crownSize}px`,
        }}
      />
      <div style={{ marginTop: 32, fontSize: 96, letterSpacing: "-0.04em" }}>{site.name}</div>
      <div style={{ marginTop: 24, fontSize: 34, lineHeight: 1.35, color: graphite.muted }}>{site.tagline}</div>
    </div>,
    size,
  );
}
