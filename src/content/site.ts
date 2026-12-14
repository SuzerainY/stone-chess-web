import { lichessContent, lichessProfile } from "@/content/lichess";

export type ExternalHref = `https://${string}`;
export type InPageHref = `#${string}`;
export type Href = ExternalHref | InPageHref;

export type Link<H extends Href = Href> = {
  readonly label: string;
  readonly href: H;
  readonly ariaLabel?: string;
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
  readonly heroSubline: string;
  readonly links: {
    readonly download: InPageLink;
    readonly github: ExternalLink;
    readonly lichess: ExternalLink;
  };
  readonly nav: readonly InPageLink[];
  readonly about: {
    readonly heading: string;
    readonly paragraphs: readonly RichText[];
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
  heroSubline: "Plays blitz and rapid on Lichess as the bot StoneChessGo.",
  links: { download, github, lichess: lichessProfile },
  nav: [{ label: "Roadmap", href: roadmapAnchor }],
  about: {
    heading: "About the project",
    paragraphs: [
      [
        "Stone Chess is an open source chess engine written from scratch in Go. Our goal is the top 100 of the CCRL Blitz and 40/15 lists on one CPU, making it one of the strongest Go engines ever.",
      ],
      [
        "We are taking a fully self-made route. Stone's neural network will learn only from positions Stone has scored itself, and no change to its play is merged without passing engine-vs-engine tests (SPRT).",
      ],
      [
        "It plays live on Lichess as ",
        { label: lichessContent.username, href: lichessProfile.href },
        ". One person builds it with a small team of AI agents (",
        { label: "learn more", href: teamAnchor, ariaLabel: "Learn more about the team" },
        ").",
      ],
    ],
  },
  status: {
    heading: "Where it stands today",
    body: [
      "Stone Chess is still early in development, now in ",
      { label: "Phase 4 of the roadmap", href: roadmapAnchor },
      ". A 1,250-game gauntlet against five CCRL-rated engines puts its latest release, v0.2.0, at about 2150, estimated CCRL Blitz (about 400 Elo above v0.1.0). We are currently working on the rest of the search: SEE, PVS and late-move reductions next.",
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
      "Stone is still far below the strength of top engines such as Stockfish; its live rating is on ",
      lichessProfile,
      ".",
    ],
  },
  roadmap: {
    heading: "Roadmap",
    intro:
      "Nine phases from an empty repository to the goal. Targets are what each phase sets out to reach, not forecasts. All ratings here are CCRL Blitz unless marked, not Lichess ratings. Stone is not on the CCRL lists yet, so its results are our own estimates from gauntlets against CCRL-rated engines; each ± is a 95% interval covering the games and the anchors' rating errors, leaving out systematic error such as how our time control maps to CCRL's.",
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
        status: "current",
        features: [
          { label: "Transposition table", state: "done" },
          { label: "Passed-pawn evaluation", state: "done" },
          { label: "Killer and history move ordering", state: "done" },
          { label: "Null-move pruning", state: "done" },
          { label: "Static exchange evaluation (SEE)", state: "pending" },
          { label: "Principal variation search (PVS)", state: "pending" },
          { label: "Late-move reductions (LMR)", state: "pending" },
          { label: "Check extension", state: "pending" },
          { label: "Reverse futility, futility, late-move and SEE pruning", state: "pending" },
          { label: "Better time management and aspiration windows", state: "pending" },
        ],
        result:
          "v0.2.0: 2146\u00A0±\u00A023, estimated CCRL Blitz (1,250 games against five CCRL-rated engines)",
        target: "~2300–2500 CCRL Blitz, about 155–355 above v0.2.0",
      },
      {
        number: 5,
        title: "Evaluation, first NNUE, dedicated bot host",
        status: "planned",
        features: [
          "Texel-tuned hand-written evaluation",
          "Draw scaling for known draws and the 50-move rule",
          "Training data scored by Stone",
          "First NNUE",
          "Chess960 support, on Lichess too",
          "MultiPV for analysis",
          "Bot on its own machine",
        ],
        target: "~2450–2650 with the tuned hand-written evaluation (v1.0.0); ~2600–2850 with the first NNUE (v2.0.0)",
      },
      {
        number: 6,
        title: "Strength scaling",
        status: "planned",
        features: [
          "Bigger nets with king and output buckets",
          "More training data",
          "Faster net inference (AVX2)",
          "Singular extensions",
          "Correction histories",
          "SPSA tuning",
          "Multi-threaded search (Lazy SMP)",
        ],
        target: "~3200 CCRL Blitz, passing 3000 on the way",
      },
      {
        number: 7,
        title: "Production on Lichess",
        status: "planned",
        features: [
          "Syzygy tablebases for the bot",
          "Opening book",
          "Pondering",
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
          "Billions of Stone's own training positions",
          "Continuation and capture histories",
          "Multiple extensions, multicut and history pruning",
          "Node-based time management",
          "Broad SPSA tuning",
          "Syzygy probing inside the engine",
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
