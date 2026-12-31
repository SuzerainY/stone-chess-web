import { evidenceReader, evidenceRoot } from "@/archive/evidence";
import type { EvidenceRef, PaperText, Section } from "@/archive/paper";
import { quoting, see, text } from "@/archive/text";
import { limitKey, printedTypes, stepKey, thresholdsBlock, type ThresholdWords } from "@/archive/thresholds";
import { type CountFiles, grouped, parseTypeCounts, percentOf, type TypeCounts } from "@/archive/type-counts";
import { contextNames } from "@/archive/type-list";
import { type LinkedPair, pairRows, type PairsBlock } from "@/archive/type-pairs";

import { positionTypeLayout2 } from "./position-types-layout";
import { labelDepthPaper } from "./position-types-links";
import { positionTypes2 } from "./position-types-list";

export const fixtureList = "FIXTURE";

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

const cells = (type: string, clause: string, now: string, published: string, steps: Readonly<Record<string, string>>) => [
  [limitKey({ type, clause, now }), published] as const,
  ...Object.entries(steps).map(([to, label]) => [stepKey({ type, clause, now, to }), label] as const),
];

const men25 = "At most 5 men, kings included.";
const shield = "at most one own pawn stands on its relative 2nd or 3rd rank";
const attackers =
  "at least two of the other side's knights, bishops, rooks and queens each attack a square next to the king";
const checks = "at least 3 legal moves that give check and land on a square the opponent does not attack";

const cellLabels = Object.fromEntries([
  ...cells("men-2-5", men25, "5 | 6", "at most 5", { "edge at 4 | 5": "at most 4", "edge at 6 | 7": "at most 6" }),
  ...cells("men-6-7", "6 or 7 men", "5 | 6", "6 or 7", { "edge at 4 | 5": "5 to 7", "edge at 6 | 7": "7 only" }),
  ...cells("material-level", "The material difference is under 2.", "at most 1", "at most 1", {
    "exactly equal (at most 0)": "exactly equal",
  }),
  ...cells("edge-few-pawns", "the stronger side has at most one pawn", "1", "at most 1", { 0: "no pawn", 2: "at most 2" }),
  ...cells("imb-piece-for-pawns", "pawns -2 or -3, low end", "-3", "2 or 3 pawns fewer", {
    "-4": "2 to 4 fewer",
    "-2 (-2 only)": "2 fewer only",
  }),
  ...cells("locked-center", "Rams stand on at least two of the files c-f", "2", "at least 2", {
    3: "at least 3",
    1: "at least 1",
  }),
  ...cells("backward-pawn", "no enemy pawn stands on its file", "0", "none", { 1: "at most 1" }),
  ...cells("opposite-majorities", "exactly one pawn more, both wings together", "1", "exactly 1", { "1 or 2": "1 or 2" }),
  ...cells("thin-shield", shield, "1", "at most 1", { 0: "none", 2: "at most 2" }),
  ...cells("thin-shield", attackers, "2", "at least 2", { 3: "at least 3", 1: "at least 1" }),
  ...cells("king-in-center", "worth more than 31, at 3, 3, 5 and 9", "more than 31", "more than 31", {
    "more than 34": "more than 34",
    "more than 28": "more than 28",
  }),
  ...cells("king-in-center", "The other side has a queen", "1", "a queen", { 0: "no queen needed" }),
  ...cells("few-moves", "12 legal moves or fewer", "12", "at most 12", { 8: "at most 8", 16: "at most 16" }),
  ...cells("safe-checks", checks, "3", "at least 3", { 4: "at least 4", 2: "at least 2" }),
]);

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
  labels: cellLabels,
  sizeOnly: sizeOnlyReasons,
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
        "Ten steps are struck. Seven describe something else: one ram, a wing lock or a half-open center for locked-center, a half-open center for open-center, a d-pawn that is not isolated for isolated-queen-pawn, a pawn that can still advance for backward-pawn, and a pawn on its 7th rank only for advanced-passer, which pawn-on-seventh already covers. On space-edge, one advanced pawn is not yet a space advantage, and space for both sides is no edge, and the rank of the advance can't move by one step, because it sets both sides' counts at once.",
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
        "Two steps on kings-opposite-wings are struck because the rule fixes its ranks as a set of squares. Two on thin-shield are struck: a single attacker is the near miss, and without the enemy queen a king with few shield pawns is rarely in danger.",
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

const pairsCaption = text`Pairs of types with the largest overlap, among the ${total} training positions counted. Overlap is the share of the rarer type's positions that also have the other type.`;

export const pairsBlock2: PairsBlock = {
  kind: "type-pairs",
  caption: pairsCaption,
  ...pairRows(typeCounts2, contextNames(positionTypes2), linkedPairs2),
  source: countSources.pairs,
};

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
      text`Many types occur together. For every pair of types we counted the positions that have both. The table takes the pairs where neither type is a context type and each names at least 0.5% of the training positions counted, and shows those whose overlap is 50% or more, highest first, at most 20 rows. Lift is the share of positions with both types divided by the product of the two types' own shares: at 1, two types meet as often as they would by chance. pairs.tsv holds every pair.`,
    ),
    paragraph(
      text`Some pairs are linked by the rules: one type, with conditions only on the stage of the game, the pieces on the board or where its own pawn stands, always gives the other, and those conditions alone would not. The table marks a linked pair with the reason, and takes no pair out of the ranking. Other pairs never occur together, by definition: open-center with isolated-queen-pawn and with locked-center, opposite-bishops with bishop-pair-edge, symmetric-pawn-files with opposite-majorities and with backward-pawn, king-in-center with kings-opposite-wings, any two of the imbalances, and any two of the four endings (${see("types")}).`,
    ),
    pairsBlock2,
  ],
};

export const thresholds2: Section = {
  id: "thresholds",
  title: "Thresholds and overlaps",
  blocks: [
    paragraph(
      text`Each rule draws its lines somewhere: 12 legal moves, phase 9, a pawn on the 6th rank. Those lines are our choices. To show how much each matters, we moved each limit one step either way, kept the rest of the rule as published, and counted the positions the moved rule names among the ${total} training positions counted. These positions come from Stone's own self-play games, and they are the whole training set of its first network, the one in Stone 2.0.0. Every one of them was counted, so the shares are exact for this set, not estimates. The boards in this paper were drawn from the same set. Our paper on ${labelDepthPaper} used ${grouped(labelDepthPositions)} of them, so its shares differ slightly. ${endgameShare} of the positions are endgames, at phase 8 or less. About 10% of the games were extra ones, started from an attack on a thinly shielded king or from kings on opposite wings, which raises the shares of thin-shield and kings-opposite-wings (${see("stone-uses")}). The shares say how a limit moves the count in this data, not how common a type is in play.`,
    ),
    paragraph(
      text`A step is the smallest natural unit, such as one pawn, one rank or one unit of phase. In the phase, a knight or bishop counts one unit, a rook two and a queen four. Each strip shows the published limit in the middle and a step on each side, with the share of positions each names and its ratio to the published count: ×1.4 is 1.4 times as many positions. A limit is shown when a step changes its type's count by a factor of 1.5 or more, either way, or when the moved rule no longer fits the type's sentence, marked †. A phase or men limit is an edge between two types and is shown once, under Context. steps.tsv gives the count of every step, and limits.tsv every struck or unmoved limit with its reason.`,
    ),
    paragraph(
      text`These rules for what is shown were fixed on 30 December 2026, before the count. Each type's share of this set was already known, and the 0.5% floor of the pair table was set knowing the types' shares. Overlaps between draft types had been checked on samples of training positions while the types were being defined. As far as our records show, no pair had been counted on the full set, and none of the steps in this section had been counted at all. Two wider draft rules, for locked-center and king-in-center, had been measured on 100,000 positions on the way to the published ones.`,
    ),
  ],
  subsections: [
    ...themeSections.map(({ section }) => section),
    overlaps,
  ],
};
