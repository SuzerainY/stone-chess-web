import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";

import { describe, expect, test } from "vitest";

import { archiveContent, papers } from "@/content/archive";
import { site } from "@/content/site";

import { paperProblems } from "./checks";
import { evidenceReader, evidenceRoot } from "./evidence";
import { editionSeries } from "./paper";
import { pdfProblems, pdfRoot, pdfStore } from "./pdf";
import { sharedSlugs } from "./registry";

const archiveRoutes = join(process.cwd(), "src", "app", "archive");
const sharedRoutes: ReadonlySet<string> = new Set(["feed.xml", ...editionSeries]);
const paperRouteFiles = ["page.tsx", "opengraph-image.tsx", join("paper.pdf", "route.ts")] as const;

const evidenceReadme = "README.md";

const readme = (slug: string) => {
  const path = join(evidenceRoot(slug), evidenceReadme);
  return existsSync(path) ? readFileSync(path, "utf8") : "";
};

const statusNotices = Object.values(archiveContent.statusNotices).filter((notice) => notice !== undefined);

const routeFolders = readdirSync(archiveRoutes, { withFileTypes: true })
  .filter((entry) => entry.isDirectory() && !sharedRoutes.has(entry.name))
  .map((entry) => entry.name);

describe("archive papers", () => {
  test("give each edition series one address that only redirects", () => {
    const files = editionSeries.map((series) => readdirSync(join(archiveRoutes, series)));
    expect(files).toEqual(editionSeries.map(() => ["route.ts"]));
  });

  test("have an address each, so no edition is registered twice", () => {
    expect(sharedSlugs(papers)).toEqual([]);
  });

  test("have one route folder each, and every route folder is a paper", () => {
    expect(routeFolders.toSorted()).toEqual(papers.map((paper) => paper.slug).toSorted());
  });

  test("route folders hold a page, its card and its PDF route", () => {
    const missing = routeFolders.flatMap((folder) =>
      paperRouteFiles.filter((file) => !existsSync(join(archiveRoutes, folder, file))).map((file) => `${folder}/${file}`),
    );
    expect(missing).toEqual([]);
  });

  test("have a PDF made from their current content once published", () => {
    expect(pdfProblems(papers, site.url, pdfStore(pdfRoot()))).toEqual([]);
  });

  test("pass every check against their committed evidence", () => {
    const problems = papers.flatMap((paper) =>
      paperProblems(paper, evidenceReader(evidenceRoot(paper.slug))).map((problem) => `${paper.slug}: ${problem}`),
    );
    expect(problems).toEqual([]);
  });

  test("explain their evidence folder in a README that carries the paper's status notice and no other", () => {
    const wrong = papers.filter((paper) => {
      const text = readme(paper.slug);
      const notice = archiveContent.statusNotices[paper.status];
      const shown = statusNotices.filter((candidate) => text.includes(candidate));
      return text === "" || shown.join() !== (notice ?? "");
    });
    expect(wrong.map((paper) => paper.slug)).toEqual([]);
  });
});
