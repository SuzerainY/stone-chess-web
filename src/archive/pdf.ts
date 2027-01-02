import { createHash } from "node:crypto";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";

import type { Paper } from "./paper";

export type PdfRecord = {
  readonly content: string;
  readonly pdf: string;
};

export type PdfManifest = Readonly<Record<string, PdfRecord>>;

export type PdfStore = {
  readonly manifest: PdfManifest;
  readonly file: (slug: string) => Buffer | undefined;
};

export type PdfState = "current" | "missing" | "stale" | "altered";

export const manifestFile = "manifest.json";

export const paperDigestMeta = "stone-paper-digest";

const pdfProblemText: Readonly<Record<Exclude<PdfState, "current">, string>> = {
  missing: "has no PDF",
  stale: "has a PDF made from different content",
  altered: "has a PDF whose bytes differ from its manifest",
};

export function pdfRoot(): string {
  return join(process.cwd(), "archive-pdf");
}

export function pdfFile(root: string, slug: string): string {
  return join(root, `${slug}.pdf`);
}

export function pdfStore(root: string): PdfStore {
  const manifestPath = join(root, manifestFile);
  const manifest: PdfManifest = existsSync(manifestPath) ? JSON.parse(readFileSync(manifestPath, "utf8")) : {};
  return {
    manifest,
    file: (slug) => {
      const path = pdfFile(root, slug);
      return existsSync(path) ? readFileSync(path) : undefined;
    },
  };
}

export function sha256(bytes: Uint8Array | string): string {
  return createHash("sha256").update(bytes).digest("hex");
}

const withMapEntries = (_: string, value: unknown) => (value instanceof Map ? [...value] : value);

export function paperJson(paper: Paper): string {
  return JSON.stringify(paper, withMapEntries);
}

export function paperDigest(paper: Paper, siteUrl: string): string {
  return sha256(JSON.stringify([siteUrl, paperJson(paper)]));
}

function stateOf(record: PdfRecord | undefined, file: Buffer | undefined, digest: string): PdfState {
  if (record === undefined || file === undefined) {
    return "missing";
  }
  if (record.content !== digest) {
    return "stale";
  }
  return record.pdf === sha256(file) ? "current" : "altered";
}

export function pdfState(paper: Paper, siteUrl: string, store: PdfStore): PdfState {
  return stateOf(store.manifest[paper.slug], store.file(paper.slug), paperDigest(paper, siteUrl));
}

export function currentPdf(paper: Paper, siteUrl: string, store: PdfStore): Buffer | undefined {
  return pdfState(paper, siteUrl, store) === "current" ? store.file(paper.slug) : undefined;
}

export function pdfProblems(papers: readonly Paper[], siteUrl: string, store: PdfStore): readonly string[] {
  return papers
    .filter((paper) => paper.status !== "draft")
    .map((paper) => [paper.slug, pdfState(paper, siteUrl, store)] as const)
    .flatMap(([slug, state]) => (state === "current" ? [] : [`${slug} ${pdfProblemText[state]}`]));
}

export function withRecord(manifest: PdfManifest, slug: string, record: PdfRecord): PdfManifest {
  const entries = [...Object.entries(manifest).filter(([key]) => key !== slug), [slug, record] as const];
  return Object.fromEntries(entries.toSorted(([a], [b]) => a.localeCompare(b)));
}

export function manifestText(manifest: PdfManifest): string {
  return `${JSON.stringify(manifest, null, 2)}\n`;
}
