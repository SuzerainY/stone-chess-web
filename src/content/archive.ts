import type { AccountablePerson, Agent, Paper, PaperKind, PaperStatus } from "@/archive/paper";
import { codeLicences, dataLicences, type EvidenceLicence } from "@/archive/provenance";
import { labelDepthByPosition } from "@/content/papers/label-depth-by-position";

import type { ExternalHref, Link } from "./site";

export type ArchiveContent = {
  readonly link: Link<"/archive">;
  readonly title: string;
  readonly description: string;
  readonly intro: string;
  readonly feed: Link<"/archive/feed.xml">;
  readonly author: string;
  readonly kindLabels: Readonly<Record<PaperKind, string>>;
  readonly statusLabels: Readonly<Record<PaperStatus, string>>;
  readonly statusNotices: Readonly<Record<PaperStatus, string | undefined>>;
  readonly markedTitle: (paper: Paper) => string;
  readonly markedDescription: (paper: Paper, description: string) => string;
  readonly labels: {
    readonly version: (version: number) => string;
    readonly published: (date: string) => string;
    readonly updated: (date: string) => string;
    readonly licence: (licence: string) => string;
    readonly abstract: string;
    readonly contributions: string;
    readonly accountable: (person: AccountablePerson) => string;
    readonly agent: (agent: Agent) => string;
    readonly credited: (names: readonly string[]) => string;
    readonly evidenceLicence: (licence: EvidenceLicence) => string;
    readonly appendix: (letter: string) => string;
    readonly derivation: (label: string, formula: string, value: string) => string;
    readonly references: string;
    readonly accessed: (date: string) => string;
    readonly versions: string;
    readonly history: (slug: string) => Link<ExternalHref>;
    readonly cite: string;
    readonly copy: string;
    readonly copied: string;
    readonly evidence: string;
    readonly numbers: string;
    readonly pending: string;
    readonly board: (name: string, sideToMove: string) => string;
    readonly rule: (date: string) => string;
    readonly reference: string;
  };
};

const statusLabels: Readonly<Record<PaperStatus, string>> = {
  draft: "Draft",
  "in-progress": "In progress",
  complete: "Complete",
};

const statusNotices: Readonly<Record<PaperStatus, string | undefined>> = {
  draft:
    "Draft: preliminary results. More experiments are planned before publication, " +
    "and the text and conclusions may change.",
  "in-progress": undefined,
  complete: undefined,
};

const repository = "https://github.com/SuzerainY/stone-chess-web";

export const archiveContent: ArchiveContent = {
  link: { label: "Archive", href: "/archive" },
  title: "Archive",
  description: "Papers and notes on how Stone Chess is built and tested, with the data behind every figure.",
  intro:
    "Papers and notes on how Stone is built and tested. Each page is updated as results arrive, whichever way they go, " +
    "and every figure links to its data, the code that made it and the hashes of its inputs.",
  feed: { label: "Atom feed", href: "/archive/feed.xml" },
  author: "Stone Chess",
  kindLabels: { note: "Research note", paper: "Paper" },
  statusLabels,
  statusNotices,
  markedTitle: (paper) =>
    statusNotices[paper.status] === undefined ? paper.title : `${statusLabels[paper.status]}: ${paper.title}`,
  markedDescription: (paper, description) => [statusNotices[paper.status], description].filter(Boolean).join(" "),
  labels: {
    version: (version) => `Version ${version}`,
    published: (date) => `First published ${date}`,
    updated: (date) => `updated ${date}`,
    licence: (licence) => `Text licensed ${licence}`,
    abstract: "Abstract",
    contributions: "Contributions",
    accountable: (person) => `${person.name}, ${person.role}.`,
    agent: (agent) => `${agent.name}, ${agent.role} — AI agent (${agent.model})`,
    credited: (names) => `${[names.slice(0, -1).join(", "), names.at(-1)].filter(Boolean).join(" and ")}:`,
    evidenceLicence: (licence) => `Data ${dataLicences[licence.data]} · Code ${codeLicences[licence.code]}`,
    appendix: (letter) => `Appendix ${letter}.`,
    derivation: (label, formula, value) => `${label}: ${formula} = ${value}`,
    references: "References",
    accessed: (date) => `accessed ${date}`,
    versions: "Version history",
    history: (slug) => ({
      label: "Every change to this page on GitHub",
      href: `${repository}/commits/main/src/content/papers/${slug}.ts`,
    }),
    cite: "Cite this",
    copy: "Copy BibTeX",
    copied: "Copied",
    evidence: "Data, code and hashes",
    numbers: "The numbers",
    pending: "Result pending",
    board: (name, sideToMove) => `Example of ${name}, ${sideToMove} to move`,
    rule: (date) => `Rule fixed ${date}, before the result`,
    reference: "Reference",
  },
};

export const papers: readonly Paper[] = [labelDepthByPosition];
