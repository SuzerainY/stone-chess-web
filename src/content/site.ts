import type { ShownPerf } from "@/lichess/profile";
import type { ResultCopy, ResultWording } from "@/lichess/result";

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
  readonly lichess: {
    readonly username: string;
  };
  readonly stats: {
    readonly perfLabels: Readonly<Record<ShownPerf, string>>;
    readonly provisional: string;
    readonly ratedGames: (count: number) => string;
    readonly noRatingLabel: string;
    readonly noRatingValue: string;
    readonly gamesLabel: string;
    readonly caption: string;
    readonly unavailable: RichText;
  };
  readonly live: {
    readonly results: ResultCopy;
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
  };
};

const github: ExternalLink = {
  label: "GitHub",
  href: "https://github.com/SuzerainY/stone-chess-go",
};

const lichess: ExternalLink = {
  label: "Lichess",
  href: "https://lichess.org/@/StoneChessGo",
};

const gameOver = "Game over";

function same(sentence: string): ResultWording {
  return { won: sentence, lost: sentence, drawn: sentence };
}

function decisive(won: string, lost: string): ResultWording {
  return { won, lost, drawn: gameOver };
}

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
    "A UCI chess engine written in Go, built in the open toward the playing strength of a 2700-rated grandmaster.",
  heroSubline: "Plays blitz and rapid on Lichess as the bot StoneChessGo.",
  links: { download, github, lichess },
  nav: [{ label: "Roadmap", href: roadmapAnchor }],
  about: {
    heading: "About the project",
    paragraphs: [
      "Stone Chess is a chess engine in Go. Its goal is the playing strength of a 2700 FIDE-rated grandmaster.",
      "Engine and human ratings are different scales, so we set the bar higher than the estimated conversion: an estimated 2900 on the CCRL Blitz scale, from our own matches against engines with published CCRL ratings.",
      "Every change that alters play must beat the current version in engine-vs-engine matches (SPRT) before it is merged. The path: a solid search and a hand-written evaluation first, then an NNUE evaluation.",
    ],
  },
  lichess: {
    username: "StoneChessGo",
  },
  stats: {
    perfLabels: { blitz: "Lichess blitz", rapid: "Lichess rapid" },
    provisional: "Provisional",
    ratedGames: (count) => (count === 1 ? "1 rated game" : `${count} rated games`),
    noRatingLabel: "Lichess rating",
    noRatingValue: "no rated games yet",
    gamesLabel: "Games on Lichess",
    caption:
      "Live from Lichess. A bot's Lichess rating comes mostly from games against other bots, so it does not compare directly with human ratings or with the estimated CCRL targets below.",
    unavailable: ["Lichess stats are unavailable right now. They are on the ", lichess, " profile."],
  },
  live: {
    results: {
      scores: { white: "1–0", black: "0–1", none: "½–½" },
      sentences: {
        mate: decisive("StoneChessGo won by checkmate", "StoneChessGo lost by checkmate"),
        resign: decisive("StoneChessGo won by resignation", "StoneChessGo lost by resignation"),
        outoftime: {
          won: "StoneChessGo won on time",
          lost: "StoneChessGo lost on time",
          drawn: "Draw: time ran out, but the other side could not checkmate",
        },
        timeout: decisive("StoneChessGo won: its opponent left the game", "StoneChessGo lost: it left the game"),
        stalemate: same("Draw by stalemate"),
        draw: same("Draw"),
        insufficientMaterialClaim: same("Draw by insufficient material"),
        cheat: same("Game ended by Lichess"),
        unknownFinish: same(gameOver),
        variantEnd: same(gameOver),
      },
    },
  },
  status: {
    heading: "Where it stands today",
    body: [
      "An early engine, now in ",
      { label: "Phase 3 of the roadmap", href: roadmapAnchor },
      " and far below the goal. It has no measured rating estimate yet; the first comes from the reference-engine gauntlet that Phase 3 builds. Its live Lichess rating is shown above.",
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
      lichess,
      ".",
    ],
  },
  roadmap: {
    heading: "Roadmap",
    intro:
      "Eight phases from an empty repository to the goal. Targets are estimated CCRL Blitz ratings (an engine rating list, not a Lichess rating), measured by our own gauntlets against rated engines. Until a gauntlet runs, they are only targets.",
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
          "SPRT testing, automated game review by a reference engine, and a gauntlet against engines with published CCRL ratings that gives the first rating estimate.",
      },
      {
        number: 4,
        title: "Search core",
        status: "planned",
        target: "~2300–2500 CCRL",
        summary:
          "A transposition table, full move ordering, PVS, null-move pruning, late-move reductions, futility and SEE pruning, aspiration windows and better time management. Each feature is kept only if it passes an SPRT test.",
      },
      {
        number: 5,
        title: "Evaluation and first NNUE",
        status: "planned",
        target: "~2600–2850 CCRL",
        summary:
          "A tuned hand-written evaluation, then the first NNUE, trained on positions from the Lichess open database using Lichess's published evaluations, and a dedicated machine for the bot.",
      },
      {
        number: 6,
        title: "Strength scaling",
        status: "planned",
        target: "≥ 2900 CCRL, stretch 3000+",
        summary:
          "Bigger nets and more data, singular extensions, SPSA tuning and multi-threaded search. The release that reaches our line for 2700 human-equivalent strength is v1.0.0.",
      },
      {
        number: 7,
        title: "Production on Lichess",
        status: "planned",
        summary:
          "Syzygy tablebases, pondering, an opening book and monitoring, playing rated blitz and rapid until Stone qualifies for the Lichess bot leaderboard.",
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
  },
};
