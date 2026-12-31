import { evidenceReader, evidenceRoot } from "@/archive/evidence";
import type { EvidenceRef, PaperText, Section } from "@/archive/paper";
import { quoting, see, text } from "@/archive/text";
import { limitKey, printedTypes, stepKey, thresholdsBlock, type ThresholdWords } from "@/archive/thresholds";
import {
  type CountFiles,
  grouped,
  parseTypeCounts,
  percentOf,
  type StepCount,
  type TypeCounts,
} from "@/archive/type-counts";
import { contextNames } from "@/archive/type-list";
import { type LinkedPair, pairsBlock, type PairsBlock } from "@/archive/type-pairs";

import { positionTypeLayout2 } from "./position-types-layout";
import { labelDepthPaper } from "./position-types-links";
import { positionTypes2 } from "./position-types-list";

export const countSources = {
  run: { set: "counts", file: "run.txt" },
  types: { set: "counts", file: "types.tsv" },
  steps: { set: "counts", file: "steps.tsv" },
  pairs: { set: "counts", file: "pairs.tsv" },
  limits: { set: "limits", file: "limits.tsv" },
} as const satisfies Readonly<Record<keyof CountFiles, EvidenceRef>>;

const read = evidenceReader(evidenceRoot(`position-types-${positionTypes2.list}`));

export const countFiles2: CountFiles = {
  run: read(countSources.run)?.toString("utf8") ?? "",
  types: read(countSources.types)?.toString("utf8") ?? "",
  steps: read(countSources.steps)?.toString("utf8") ?? "",
  pairs: read(countSources.pairs)?.toString("utf8") ?? "",
  limits: read(countSources.limits)?.toString("utf8") ?? "",
};

const noCounts: TypeCounts = {
  run: { list: "", fingerprint: "", games: "", selection: "", commit: "", program: "", positions: 0 },
  types: [],
  steps: [],
  pairs: [],
  limits: [],
};

export const typeCounts2: TypeCounts = parseTypeCounts(countFiles2) ?? noCounts;

export const linkedPairs2: readonly LinkedPair[] = [
  {
    a: "advanced-passer",
    b: "pawn-on-seventh",
    reason: "A pawn on its 7th rank is always passed, so with phase 9 or more the position is both.",
  },
  {
    a: "doubled-isolated",
    b: "isolated-queen-pawn",
    reason: "Doubled isolated pawns on the d-file are an isolated queen pawn, with phase 9 or more.",
  },
  {
    a: "imb-piece-for-pawns",
    b: "extra-piece-ending",
    reason: "With no queens and phase 8 or less, the extra minor piece makes it an extra-piece ending.",
  },
  {
    a: "extra-piece-ending",
    b: "rook-ending",
    reason: "With phase 8 or less, a rook ending with unequal rooks is an extra-piece ending.",
  },
  {
    a: "extra-piece-ending",
    b: "minor-ending",
    reason: "With phase 8 or less, a minor-piece ending where one side has more minor pieces is an extra-piece ending.",
  },
  {
    a: "extra-piece-ending",
    b: "rook-and-minor-ending",
    reason: "A rook-and-minor ending whose pieces differ by 3 points or more is an extra-piece ending.",
  },
  {
    a: "opposite-bishops",
    b: "minor-ending",
    reason: "With no knights, rooks or queens, opposite bishops are always a minor-piece ending.",
  },
  {
    a: "opposite-bishops",
    b: "rook-and-minor-ending",
    reason: "With no queens, a rook on each side and phase 8 or less, opposite bishops are always a rook-and-minor ending.",
  },
  {
    a: "imb-piece-for-pawns",
    b: "minor-ending",
    reason: "With no rooks or queens, and a minor piece left on the other side, it is a minor-piece ending.",
  },
  {
    a: "imb-piece-for-pawns",
    b: "rook-and-minor-ending",
    reason:
      "With no queens, phase 8 or less, a rook on each side and a minor piece left on the other side, it is a rook-and-minor ending.",
  },
  {
    a: "bishop-pair-edge",
    b: "minor-ending",
    reason: "With no rooks or queens, and a minor piece on the other side, it is a minor-piece ending.",
  },
  {
    a: "bishop-pair-edge",
    b: "rook-and-minor-ending",
    reason:
      "With no queens, phase 8 or less, a rook on each side and a minor piece on the other side, it is a rook-and-minor ending.",
  },
  {
    a: "outpost",
    b: "minor-ending",
    reason: "With no rooks or queens, and a minor piece on the other side, the outpost knight makes it a minor-piece ending.",
  },
  {
    a: "outpost",
    b: "rook-and-minor-ending",
    reason:
      "With no queens, phase 8 or less, a rook on each side and a minor piece on the other side, the outpost knight makes it a rook-and-minor ending.",
  },
];

type LimitWords = {
  readonly heading: string;
  readonly published: string;
  readonly steps: Readonly<Record<string, string>>;
};

function limit(type: string, clause: string, now: string, words: LimitWords) {
  const key = limitKey({ type, clause, now });
  const steps = Object.entries(words.steps).map(([to, label]) => [stepKey({ type, clause, now, to }), label] as const);
  return { heading: [key, words.heading] as const, labels: [[key, words.published] as const, ...steps] };
}

const rule = (words: string) => `\u201c${words}\u201d`;

const upperPawns = (side: string) => `${rule("pawns \u22121..+1")}, the upper end, counted for the side with the ${side}`;

const oneMoreAtMost = { published: "up to 1 more", steps: { 0: "up to equal", "+2": "up to 2 more" } };

const men = {
  low: rule("At most 5 men, kings included."),
  middle: rule("6 or 7 men, kings included."),
  high: rule("8 or more men, kings included."),
};

const shield = "at most one own pawn stands on its relative 2nd or 3rd rank";
const attackers =
  "at least two of the other side's knights, bishops, rooks and queens each attack a square next to the king";
const checks = "at least 3 legal moves that give check and land on a square the opponent does not attack";

const printedLimits = [
  limit("men-2-5", "At most 5 men, kings included.", "5 | 6", {
    heading: men.low,
    published: "at most 5",
    steps: { "edge at 4 | 5": "at most 4", "edge at 6 | 7": "at most 6" },
  }),
  limit("men-6-7", "6 or 7 men", "5 | 6", {
    heading: men.middle,
    published: "6 or 7",
    steps: { "edge at 4 | 5": "5 to 7", "edge at 6 | 7": "7 only" },
  }),
  limit("men-6-7", "6 or 7 men", "7 | 8", {
    heading: men.middle,
    published: "6 or 7",
    steps: { "edge at 6 | 7": "6 only", "edge at 8 | 9": "6 to 8" },
  }),
  limit("men-8-plus", "8 or more men", "7 | 8", {
    heading: men.high,
    published: "8 or more",
    steps: { "edge at 6 | 7": "7 or more", "edge at 8 | 9": "9 or more" },
  }),
  limit("material-level", "The material difference is under 2.", "at most 1", {
    heading: rule("The material difference is under 2."),
    published: "at most 1",
    steps: { "exactly equal (at most 0)": "exactly equal" },
  }),
  limit("edge-few-pawns", "the stronger side has at most one pawn", "1", {
    heading: rule("the stronger side has at most one pawn"),
    published: "at most 1",
    steps: { 0: "no pawn", 2: "at most 2" },
  }),
  limit("extra-piece-ending", "outweigh the other's by 3 or more", "3", {
    heading: rule("one side's knights, bishops and rooks (3, 3 and 5) outweigh the other's by 3 or more"),
    published: "by 3 or more",
    steps: { 4: "by 4 or more", 2: "by 2 or more" },
  }),
  limit("imb-queen-v-two-rooks", "pawns -1..+1, high end", "+1", { heading: upperPawns("queen"), ...oneMoreAtMost }),
  limit("imb-rook-v-bishop-and-knight", "pawns -1..+1, high end", "+1", { heading: upperPawns("rook"), ...oneMoreAtMost }),
  limit("imb-exchange", "pawns -2..0, high end", "0", {
    heading: `${rule("pawns \u22122..0")}, the upper end, counted for the side with the rook`,
    published: "up to equal",
    steps: { "-1": "at least 1 fewer", "+1": "up to 1 more" },
  }),
  limit("imb-queen-v-three-minors", "pawns -1..+1, high end", "+1", { heading: upperPawns("queen"), ...oneMoreAtMost }),
  limit("imb-piece-for-pawns", "pawns -2 or -3, high end", "-2", {
    heading: `${rule("pawns \u22122 or \u22123")}, the \u22122 end, counted for the side with the extra minor piece`,
    published: "2 or 3 pawns fewer",
    steps: { "-3 (-3 only)": "3 fewer only", "-1": "1 to 3 fewer" },
  }),
  limit("locked-center", "Rams stand on at least two of the files c-f", "2", {
    heading: rule("Rams stand on at least two of the files c-f"),
    published: "at least 2",
    steps: { 3: "at least 3", 1: "at least 1" },
  }),
  limit("locked-center", "at least one of them on d or e", "1", {
    heading: rule("at least one of them on d or e"),
    published: "at least 1",
    steps: { 2: "on both d and e", 0: "none needed" },
  }),
  limit("backward-pawn", "an enemy pawn attacks its stop square", "1", {
    heading: rule("an enemy pawn attacks its stop square"),
    published: "at least 1",
    steps: { 2: "at least 2", 0: "none needed" },
  }),
  limit("backward-pawn", "no enemy pawn stands on its file", "0", {
    heading: rule("no enemy pawn stands on its file"),
    published: "none",
    steps: { 1: "at most 1" },
  }),
  limit("doubled-isolated", "two or more pawns on one file", "2", {
    heading: rule("two or more pawns on one file"),
    published: "at least 2",
    steps: { 3: "at least 3", 1: "at least 1" },
  }),
  limit("space-edge", "at least two pawns on files c-f", "2", {
    heading: rule("at least two pawns on files c-f"),
    published: "at least 2",
    steps: { 3: "at least 3", 1: "at least 1" },
  }),
  limit("opposite-majorities", "exactly one pawn more, both wings together", "1", {
    heading: rule("exactly one pawn more on files a-d, and the other exactly one more on files e-h"),
    published: "exactly 1",
    steps: { "1 or 2": "1 or 2" },
  }),
  limit("advanced-passer", "on its relative 6th or 7th rank", "6th", {
    heading: rule("on its relative 6th or 7th rank"),
    published: "6th or 7th",
    steps: { "5th": "5th to 7th", "7th": "7th only" },
  }),
  limit("thin-shield", shield, "1", { heading: rule(shield), published: "at most 1", steps: { 0: "none", 2: "at most 2" } }),
  limit("thin-shield", attackers, "2", {
    heading: rule(attackers),
    published: "at least 2",
    steps: { 3: "at least 3", 1: "at least 1" },
  }),
  limit("king-in-center", "The other side has a queen", "1", {
    heading: rule("The other side has a queen"),
    published: "a queen",
    steps: { 0: "no queen needed" },
  }),
  limit("outpost", "defended by an own pawn", "1", {
    heading: rule("defended by an own pawn"),
    published: "at least 1",
    steps: { 2: "at least 2", 0: "none needed" },
  }),
  limit("few-moves", "12 legal moves or fewer", "12", {
    heading: rule("12 legal moves or fewer"),
    published: "at most 12",
    steps: { 8: "at most 8", 16: "at most 16" },
  }),
  limit("safe-checks", checks, "3", { heading: rule(checks), published: "at least 3", steps: { 4: "at least 4", 2: "at least 2" } }),
];

export const sizeOnlyReasons: readonly string[] = [
  "One fewer knight or bishop.",
  "One more knight or bishop.",
  "One fewer piece or pawn.",
  "One more piece or pawn.",
  "A pawn's worth more.",
  "One pawn.",
  "One file.",
  "One rank.",
  "One check.",
  "Four moves.",
];

export const thresholdWords2: ThresholdWords = {
  labels: Object.fromEntries(printedLimits.flatMap((shown) => shown.labels)),
  headings: Object.fromEntries(printedLimits.map((shown) => shown.heading)),
  sizeOnly: sizeOnlyReasons,
  notes: {
    [stepKey({ type: "extra-piece-ending", clause: "outweigh the other's by 3 or more", now: "3", to: "4" })]:
      "An edge of exactly 3 points, such as one extra minor piece, no longer counts.",
    [stepKey({ type: "safe-checks", clause: checks, now: "3", to: "2" })]: "With one check it would be another type.",
    [stepKey({ type: "opposite-majorities", clause: "exactly one pawn more, both wings together", now: "1", to: "1 or 2" })]:
      "Both wings move together, because the rule states one number.",
  },
  unsaid: [stepKey({ type: "locked-center", clause: "at least one of them on d or e", now: "1", to: "2" })],
  closing: {
    context: {
      text: [
        "The limits of material-edge-2 and material-edge-3plus are struck: the three material types can only move together, and when they do, neither edge type's name fits.",
      ],
      struck: { "material-edge-2": 1, "material-edge-3plus": 1 },
    },
    material: {
      text: [
        "Four steps are struck because the moved rule names something else: a pawn up for edge-few-pawns, the exchange alone for extra-piece-ending, the exchange plus a pawn for imb-exchange, and a piece for one pawn for imb-piece-for-pawns.",
      ],
      struck: { "edge-few-pawns": 1, "extra-piece-ending": 1, "imb-exchange": 1, "imb-piece-for-pawns": 1 },
    },
    "pawn-structure": {
      text: [
        "Ten steps are struck. Seven describe something else: one ram, a wing lock or a half-open center for locked-center, a half-open center for open-center, a d-pawn that is not isolated for isolated-queen-pawn, a pawn that can still advance for backward-pawn, and a pawn on its 7th rank only for advanced-passer, which pawn-on-seventh already covers. On space-edge, one advanced pawn is not yet a space advantage, and space for both sides is no edge. The rank of the advance can't move by one step, because it sets both sides' counts at once.",
      ],
      struck: {
        "locked-center": 3,
        "open-center": 1,
        "isolated-queen-pawn": 1,
        "backward-pawn": 1,
        "space-edge": 3,
        "advanced-passer": 1,
      },
    },
    kings: {
      text: [
        "Two steps on kings-opposite-wings are struck because the rule fixes its ranks as a set of squares. Two on thin-shield are struck: a single attacker is the near miss, and without the enemy queen, a king with few shield pawns is in much less danger.",
      ],
      struck: { "kings-opposite-wings": 2, "thin-shield": 2 },
    },
    pieces: {
      text: [
        "Five steps on outpost are struck. A knight on its own half, an undefended knight, and a knight that an enemy pawn can drive away are not outposts. The other two are struck because the rule fixes the files c to f as a set of squares.",
      ],
      struck: { outpost: 5 },
    },
  },
};

const total = quoting(countSources.run)(grouped(typeCounts2.run.positions));

export const fullSetPositions = 108_631_760;

export const labelDepthPositions = 48_985_510;

export const endgameTypes = ["phase-pawn-ending", "phase-endgame"] as const;

const endgames = typeCounts2.types
  .filter((type) => endgameTypes.some((name) => name === type.type))
  .reduce((sum, type) => sum + type.positions, 0);

export const endgameShare = percentOf(endgames, typeCounts2.run.positions);

export const pairsBlock2: PairsBlock = {
  ...pairsBlock(typeCounts2, contextNames(positionTypes2), countSources.pairs),
  note: [
    "When the stronger side has at most one pawn left, its edge is usually an extra piece, not extra pawns. Many well-known drawn endings are of this kind: with no pawns left, a bishop or a knight alone can't mate a bare king, and rook and bishop against rook is usually a draw.",
  ],
};

export const neverTogether2 = {
  pairs: [
    ["open-center", "isolated-queen-pawn"],
    ["open-center", "locked-center"],
    ["opposite-bishops", "bishop-pair-edge"],
    ["symmetric-pawn-files", "opposite-majorities"],
    ["symmetric-pawn-files", "backward-pawn"],
    ["king-in-center", "kings-opposite-wings"],
  ],
  families: ["imbalance", "ending"],
} as const;

const phaseFactorDigits = 3;

export const stepFactor = (step: StepCount) => Math.max(step.stepped / step.published, step.published / step.stepped);

export const isPhaseStep = (step: StepCount) => step.clause.toLowerCase().includes("phase");

export const widestPhaseFactor = Math.max(...typeCounts2.steps.filter(isPhaseStep).map(stepFactor));

const themeInput = {
  counts: typeCounts2,
  list: positionTypes2,
  layout: positionTypeLayout2,
  words: thresholdWords2,
};

const evidence = { steps: countSources.steps, limits: countSources.limits };

const themes = [positionTypeLayout2.context, ...positionTypeLayout2.themes];

export const thresholdSectionId = (theme: string) => `thresholds-${theme}`;

const themeSections = themes.map((theme, at) => {
  const found = thresholdsBlock(themeInput, theme.id);
  const block = at === themes.length - 1 ? { ...found, evidence } : found;
  return { block, section: { id: thresholdSectionId(theme.id), title: theme.title, blocks: [block] } };
});

export const thresholdBlocks2 = themeSections.map(({ block }) => block);

export const countedIn2: ReadonlyMap<string, string> = new Map(
  [...printedTypes(thresholdBlocks2)].map(([type, theme]) => [type, thresholdSectionId(theme)]),
);

const paragraph = (value: PaperText) => ({ kind: "paragraph" as const, text: value });

const overlaps: Section = {
  id: "overlaps",
  title: "Overlaps",
  blocks: [
    paragraph(
      text`A position can have several types at once, so we counted how often each pair comes together. The overlap of a pair is the share of the rarer type's positions that also have the other type. Its lift is the share of positions with both types divided by the product of the two types' own shares: at 1, two types meet as often as they would by chance. The rules fixed before the count leave out the context types and any type that names less than 0.5% of the training positions counted, and look for pairs whose overlap is 50% or more. pairs.tsv holds every pair.`,
    ),
    pairsBlock2,
    paragraph(
      text`The rules fixed before the count also marked pairs that the types' own rules link, such as advanced-passer and pawn-on-seventh; none of those reaches 50%. Other pairs never occur together, by definition: open-center with isolated-queen-pawn and with locked-center, opposite-bishops with bishop-pair-edge, symmetric-pawn-files with opposite-majorities and with backward-pawn, king-in-center with kings-opposite-wings, any two of the imbalances, and any two of the four endings (${see("types")}).`,
    ),
  ],
};

export const thresholds2: Section = {
  id: "thresholds",
  title: "Thresholds and overlaps",
  blocks: [
    paragraph(
      text`Each rule draws its lines somewhere: 12 legal moves, phase 9, a pawn on the 6th rank. Those lines are our choices. To show how much each matters, we moved each limit one step either way, kept the rest of the rule as published, and counted the positions the moved rule names among the ${total} training positions counted.`,
    ),
    paragraph(
      text`These positions come from Stone's own self-play games, and they are the whole training set of its first network, the one in Stone 2.0.0. Every one of them was counted, so the shares are exact for this set, not estimates. The boards in this paper were drawn from the same set. Our paper on ${labelDepthPaper} used ${grouped(labelDepthPositions)} of them. ${endgameShare} of the positions are endgames, at phase 8 or less. About 10% of the games were extra ones, started from an attack on a thinly shielded king or from kings on opposite wings, which raises the shares of thin-shield and kings-opposite-wings (${see("stone-uses")}). The shares say how a limit moves the count in this data, not how common a type is in play.`,
    ),
    paragraph(
      text`A step is a natural unit for the limit, such as one pawn, one rank or one unit of phase; for few-moves it is four legal moves. In the phase, a knight or bishop counts one unit, a rook two and a queen four. Each strip shows the published limit in the middle and a step on each side, with the share of positions each names and its ratio to the published count: ×1.4 is 1.4 times as many positions. A limit is shown when a step changes its type's count by a factor of 1.5 or more, either way, or when the moved rule no longer fits the type's sentence, marked †. A struck step was left out before the count, because the moved rule would name something else or the limit can't move by one step on its own. A limit that is not moved defines its type, keeps another type out, or can't move by one step on its own. A phase or men limit is an edge between two types and is shown once, under Context. steps.tsv gives the count of every step, and limits.tsv every struck or unmoved limit with its reason.`,
    ),
    paragraph(
      text`These rules for what is shown were fixed on 30 December 2026, before the count. Each type's share of this set was already known, and the 0.5% floor for pairs was set knowing the types' shares. Overlaps between draft types had been checked on samples of training positions while the types were being defined. As far as our records show, no pair had been counted on the full set, and none of the steps in this section had been counted at all. Two wider draft rules, for locked-center and king-in-center, had been measured on 100,000 positions on the way to the published ones.`,
    ),
    paragraph(
      text`Moving a stage-of-the-game limit by one unit changed a type's count by a factor of at most ${widestPhaseFactor.toPrecision(phaseFactorDigits)}. Limits that count men, pawns, attackers, legal moves or checks often changed it by a factor of 2 or more. A type's share therefore depends on its definition as well as on the data, and should be quoted with the list version.`,
    ),
  ],
  subsections: [
    ...themeSections.map(({ section }) => section),
    overlaps,
  ],
};
