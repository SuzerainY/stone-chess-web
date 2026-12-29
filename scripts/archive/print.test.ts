import { describe, expect, test } from "vitest";

import { paperDigestMeta } from "@/archive/pdf";

import { devtoolsAddress, isPdf, launchArgs, pageDigest, printOptions, siteLinksScript, styledScript } from "./print";

const digest = "a".repeat(64);

describe("pageDigest", () => {
  test("reads the content digest the page was built from", () => {
    expect(pageDigest(`<head><meta name="${paperDigestMeta}" content="${digest}"/></head>`)).toBe(digest);
  });

  test("finds none on a page without one", () => {
    expect(pageDigest("<head><title>Stone Chess</title></head>")).toBeUndefined();
  });
});

describe("the browser", () => {
  test("starts headless in its own profile, reachable over the DevTools protocol", () => {
    const args = launchArgs("profile");
    expect(args).toContain("--headless=new");
    expect(args).toContain("--remote-debugging-port=0");
    expect(args).toContain("--user-data-dir=profile");
  });

  test("announces the DevTools address the script connects to", () => {
    const line = "\nDevTools listening on ws://127.0.0.1:40123/devtools/browser/abc-123\n";
    expect(devtoolsAddress(line)).toBe("ws://127.0.0.1:40123/devtools/browser/abc-123");
    expect(devtoolsAddress("starting")).toBeUndefined();
  });

  test("prints a tagged PDF at the page's own size, without the browser's header and footer", () => {
    expect(printOptions).toMatchObject({ displayHeaderFooter: false, preferCSSPageSize: true, generateTaggedPDF: true });
  });

  test("points the printed page's site links at the live site after its fonts load, and leaves in-page links alone", () => {
    const script = siteLinksScript("https://stonechess.com");
    expect(script).toContain("document.fonts.ready");
    expect(script).toContain(`a[href^="/"]`);
  });
});

describe("the style check", () => {
  const loaded = { cssRules: [{}] };
  const run = (sheets: readonly unknown[]) =>
    new Function("document", `return ${styledScript}`)({ querySelectorAll: () => sheets.map((sheet) => ({ sheet })) }) as boolean;

  test("passes a page whose stylesheets all loaded", () => {
    expect(run([loaded, loaded])).toBe(true);
  });

  test("fails a page with a missing stylesheet, or with none", () => {
    expect(run([loaded, null])).toBe(false);
    expect(run([loaded, { cssRules: [] }])).toBe(false);
    expect(run([])).toBe(false);
  });
});

describe("isPdf", () => {
  test("accepts a PDF's magic bytes and nothing else", () => {
    expect(isPdf(Buffer.from("%PDF-1.7\n"))).toBe(true);
    expect(isPdf(Buffer.from("<!DOCTYPE html>"))).toBe(false);
  });
});
