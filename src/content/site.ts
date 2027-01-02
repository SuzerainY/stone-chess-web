import { lichessProfile } from "@/content/lichess";

export type ExternalHref = `https://${string}`;
export type InPageHref = `#${string}`;
export type PaperHref = `/archive/${string}`;
export type ArchiveHref = "/archive" | PaperHref;
export type RouteHref = "/" | "/play" | "/analyze" | ArchiveHref;
export type HomeAnchorHref = `/${InPageHref}`;
export type Href = ExternalHref | InPageHref | RouteHref | HomeAnchorHref;

export type Link<H extends Href = Href> = {
  readonly label: string;
  readonly href: H;
};

export type ExternalLink = Link<ExternalHref>;
export type InPageLink = Link<InPageHref>;
export type SameTabLink = Link<InPageHref | RouteHref | HomeAnchorHref>;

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

export type FeatureState = "done" | "pending";

export type TrackedFeature = {
  readonly label: string;
  readonly state: FeatureState;
};

type NonEmpty<T> = readonly [T, ...T[]];

type PhaseOf<S extends PhaseStatus, F, R extends string> = {
  readonly number: number;
  readonly title: string;
  readonly status: S;
  readonly features: NonEmpty<F>;
  readonly result?: R;
  readonly target?: string;
};

export type DonePhase = PhaseOf<"done", string, string>;
export type CurrentPhase = PhaseOf<"current", TrackedFeature, string>;
export type PlannedPhase = PhaseOf<"planned", string, never>;
export type RoadmapPhase = DonePhase | CurrentPhase | PlannedPhase;

export type SiteContent = {
  readonly name: string;
  readonly homeLabel: string;
  readonly navLabel: string;
  readonly url: `https://${string}`;
  readonly tagline: string;
  readonly links: {
    readonly download: InPageLink;
    readonly github: ExternalLink;
    readonly lichess: ExternalLink;
  };
  readonly nav: readonly Link<RouteHref | HomeAnchorHref>[];
  readonly about: {
    readonly heading: string;
    readonly body: RichText;
  };
  readonly status: {
    readonly heading: string;
    readonly body: RichText;
  };
  readonly download: {
    readonly heading: string;
    readonly steps: readonly RichText[];
    readonly note: RichText;
  };
  readonly roadmap: {
    readonly heading: string;
    readonly intro: string;
    readonly phaseLabel: string;
    readonly targetLabel: string;
    readonly statusLabels: Readonly<Record<PhaseStatus, string>>;
    readonly featureLabels: Readonly<Record<FeatureState, string>>;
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
const teamAnchor: InPageHref = "#team";

const download: InPageLink = {
  label: "Download the engine",
  href: downloadAnchor,
};

export const site: SiteContent = {
  name: "Stone Chess",
  homeLabel: "Stone Chess home",
  navLabel: "Site",
  url: "https://stonechess.com",
  tagline:
    "An open source chess engine written from scratch in Go, aiming for the top 100 of the CCRL Blitz and 40/15 lists.",
  links: { download, github, lichess: lichessProfile },
  nav: [
    { label: "Play", href: "/play" },
    { label: "Roadmap", href: `/${roadmapAnchor}` },
  ],
  about: {
    heading: "About the project",
    body: [
      "Stone is a UCI chess engine written from scratch in Go. " +
        "It uses alpha-beta search and judges positions with its own neural network (NNUE), " +
        "trained only on games that Stone played against itself. " +
        "It is built by one person with ",
      { label: "a small team of AI agents", href: teamAnchor },
      ". Read our ",
      { label: "published white papers", href: "/archive" },
      " on computer chess findings from the development of Stone.",
    ],
  },
  status: {
    heading: "Where it stands today",
    body: [
      "Stone is in ",
      { label: "Phase 5 of the roadmap", href: roadmapAnchor },
      ". Its latest release, v2.0.0, plays at about 3233 on the CCRL Blitz scale by our own estimate. It is the first with a neural network.",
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
      "Needs a 64-bit Intel or AMD processor with AVX2, which most from the last ten years have; no Mac build yet. On Linux, make the file executable with ",
      { code: "chmod +x" },
      " first. If your browser warns about the file, keep it. If Stone won't start, your processor may lack AVX2, or Windows Smart App Control may be blocking it.",
    ],
  },
  roadmap: {
    heading: "Roadmap",
    intro:
      "Targets are goals, not forecasts. Ratings are our own estimates on the CCRL Blitz scale, from matches against engines CCRL has rated; Stone isn't on the CCRL lists yet, and these aren't Lichess ratings. Each ± is a 95% statistical margin.",
    phaseLabel: "Phase",
    targetLabel: "Target:",
    statusLabels: {
      done: "Done",
      current: "In progress",
      planned: "Planned",
    },
    featureLabels: {
      done: "Done:",
      pending: "To do:",
    },
    phases: [
      {
        number: 0,
        title: "Project foundation",
        status: "done",
        features: [
          "Code rules enforced by tests and lint",
          "Continuous integration",
          "A reproducible benchmark",
          "Release builds for Linux and Windows",
        ],
      },
      {
        number: 1,
        title: "Chess core",
        status: "done",
        features: [
          "Bitboards and magic bitboards",
          "Fully legal move generation",
          "Zobrist hashing",
          "FEN parsing and output",
          "Move generation verified by perft",
        ],
      },
      {
        number: 2,
        title: "First playable engine, live on Lichess",
        status: "done",
        features: [
          "UCI protocol",
          "Alpha-beta search with iterative deepening",
          "Quiescence search",
          "MVV-LVA capture ordering",
          "Material and piece-square evaluation",
          "Draw detection: repetition, 50-move rule, insufficient material",
          "Basic time management",
          "First release, v0.1.0",
        ],
      },
      {
        number: 3,
        title: "Test infrastructure",
        status: "done",
        features: [
          "SPRT engine-vs-engine testing",
          "Gauntlet against CCRL-rated engines",
          "Automated game review by a reference engine",
          "Regression position suite",
        ],
        result: "v0.1.0: 1732\u00A0±\u00A023, estimated CCRL Blitz, from 1,000 games against four CCRL-rated engines",
      },
      {
        number: 4,
        title: "Search core",
        status: "done",
        features: [
          "Transposition table",
          "Passed-pawn evaluation",
          "Killer and history move ordering",
          "Null-move pruning",
          "Static exchange evaluation (SEE)",
          "Principal variation search (PVS)",
          "Late-move reductions (LMR)",
          "Reverse futility, late-move and SEE pruning",
          "Aspiration windows",
          "More thinking time in games with an increment",
        ],
        result: "v0.3.0: 2491\u00A0±\u00A031, estimated CCRL Blitz, from 2,000 games against five CCRL-rated engines",
        target: "~2300–2500 CCRL Blitz",
      },
      {
        number: 5,
        title: "Better judgement, first neural network, the bot's own machine",
        status: "current",
        features: [
          { label: "Bot on its own machine", state: "pending" },
          { label: "Moves tried in stages, the most promising first", state: "done" },
          { label: "Captures that lose material tried last", state: "done" },
          { label: "Its judgement of positions tuned on its own games (Texel tuning)", state: "done" },
          { label: "Piece activity, king safety and pawn structure, tuned the same way", state: "done" },
          { label: "Scores that fade towards a draw as the 50-move rule nears", state: "pending" },
          { label: "Our own opening book, free for anyone to use (CC0)", state: "pending" },
          { label: "Training positions from Stone's own games, scored by Stone", state: "done" },
          { label: "First neural network (NNUE)", state: "done" },
          { label: "Chess960 support, on Lichess too", state: "pending" },
          { label: "Several best lines at once, for analysis (MultiPV)", state: "pending" },
        ],
        result:
          "v2.0.0: 3233\u00A0±\u00A012, estimated CCRL Blitz, from 2,800 games against seven CCRL-rated engines " +
          "(about ±\u00A017 allowing for how much those engines disagree); v1.0.0: 2885\u00A0±\u00A015",
        target: "~2750–2850 with the finished hand-written evaluation (v1.0.0); ~3000–3150 with the first neural network (v2.0.0)",
      },
      {
        number: 6,
        title: "Scaling up",
        status: "planned",
        features: [
          "Bigger neural networks",
          "More and better training data",
          "A faster neural network on modern processors",
          "Looking deeper at moves that stand out (singular extensions)",
          "Better move ordering from what earlier searches learned (histories)",
          "Automatic tuning of search settings (SPSA)",
        ],
        target: "~3400 CCRL Blitz",
      },
      {
        number: 7,
        title: "A full-time Lichess bot",
        status: "planned",
        features: [
          "Perfect play once few pieces are left, from tablebases (Syzygy) read by Stone itself",
          "Our own opening book as the bot's book",
          "Thinking on the opponent's time (pondering)",
          "Several processor cores for rapid games on Lichess",
          "Allowing for network lag at each time control",
          "Monitoring the bot",
          "A place on the Lichess bot leaderboard",
        ],
      },
      {
        number: 8,
        title: "Top 100 on the CCRL lists",
        status: "planned",
        features: [
          "Larger, deeper neural networks",
          "Speed work, including hand-written assembly",
          "Billions of Stone's own training positions",
          "Further search refinements (multiple extensions, history pruning)",
          "Smarter use of the clock",
          "Automatic tuning of many more settings",
          "v3.0.0, offered to the CCRL testers",
        ],
        target: "≥ 3550 CCRL Blitz and ≥ 3480 CCRL 40/15, one CPU",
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
