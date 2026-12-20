import { lichessProfile } from "@/content/lichess";

export type ExternalHref = `https://${string}`;
export type InPageHref = `#${string}`;
export type RouteHref = "/" | "/play";
export type HomeAnchorHref = `/${InPageHref}`;
export type Href = ExternalHref | InPageHref | RouteHref | HomeAnchorHref;

export type Link<H extends Href = Href> = {
  readonly label: string;
  readonly href: H;
  readonly ariaLabel?: string;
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
  readonly url: `https://${string}`;
  readonly tagline: string;
  readonly links: {
    readonly download: InPageLink;
    readonly github: ExternalLink;
    readonly lichess: ExternalLink;
  };
  readonly nav: readonly SameTabLink[];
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
    readonly caveat: RichText;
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
  url: "https://stonechess.com",
  tagline:
    "An open source chess engine written from scratch in Go, aiming for the top 100 of the CCRL Blitz and 40/15 lists.",
  links: { download, github, lichess: lichessProfile },
  nav: [
    { label: "Play", href: "/play" },
    { label: "Roadmap", href: roadmapAnchor },
  ],
  about: {
    heading: "About the project",
    body: [
      "We are taking a fully self-made route: Stone's neural network will learn only from Stone's own games and our own tools, never from other people's games or other engines' evaluations, and no change to its play is merged without passing engine-vs-engine tests (SPRT). It is built by one person with a small team of AI agents (",
      { label: "learn more", href: teamAnchor, ariaLabel: "Learn more about the team" },
      ").",
    ],
  },
  status: {
    heading: "Where it stands today",
    body: [
      "Stone is in ",
      { label: "Phase 5 of the roadmap", href: roadmapAnchor },
      ". A gauntlet against CCRL-rated engines puts its latest release, v0.4.0, at about 2690\u00A0±\u00A032, estimated CCRL Blitz (about 190 Elo above v0.3.0), mostly from an evaluation now fitted to its own self-play games.",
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
    caveat: ["Stone is still far below the strength of top engines such as Stockfish."],
  },
  roadmap: {
    heading: "Roadmap",
    intro:
      "Targets are what each phase sets out to reach, not forecasts. Ratings are CCRL Blitz unless marked, not Lichess ratings. Stone is not on the CCRL lists yet: its results are our own estimates from gauntlets against CCRL-rated engines, and each ± is a 95% interval covering the games and the anchors' rating errors, not systematic error such as how our time control maps to CCRL's.",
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
        result:
          "v0.1.0: 1732\u00A0±\u00A023, estimated CCRL Blitz (first gauntlet: 1,000 games against four CCRL-rated engines)",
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
        result:
          "v0.3.0: 2491\u00A0±\u00A017, estimated CCRL Blitz (2,000 games against five CCRL-rated engines; about ±\u00A031 allowing for how far the anchors disagree with each other)",
        target: "~2300–2500 CCRL Blitz",
      },
      {
        number: 5,
        title: "Evaluation, first NNUE, dedicated bot host",
        status: "current",
        features: [
          { label: "Bot on its own machine", state: "pending" },
          { label: "Staged move picker", state: "done" },
          { label: "Losing captures searched after the quiet moves", state: "done" },
          { label: "Evaluation weights fitted to Stone's own self-play games (Texel tuning)", state: "done" },
          { label: "Mobility, king safety and pawn-structure terms, fitted the same way", state: "pending" },
          { label: "Draw scaling near the 50-move rule", state: "pending" },
          { label: "Our own opening book, published under CC0", state: "pending" },
          { label: "Training data scored by Stone", state: "pending" },
          { label: "First NNUE", state: "pending" },
          { label: "Chess960 support, on Lichess too", state: "pending" },
          { label: "MultiPV for analysis", state: "pending" },
        ],
        result:
          "v0.4.0: 2690\u00A0±\u00A020, estimated CCRL Blitz (1,250 games against five CCRL-rated engines; about ±\u00A032 allowing for how far the anchors disagree with each other)",
        target: "~2750–2850 with the finished hand-written evaluation (v1.0.0); ~2850–3000 with the first NNUE (v2.0.0)",
      },
      {
        number: 6,
        title: "Strength scaling",
        status: "planned",
        features: [
          "Bigger nets with king and output buckets",
          "More and better training data",
          "Faster net inference (AVX2)",
          "Singular extensions with multicut",
          "Continuation, capture and correction histories",
          "SPSA tuning",
        ],
        target: "~3200 CCRL Blitz, passing 3000 on the way",
      },
      {
        number: 7,
        title: "Production on Lichess",
        status: "planned",
        features: [
          "Syzygy tablebases, probed by Stone itself",
          "Our own opening book as the bot's book",
          "Pondering",
          "Multi-threaded search (Lazy SMP) for rapid on Lichess",
          "Move overhead tuned per time control",
          "Monitoring",
          "A place on the Lichess bot leaderboard",
        ],
      },
      {
        number: 8,
        title: "Top 100 on CCRL",
        status: "planned",
        features: [
          "Larger multi-layer nets",
          "Assembly kernels and speed work",
          "Billions of Stone's own training positions",
          "Multiple extensions and history pruning",
          "Node-based time management",
          "Broad SPSA tuning",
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
