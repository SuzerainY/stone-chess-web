import type { Color } from "chessops/types";
import type { KeyMark } from "@/archive/board";
import {
  firstDrafted,
  lastUpdated,
  type AccountablePerson,
  type Agent,
  type Edition,
  type EditionSeries,
  type ModelRun,
  type Paper,
  type PaperKind,
  type PaperStatus,
} from "@/archive/paper";
import { codeLicences, dataLicences, type EvidenceLicence } from "@/archive/provenance";
import type { Side } from "@/archive/thresholds";
import type { LimitStatus } from "@/archive/type-counts";

export type PairSentence = { readonly rarer: string; readonly other: string; readonly overlap: string; readonly lift: string };
import type { BoardRole, DrawnGame } from "@/archive/type-entry";
import { labelDepthByPosition } from "@/content/papers/label-depth-by-position";
import { positionTypesPaper2 } from "@/content/papers/position-types-2.0.0";

import type { ExternalHref, Link } from "./site";

export type ArchiveContent = {
  readonly link: Link<"/archive">;
  readonly backLink: Link<"/archive">;
  readonly contentsLabel: string;
  readonly title: string;
  readonly description: string;
  readonly intro: string;
  readonly feed: Link<"/archive/feed.xml">;
  readonly author: string;
  readonly kindLabels: Readonly<Record<PaperKind, string>>;
  readonly statusLabels: Readonly<Record<PaperStatus, string>>;
  readonly statusNotices: Readonly<Record<PaperStatus, string | undefined>>;
  readonly markedTitle: (paper: Paper) => string;
  readonly editionLine: (edition: Edition | undefined) => string | undefined;
  readonly markedDescription: (paper: Paper, description: string) => string;
  readonly dateline: (paper: Paper) => string;
  readonly labels: {
    readonly version: (version: number) => string;
    readonly licence: (licence: string) => string;
    readonly abstract: string;
    readonly contributions: string;
    readonly accountable: (person: AccountablePerson) => string;
    readonly agent: (agent: Agent) => string;
    readonly credited: (names: readonly string[]) => string;
    readonly runsLabel: string;
    readonly run: (run: ModelRun) => string;
    readonly evidenceLicence: (licence: EvidenceLicence) => string;
    readonly appendix: (letter: string) => string;
    readonly derivation: (label: string, formula: string, value: string) => string;
    readonly references: string;
    readonly accessed: (date: string) => string;
    readonly versions: string;
    readonly history: (slug: string) => Link<ExternalHref>;
    readonly cite: string;
    readonly share: string;
    readonly copyLink: string;
    readonly downloadPdf: string;
    readonly linkCopied: (credit: string, license: string | undefined) => string;
    readonly linkNotCopied: (url: string) => string;
    readonly onlineAt: (url: string) => string;
    readonly copy: string;
    readonly copied: string;
    readonly evidence: string;
    readonly numbers: string;
    readonly pending: string;
    readonly board: (name: string, sideToMove: string) => string;
    readonly toMove: (side: string) => string;
    readonly marks: Readonly<Record<KeyMark, string>>;
    readonly rule: (date: string) => string;
    readonly reference: string;
  };
  readonly types: {
    readonly rule: string;
    readonly doesNotCapture: string;
    readonly boardRole: (role: BoardRole, detail: string | undefined) => string;
    readonly fails: (clause: string) => string;
    readonly typeBoard: (type: string, role: string, sideToMove: string) => string;
    readonly context: string;
    readonly alsoHas: string;
    readonly none: string;
    readonly proof: string;
    readonly sideNames: Readonly<Record<Color, string>>;
    readonly drawn: (game: DrawnGame) => string;
    readonly arrowRole: string;
    readonly roleName: (type: string, role: string) => string;
    readonly contextColumns: readonly [string, string, string];
    readonly bitColumns: readonly [string, string, string, string];
    readonly contextMark: string;
    readonly countedIn: string;
  };
  readonly thresholds: {
    readonly sides: Readonly<Record<Side | "published", string>>;
    readonly fixed: Readonly<Record<LimitStatus, string>>;
    readonly noFit: string;
    readonly stillFits: (sides: readonly Side[]) => string | undefined;
    readonly noLongerFits: (side: Side) => string;
    readonly reason: (side: Side | "both", fits: boolean) => string;
    readonly edge: (types: readonly string[]) => string;
    readonly quiet: (quiet: number, shown: number) => string;
    readonly notMoved: (count: number) => string | undefined;
    readonly pairs: (considered: number, reaching: readonly PairSentence[]) => string;
    readonly more: (count: number) => string | undefined;
  };
};

const count = (n: number, one: string, many: string) => (n === 1 ? one : many.replace("#", String(n)));

const editionNames: Readonly<Record<EditionSeries, string>> = { "position-types": "Position types" };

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

const sharedRoleNames: Readonly<Record<string, string>> = {
  attacks: "attacked square",
  "no pawn on": "files checked for pawns",
  "no own pawn on": "files checked for own pawns",
};

const typeRoleNames: Readonly<Record<string, Readonly<Record<string, string>>>> = {
  "backward-pawn": {
    "pawn beside it": "own pawn beside it",
    attacker: "enemy pawn attacking the square in front",
  },
};

const repository = "https://github.com/SuzerainY/stone-chess-web";

export const archiveContent: ArchiveContent = {
  link: { label: "Archive", href: "/archive" },
  backLink: { label: "Return to Archive", href: "/archive" },
  contentsLabel: "On this page",
  title: "Archive",
  description: "Papers and notes on how Stone Chess is built and tested, with the data behind every figure.",
  intro:
    "Drafted and Published White Papers by the Stone team. These include experiments and results on search and evaluation, " +
    "NNUE training, position types, and more.",
  feed: { label: "Follow new papers (RSS)", href: "/archive/feed.xml" },
  author: "Stone Chess",
  kindLabels: { note: "White paper", paper: "Paper" },
  statusLabels,
  statusNotices,
  markedTitle: (paper) =>
    statusNotices[paper.status] === undefined ? paper.title : `${statusLabels[paper.status]}: ${paper.title}`,
  editionLine: (edition) => (edition === undefined ? undefined : `${editionNames[edition.series]} ${edition.version}`),
  markedDescription: (paper, description) => [statusNotices[paper.status], description].filter(Boolean).join(" "),
  dateline: (paper) => {
    const first =
      paper.status === "draft" ? `First drafted ${firstDrafted(paper)}` : `First published ${paper.published}`;
    return `${first}, updated ${lastUpdated(paper)}`;
  },
  labels: {
    version: (version) => `Version ${version}`,
    licence: (licence) => `Text licensed ${licence}`,
    abstract: "Abstract",
    contributions: "Contributions",
    accountable: (person) => `${person.name}, ${person.role}.`,
    agent: (agent) => `${agent.name}, ${agent.role} (AI agent, ${agent.model})`,
    runsLabel: "Single tasks given to a model, not to an agent:",
    run: (run) => `${run.work}: ${run.model}`,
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
    share: "Share",
    copyLink: "Copy link",
    downloadPdf: "Download PDF",
    linkCopied: (credit, license) =>
      [
        `Link copied. If you quote or reuse this paper, please credit ${credit}.`,
        license === undefined ? undefined : `Its text is licensed ${license}.`,
      ]
        .filter(Boolean)
        .join(" "),
    linkNotCopied: (url) => `The link couldn't be copied. Here it is to copy by hand: ${url}`,
    onlineAt: (url) => `Online at ${url}`,
    copy: "Copy BibTeX",
    copied: "Copied",
    evidence: "Data, code and hashes",
    numbers: "The numbers",
    pending: "Result pending",
    board: (name, sideToMove) => `Example of ${name}, ${sideToMove} to move`,
    toMove: (side) => `${side} to move`,
    marks: { outline: "Outlined", corner: "Corner triangle", hatch: "Hatched", dot: "Dot", arrow: "Arrow" },
    rule: (date) => `Rule fixed ${date}, before the result`,
    reference: "Reference",
  },
  types: {
    rule: "Rule",
    doesNotCapture: "What it does not capture",
    boardRole: (role, detail) => {
      switch (role) {
        case "member":
          return "Example";
        case "second":
          return `Second example: ${detail ?? ""}`;
        case "near-miss":
          return "Near miss";
      }
    },
    fails: (clause) => `Fails "${clause}"`,
    typeBoard: (type, role, sideToMove) => `${role} of ${type}, ${sideToMove} to move`,
    context: "Context types",
    alsoHas: "Also has",
    none: "none",
    proof: "Why it counts",
    sideNames: { white: "White", black: "Black" },
    drawn: (game) => `Drawn from Stone's self-play: game ${game.id}, ply ${game.ply}`,
    arrowRole: "a check counted by the rule",
    roleName: (type, role) => typeRoleNames[type]?.[role] ?? sharedRoleNames[role] ?? role,
    contextColumns: ["Type", "Meaning", "Rule"],
    bitColumns: ["Bit", "Type", "Family", "Context type"],
    contextMark: "yes",
    countedIn: "Its limits, moved one step either way",
  },
  thresholds: {
    sides: { tighter: "Tighter", published: "Published", looser: "Looser" },
    fixed: { struck: "struck", "not moved": "not moved" },
    noFit: "†",
    stillFits: (sides) => {
      if (sides.length === 2) return "Both steps still fit the sentence.";
      const [side] = sides;
      return side === undefined ? undefined : `The ${side} step still fits.`;
    },
    noLongerFits: (side) => `† The ${side} step no longer fits the sentence.`,
    reason: (side, fits) => `${fits ? "" : "† "}${{ tighter: "Tighter", looser: "Looser", both: "Both steps" }[side]}:`,
    edge: (types) => `The edge between ${types.join(" and ")}`,
    quiet: (quiet, shown) => {
      if (quiet === 0) return "No other limit was counted in this theme.";
      const other = shown === 0 ? "" : " other";
      return count(
        quiet,
        `The${other} limit counted in this theme moved its type's count by less than a factor of 1.5, either way.`,
        `The${other} # limits counted in this theme each moved their type's count by less than a factor of 1.5, either way.`,
      );
    },
    notMoved: (n) =>
      n === 0
        ? undefined
        : count(
            n,
            "One limit is not moved.",
            "# limits are not moved.",
          ),
    pairs: (considered, reaching) => {
      const of = `Of the ${considered} pairs`;
      const [first] = reaching;
      if (first === undefined) return `${of}, none reaches 50%.`;
      if (reaching.length === 1) {
        return `${of}, one reaches 50%: ${first.overlap} of the positions with ${first.rarer}, the rarer type, also have ${first.other}, ${first.lift} times as many as chance would give.`;
      }
      const each = reaching.map((pair) => `${pair.overlap} of ${pair.rarer} with ${pair.other} (lift ${pair.lift})`);
      return `${of}, ${reaching.length} reach 50%: ${each.join("; ")}.`;
    },
    more: (n) => (n === 0 ? undefined : count(n, "One more pair qualifies.", "# more pairs qualify.")),
  },
};

export const papers: readonly Paper[] = [labelDepthByPosition, positionTypesPaper2];
