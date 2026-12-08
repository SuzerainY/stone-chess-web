export type ExternalHref = `https://${string}`;
export type InPageHref = `#${string}`;
export type Href = ExternalHref | InPageHref;

export type Link<H extends Href = Href> = {
  readonly label: string;
  readonly href: H;
};

export type ExternalLink = Link<ExternalHref>;
export type InPageLink = Link<InPageHref>;

export type RichText = readonly (string | Link)[];

export type MemberBadge = "AI agent" | "Project owner";

export type TeamMember = {
  readonly name: string;
  readonly role: string;
  readonly badge: MemberBadge;
  readonly bio: string;
};

export type SiteContent = {
  readonly name: string;
  readonly tagline: string;
  readonly heroSubline: string;
  readonly links: {
    readonly github: ExternalLink;
    readonly lichess: ExternalLink;
  };
  readonly about: {
    readonly heading: string;
    readonly paragraphs: readonly string[];
  };
  readonly status: {
    readonly heading: string;
    readonly body: RichText;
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

export const site: SiteContent = {
  name: "Stone Chess",
  tagline:
    "A UCI chess engine written in Go, built in the open toward the playing strength of a 2700-rated grandmaster.",
  heroSubline: "Plays blitz and rapid on Lichess as the bot StoneChessGo.",
  links: { github, lichess },
  about: {
    heading: "About the project",
    paragraphs: [
      "Stone Chess is a chess engine in Go. Its goal is the playing strength of a 2700 FIDE-rated grandmaster.",
      "Engine and human ratings are different scales, so we set the bar higher than the estimated conversion: an estimated 2900 on the CCRL Blitz scale, from our own matches against engines with published CCRL ratings. We don't use the Lichess bot rating as the measure, because bot ratings bunch together at the top and understate engine strength against humans.",
      "Every change that alters play must beat the current version in engine-vs-engine matches (SPRT) before it is merged. The path: a solid search and a hand-written evaluation first, then an NNUE evaluation.",
    ],
  },
  status: {
    heading: "Where it stands today",
    body: [
      "An early engine at Phase 2 of the roadmap, far below the goal. It has no measured rating estimate yet; the first comes from the reference-engine gauntlet in Phase 3. Its live Lichess rating is on the ",
      { label: "StoneChessGo profile", href: lichess.href },
      ".",
    ],
  },
  team: {
    heading: "The team",
    intro: "Stone Chess is built by one person and a team of AI agents, each with its own role.",
    members: [
      {
        name: "Ryan",
        role: "Project owner",
        badge: "Project owner",
        bio: "Started Stone Chess and owns it. Sets the goals, reviews and merges every change, and has the final say.",
      },
      {
        name: "Angela",
        role: "Product lead",
        badge: "AI agent",
        bio: "Frames each problem, brings the team together and decides what gets built and when. Her fictional persona has 19 years in software, from developer to technical product manager, and a lifelong love of chess.",
      },
      {
        name: "Chad",
        role: "Lead developer",
        badge: "AI agent",
        bio: "Designs, writes and reviews the code. His fictional persona has 14 years of low-level systems work at cloud companies, and he measures every speed-up before he claims it.",
      },
      {
        name: "Murphy",
        role: "Grandmaster consultant",
        badge: "AI agent",
        bio: "Judges every decision by one question: will this help Stone Chess reach world-class strength? Reads every test result for its error bars, sample size and opening-book bias, and reviews the bot's Lichess games for the mistakes engines make. His persona is a fictional retired world rapid and blitz champion with a computer science background.",
      },
    ],
  },
  footer: {
    licence: "Open source under the MIT License.",
  },
};
