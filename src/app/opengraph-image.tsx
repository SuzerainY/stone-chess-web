import { ImageResponse } from "next/og";

import { crownSrc, graphite, ogBackground, ogSize } from "@/components/og-theme";
import { site } from "@/content/site";

export const alt = `${site.name}. ${site.tagline}`;
export const size = ogSize;
export const contentType = "image/png";

const crownSize = 200;

const crown = await crownSrc();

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
        ...ogBackground,
        textAlign: "center",
      }}
    >
      <div
        style={{
          width: crownSize,
          height: crownSize,
          backgroundImage: `url(${crown})`,
          backgroundSize: `${crownSize}px ${crownSize}px`,
        }}
      />
      <div style={{ marginTop: 32, fontSize: 96, letterSpacing: "-0.04em" }}>{site.name}</div>
      <div style={{ marginTop: 24, fontSize: 34, lineHeight: 1.35, color: graphite.muted }}>{site.tagline}</div>
    </div>,
    size,
  );
}
