import { pdfFileName, pdfPath, type Paper } from "@/archive/paper";
import { ShareMenu, type SharePdf } from "@/components/archive/share-menu";
import { archiveContent } from "@/content/archive";

const copy = archiveContent.labels;

export const sharePdf = (paper: Paper, printed: boolean): SharePdf | undefined =>
  printed ? { href: pdfPath(paper), fileName: pdfFileName(paper) } : undefined;

type PaperShareProps = { readonly paper: Paper; readonly url: string; readonly pdf: SharePdf | undefined };

export function PaperShare({ paper, url, pdf }: PaperShareProps) {
  const labels = {
    share: copy.share,
    copyLink: copy.copyLink,
    downloadPdf: copy.downloadPdf,
    copied: copy.linkCopied(paper.authors ?? archiveContent.author, paper.license),
    notCopied: copy.linkNotCopied(url),
  };
  return <ShareMenu url={url} pdf={pdf} labels={labels} />;
}
