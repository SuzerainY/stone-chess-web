import { spawn, type ChildProcess } from "node:child_process";
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { parseArgs } from "node:util";

import { manifestFile, manifestText, paperDigest, pdfFile, pdfRoot, pdfStore, sha256, withRecord } from "@/archive/pdf";
import { paperPath, type Paper } from "@/archive/paper";
import { papers } from "@/content/archive";
import { site } from "@/content/site";

import { browserVariable, defaultBase, devtoolsAddress, isPdf, launchArgs, pageDigest, printOptions, siteLinksScript, styledScript } from "./print";

const usage = `usage: npm run print:paper -- <slug> [--browser <chrome-or-edge>] [--base <url>] (or set ${browserVariable})`;

const startTimeoutMs = 30000;

type Message = {
  readonly id?: number;
  readonly method?: string;
  readonly params?: unknown;
  readonly result?: Record<string, unknown>;
  readonly error?: { readonly message: string };
};

type Devtools = {
  readonly send: (method: string, params?: object, sessionId?: string) => Promise<Record<string, unknown>>;
  readonly next: (method: string) => Promise<unknown>;
  readonly close: () => void;
};

async function checkServedContent(paper: Paper, url: string): Promise<void> {
  const response = await fetch(url);
  if (!response.ok) {
    throw new Error(`${url} answered ${response.status}; a draft needs a server built with ARCHIVE_DRAFTS=1`);
  }
  if (pageDigest(await response.text()) !== paperDigest(paper, site.url)) {
    throw new Error(`${url} was built from different content than this checkout; rebuild and restart it`);
  }
}

function launch(browser: string, profile: string): Promise<{ process: ChildProcess; address: string }> {
  const child = spawn(browser, [...launchArgs(profile)], { stdio: ["ignore", "ignore", "pipe"] });
  return new Promise((resolve, reject) => {
    let output = "";
    const timer = setTimeout(() => reject(new Error(`${browser} gave no DevTools address`)), startTimeoutMs);
    child.once("error", reject);
    child.stderr?.on("data", (chunk: Buffer) => {
      output += chunk.toString();
      const address = devtoolsAddress(output);
      if (address !== undefined) {
        clearTimeout(timer);
        resolve({ process: child, address });
      }
    });
  });
}

function devtools(socket: WebSocket): Devtools {
  let lastId = 0;
  const replies = new Map<number, (message: Message) => void>();
  const waiters = new Map<string, (params: unknown) => void>();
  socket.addEventListener("message", (event) => {
    const message = JSON.parse(String(event.data)) as Message;
    if (message.id !== undefined) {
      replies.get(message.id)?.(message);
    } else if (message.method !== undefined) {
      waiters.get(message.method)?.(message.params);
    }
  });
  return {
    send: (method, params = {}, sessionId) =>
      new Promise((resolve, reject) => {
        lastId += 1;
        replies.set(lastId, (message) =>
          message.error === undefined ? resolve(message.result ?? {}) : reject(new Error(`${method}: ${message.error.message}`)),
        );
        socket.send(JSON.stringify({ id: lastId, method, params, sessionId }));
      }),
    next: (method) => new Promise((resolve) => waiters.set(method, resolve)),
    close: () => socket.close(),
  };
}

function connect(address: string): Promise<Devtools> {
  const socket = new WebSocket(address);
  return new Promise((resolve, reject) => {
    socket.addEventListener("open", () => resolve(devtools(socket)));
    socket.addEventListener("error", () => reject(new Error(`cannot reach ${address}`)));
  });
}

async function printPage(tools: Devtools, url: string): Promise<Buffer> {
  const { targetId } = await tools.send("Target.createTarget", { url: "about:blank" });
  const { sessionId } = await tools.send("Target.attachToTarget", { targetId, flatten: true });
  const session = String(sessionId);
  await tools.send("Page.enable", {}, session);
  const loaded = tools.next("Page.loadEventFired");
  await tools.send("Page.navigate", { url }, session);
  await loaded;
  const styled = await tools.send("Runtime.evaluate", { expression: styledScript, returnByValue: true }, session);
  if ((styled.result as { readonly value?: unknown } | undefined)?.value !== true) {
    throw new Error(`${url} loaded without its styles; restart the server after a build`);
  }
  await tools.send("Runtime.evaluate", { expression: siteLinksScript(site.url), awaitPromise: true }, session);
  const { data } = await tools.send("Page.printToPDF", printOptions, session);
  return Buffer.from(String(data), "base64");
}

async function printToPdf(browser: string, url: string): Promise<Buffer> {
  const work = await mkdtemp(join(tmpdir(), "stone-pdf-"));
  const started = await launch(browser, join(work, "profile"));
  try {
    const tools = await connect(started.address);
    try {
      return await printPage(tools, url);
    } finally {
      tools.close();
    }
  } finally {
    started.process.kill();
    await rm(work, { recursive: true, force: true, maxRetries: 5, retryDelay: 500 });
  }
}

async function print(paper: Paper, browser: string, base: string): Promise<void> {
  const url = `${base}${paperPath(paper)}`;
  await checkServedContent(paper, url);
  const pdf = await printToPdf(browser, url);
  if (!isPdf(pdf)) {
    throw new Error(`the browser did not print a PDF of ${url}`);
  }
  const root = pdfRoot();
  await writeFile(pdfFile(root, paper.slug), pdf);
  const record = { content: paperDigest(paper, site.url), pdf: sha256(pdf) };
  await writeFile(join(root, manifestFile), manifestText(withRecord(pdfStore(root).manifest, paper.slug, record)));
  console.log(`${paper.slug}.pdf: ${pdf.length} bytes, sha256 ${record.pdf}`);
}

async function main(): Promise<number> {
  const { positionals, values } = parseArgs({
    allowPositionals: true,
    options: { browser: { type: "string" }, base: { type: "string" } },
  });
  const [slug, ...extra] = positionals;
  const paper = papers.find((candidate) => candidate.slug === slug);
  const browser = values.browser ?? process.env[browserVariable];
  if (paper === undefined || browser === undefined || extra.length > 0) {
    console.error(usage);
    return 2;
  }
  await print(paper, browser, values.base ?? defaultBase);
  return 0;
}

main().then(
  (code) => {
    process.exitCode = code;
  },
  (error: unknown) => {
    console.error(`print-paper: ${error instanceof Error ? error.message : String(error)}`);
    process.exitCode = 2;
  },
);
