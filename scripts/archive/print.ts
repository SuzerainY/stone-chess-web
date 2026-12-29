import { paperDigestMeta } from "@/archive/pdf";

export const browserVariable = "STONE_PDF_BROWSER";

export const defaultBase = "http://localhost:3000";

const pdfMagic = "%PDF-";

export const printOptions = {
  printBackground: false,
  preferCSSPageSize: true,
  displayHeaderFooter: false,
  generateTaggedPDF: true,
} as const;

export const styledScript = `(() => {
  const sheets = [...document.querySelectorAll('link[rel="stylesheet"]')];
  return sheets.length > 0 && sheets.every((link) => (link.sheet?.cssRules.length ?? 0) > 0);
})()`;

export function pageDigest(html: string): string | undefined {
  return new RegExp(`<meta name="${paperDigestMeta}" content="([0-9a-f]{64})"`).exec(html)?.[1];
}

export function launchArgs(profile: string): readonly string[] {
  return [
    "--headless=new",
    "--disable-gpu",
    "--no-first-run",
    "--remote-debugging-port=0",
    `--user-data-dir=${profile}`,
    "about:blank",
  ];
}

export function devtoolsAddress(output: string): string | undefined {
  return /DevTools listening on (ws:\/\/\S+)/.exec(output)?.[1];
}

export function siteLinksScript(siteUrl: string): string {
  return `document.fonts.ready.then(() => {
  for (const link of document.querySelectorAll('a[href^="/"]')) {
    link.href = new URL(link.getAttribute("href"), ${JSON.stringify(siteUrl)}).href;
  }
  return true;
})`;
}

export function isPdf(bytes: Uint8Array): boolean {
  return Buffer.from(bytes.subarray(0, pdfMagic.length)).toString("latin1") === pdfMagic;
}
