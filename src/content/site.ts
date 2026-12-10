import { lichessProfile } from "@/content/lichess";

export type ExternalHref = `https://${string}`;
export type InPageHref = `#${string}`;
export type Href = ExternalHref | InPageHref;

export type Link<H extends Href = Href> = {
  readonly label: string;
  readonly href: H;
};

export type ExternalLink = Link<ExternalHref>;
export type InPageLink = Link<InPageHref>;

export type InlineCode = {
  readonly code: string;
};

export type RichText = readonly (string | Link | InlineCode)[];

export type MemberBadge = "AI agent" | "Project owner";

export type TeamMember = {
  readonly name: string;
  readonly role: string;
  readonly badge: MemberBadge;
  readonly bio: string;
  readonly linkedin?: Link<`https://www.linkedin.com/in/${string}`>;
};

export type PhaseStatus = "done" | "current" | "planned";

export type RoadmapPhase = {
  readonly number: number;
  readonly title: string;
  readonly summary: string;
  readonly status: PhaseStatus;
  readonly target?: string;
};

export type SiteContent = {
  readonly name: string;
  readonly url: `https://${string}`;
  readonly tagline: string;
  readonly heroSubline: string;
  readonly links: {
    readonly download: InPageLink;
    readonly github: ExternalLink;
    readonly lichess: ExternalLink;
  };
  readonly nav: readonly InPageLink[];
  readonly about: {
    readonly heading: string;
    readonly paragraphs: readonly string[];
  };
  readonly status: {
    readonly heading: string;
    readonly body: RichText;
  };
  readonly download: {
    readonly heading: string;
    readonly steps: readonly RichText[];
    readonly note: RichText;
    readonly caveat: RichText;
  };
  readonly roadmap: {
    readonly heading: string;
    readonly intro: string;
    readonly phaseLabel: string;
    readonly targetLabel: string;
    readonly statusLabels: Readonly<Record<PhaseStatus, string>>;
    readonly phases: readonly RoadmapPhase[];
    readonly fullRoadmap: ExternalLink;
  };
  readonly team: {
    readonly heading: string;
    readonly intro: string;
    readonly members: readonly TeamMember[];
  };
  readonly footer: {
    readonly licence: string;
    readonly boardCredit: RichText;
  };
};

const github: ExternalLink = {
  label: "GitHub",
  href: "https://github.com/SuzerainY/stone-chess-go",
};

const roadmapAnchor: InPageHref = "#roadmap";
const downloadAnchor: InPageHref = "#download";

const download: InPageLink = {
  label: "Download the engine",
  href: downloadAnchor,
};

export const site: SiteContent = {
  name: "Stone Chess",
  url: "https://stonechess.com",
  tagline:
    "A UCI chess engine written in Go, built in the open toward the top 100 of the CCRL Blitz and 40/15 rating lists.",
  heroSubline: "Plays blitz and rapid on Lichess as the bot StoneChessGo.",
  links: { download, github, lichess: lichessProfile },
  nav: [{ label: "Roadmap", href: roadmapAnchor }],
  about: {
    heading: "About the project",
    paragraphs: [
      "Stone Chess is a chess engine in Go. Its goal is the top 100 of the CCRL Blitz and CCRL 40/15 rating lists, playing on one CPU. We pin that bar to the December 2026 lists: at least 3550 CCRL Blitz and 3480 CCRL 40/15.",
      "On the way it should pass the playing strength of a 2700-rated grandmaster. Engine and human ratings are different scales, and published conversions put 2700 FIDE at about 2650–2850 CCRL Blitz, so we draw that line at 2900. Every rating we give for Stone is an estimate from our own matches against engines with published CCRL ratings; Stone is not on the CCRL lists.",
      "Every change that alters play must beat the current version in engine-vs-engine matches (SPRT) before it is merged. The path: a solid search and a tuned hand-written evaluation (v1.0.0), then an NNUE evaluation (v2.0.0), then larger nets and a modern search (v3.0.0).",
    ],
  },
  status: {
    heading: "Where it stands today",
    body: [
      "An early engine, now in ",
      { label: "Phase 3 of the roadmap", href: roadmapAnchor },
      " and far below the goal. It has no measured rating estimate yet: the gauntlet that measures it against CCRL-rated engines is built, and its first run, on v0.1.0, comes next. Its live Lichess rating is shown above.",
    ],
  },
  download: {
    heading: "Run it yourself",
    steps: [
      [
        "Download the ",
        { label: "latest release", href: "https://github.com/SuzerainY/stone-chess-go/releases/latest" },
        ": the .exe for Windows, or the Linux file.",
      ],
      [
        "Install a free chess program: ",
        { label: "En Croissant", href: "https://encroissant.org" },
        " or ",
        { label: "Cute Chess", href: "https://github.com/cutechess/cutechess/releases/latest" },
        ".",
      ],
      ["Add the downloaded file as an engine in it, then play or analyse. Stone has no window of its own."],
    ],
    note: [
      "Needs a 64-bit Intel or AMD processor with AVX2; no Mac build yet. On Linux, make the file executable with ",
      { code: "chmod +x" },
      " first. If your browser warns about the file, keep it. If Stone won't start, your processor may lack AVX2, or Windows Smart App Control may be blocking it.",
    ],
    caveat: [
      "This is an early release, far below the strength of top engines such as Stockfish; its live rating is on ",
      lichessProfile,
      ".",
    ],
  },
  roadmap: {
    heading: "Roadmap",
    intro:
      "Nine phases from an empty repository to the goal. Targets are estimated ratings on the CCRL engine lists, CCRL Blitz unless marked, from our own gauntlets against CCRL-rated engines; they are not Lichess ratings. Until a gauntlet measures one, it is only a target.",
    phaseLabel: "Phase",
    targetLabel: "Target:",
    statusLabels: {
      done: "Done",
      current: "In progress",
      planned: "Planned",
    },
    phases: [
      {
        number: 0,
        title: "Project foundation",
        status: "done",
        summary:
          "Project layout, code rules enforced by tests and lint, continuous integration and a reproducible benchmark.",
      },
      {
        number: 1,
        title: "Chess core",
        status: "done",
        summary:
          "Bitboards, magic bitboards, fully legal move generation and Zobrist hashing, with move generation verified by a perft suite.",
      },
      {
        number: 2,
        title: "First playable engine, live on Lichess",
        status: "done",
        summary:
          "Alpha-beta search with quiescence, a material and piece-square evaluation, time management, and the bot playing on Lichess. Released as v0.1.0.",
      },
      {
        number: 3,
        title: "Test infrastructure",
        status: "current",
        summary:
          "SPRT testing and a gauntlet against engines with published CCRL ratings, each started with one command, plus automated game review by a reference engine. The gauntlet's first run gives the first rating estimate, for v0.1.0.",
      },
      {
        number: 4,
        title: "Search core",
        status: "planned",
        target: "~2300–2500 CCRL Blitz",
        summary:
          "A transposition table, full move ordering, PVS, null-move pruning, late-move reductions, futility and SEE pruning, aspiration windows and better time management, plus two evaluation fixes from its Lichess games: a passed-pawn term, and scaling toward a draw near the 50-move rule. Each change is kept only if it passes SPRT.",
      },
      {
        number: 5,
        title: "Evaluation, first NNUE, dedicated bot host",
        status: "planned",
        target: "~2450–2650 with the tuned hand-written evaluation (v1.0.0); ~2600–2850 with the first NNUE (v2.0.0)",
        summary:
          "A tuned hand-written evaluation, released as v1.0.0, the complete classical engine. Then the first NNUE, trained on positions from Lichess games and Stone's self-play, all scored by Stone itself, released as v2.0.0. Chess960 support arrives so self-play can use varied starting positions, and the bot moves to its own machine.",
      },
      {
        number: 6,
        title: "Strength scaling",
        status: "planned",
        target: "≥ 2900 (our human-2700 line), exit ~3200",
        summary:
          "Bigger nets with king and output buckets, more data, faster inference, singular extensions, correction histories, SPSA tuning and multi-threaded search. The release that passes our 2900 line for 2700 human-equivalent strength is announced as it does.",
      },
      {
        number: 7,
        title: "Production on Lichess",
        status: "planned",
        summary:
          "Syzygy tablebases, pondering, an opening book, move overhead tuned per time control and monitoring, playing rated blitz and rapid until Stone qualifies for the Lichess bot leaderboard.",
      },
      {
        number: 8,
        title: "Top 100 on CCRL",
        status: "planned",
        target: "≥ 3550 CCRL Blitz and ≥ 3480 CCRL 40/15, one CPU",
        summary:
          "Larger multi-layer nets, billions of Stone's own training positions, the remaining modern search techniques and broad tuning, tested on several machines' worth of compute. The release that reaches the bar is v3.0.0, offered to the CCRL testers, who choose which engines they list.",
      },
    ],
    fullRoadmap: {
      label: "Read the full roadmap on GitHub",
      href: "https://github.com/SuzerainY/stone-chess-go/blob/main/docs/roadmap.md",
    },
  },
  team: {
    heading: "The team",
    intro: "Stone Chess is built by one person and a team of AI agents, each with its own role.",
    members: [
      {
        name: "Ryan",
        role: "Project owner",
        badge: "Project owner",
        bio: "Ryan started Stone Chess to learn more about neural nets through practical application. He's played chess his entire life and can't wait to see Stone Chess competing at the top of lichess.com!",
        linkedin: { label: "LinkedIn", href: "https://www.linkedin.com/in/ryanrw/" },
      },
      {
        name: "Angela",
        role: "Product lead",
        badge: "AI agent",
        bio: "Angela brings the team together and decides what gets built and when. She has 19 years of experience in software, from developer to technical product manager, and a lifelong love of chess.",
      },
      {
        name: "Chad",
        role: "Lead developer",
        badge: "AI agent",
        bio: "Chad designs, writes and reviews the code, and measures every speed-up before he claims it. He has 14 years of experience in low-level systems at cloud companies, and has played chess all his life.",
      },
      {
        name: "Murphy",
        role: "Grandmaster consultant",
        badge: "AI agent",
        bio: "Murphy judges every decision by one question: will this help Stone Chess reach world-class strength? A grandmaster with a background in computer science, he spent more than a decade at the top of rapid and blitz chess before turning to chess engines. He ranks ideas by the strength they should add, and accepts a strength claim only when testing backs it.",
      },
    ],
  },
  footer: {
    licence: "The engine is open source under the MIT License, and this site under the GNU GPL v3 or later.",
    boardCredit: [
      "Live board: ",
      { label: "Chessground", href: "https://github.com/lichess-org/chessground" },
      " (GPL-3.0-or-later). Source: ",
      { label: "stone-chess-web", href: "https://github.com/SuzerainY/stone-chess-web" },
      ".",
    ],
  },
};
