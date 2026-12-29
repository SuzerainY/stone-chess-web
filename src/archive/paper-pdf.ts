import { papers } from "@/content/archive";
import { site } from "@/content/site";

import { pdfFileName, type Paper } from "./paper";
import { currentPdf, pdfRoot, pdfStore } from "./pdf";
import { archivePaper } from "./published";

export function sitePdf(paper: Paper): Buffer | undefined {
  return currentPdf(paper, site.url, pdfStore(pdfRoot()));
}

const printedPapers: ReadonlySet<Paper> = new Set(papers.filter((paper) => sitePdf(paper) !== undefined));

export const isPrinted = (paper: Paper) => printedPapers.has(paper);

function attachment(paper: Paper, pdf: Buffer): Response {
  return new Response(new Uint8Array(pdf), {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `attachment; filename="${pdfFileName(paper)}"`,
    },
  });
}

export function pdfResponse(slug: string): Response {
  const paper = archivePaper(slug);
  const pdf = paper === undefined ? undefined : sitePdf(paper);
  return paper === undefined || pdf === undefined ? new Response(null, { status: 404 }) : attachment(paper, pdf);
}
