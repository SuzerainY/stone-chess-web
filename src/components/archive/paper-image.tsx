import { ImageResponse } from "next/og";

import SiteImage from "@/app/opengraph-image";
import { lastUpdated, versionNumber, type Paper } from "@/archive/paper";
import { archivePaper } from "@/archive/published";
import { graphite, ogBackground, ogSize } from "@/components/og-theme";
import { archiveContent } from "@/content/archive";
import { site } from "@/content/site";

export const paperImageSize = ogSize;

function paperCard(paper: Paper) {
  const line = [
    archiveContent.kindLabels[paper.kind],
    archiveContent.statusLabels[paper.status],
    archiveContent.labels.version(versionNumber(paper)),
    lastUpdated(paper),
  ].join(" · ");
  const edition = archiveContent.editionLine(paper.edition);
  return new ImageResponse(
    <div
      style={{
        width: "100%",
        height: "100%",
        display: "flex",
        flexDirection: "column",
        justifyContent: "center",
        padding: "0 96px",
        ...ogBackground,
      }}
    >
      <div style={{ fontSize: 30, color: graphite.muted }}>{`${site.name} · ${archiveContent.title}`}</div>
      <div style={{ marginTop: 28, fontSize: 64, lineHeight: 1.15, letterSpacing: "-0.03em" }}>{paper.title}</div>
      {edition === undefined ? null : <div style={{ marginTop: 16, fontSize: 38, color: graphite.muted }}>{edition}</div>}
      <div style={{ marginTop: 32, fontSize: 30, color: graphite.muted }}>{line}</div>
    </div>,
    ogSize,
  );
}

export function paperImage(slug: string) {
  const paper = archivePaper(slug);
  return paper === undefined ? SiteImage() : paperCard(paper);
}

export function paperImageAlt(slug: string): string {
  const paper = archivePaper(slug);
  return paper === undefined ? `${site.name}. ${site.tagline}` : `${archiveContent.markedTitle(paper)}. ${site.name}`;
}
