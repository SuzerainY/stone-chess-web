import type { HorizonStrength } from "./horizon";

export type HorizonLevelId = "beginner" | "casual";

export type LevelId = HorizonLevelId | "club" | "strongClub" | "full";

export type PlainStrength = { readonly kind: "nodeLimit"; readonly nodes: number } | { readonly kind: "full" };

export type Strength = PlainStrength | HorizonStrength;

const levelNodeLimits = { club: 260, strongClub: 6_000 } as const;

export function byLevel<T>(value: (level: LevelId) => T): Readonly<Record<LevelId, T>> {
  return {
    beginner: value("beginner"),
    casual: value("casual"),
    club: value("club"),
    strongClub: value("strongClub"),
    full: value("full"),
  };
}

export const levelOrder = ["club", "strongClub", "full"] as const satisfies readonly LevelId[];

export type OfferedLevelId = (typeof levelOrder)[number];

export const horizonStrengths: Readonly<Record<HorizonLevelId, HorizonStrength>> = {
  beginner: {
    kind: "horizon",
    shares: [
      { horizon: 0, share: 0.15 },
      { horizon: 1, share: 0.5 },
      { horizon: 2, share: 0.35 },
    ],
    topMoves: 6,
    temperatureCp: 80,
  },
  casual: {
    kind: "horizon",
    shares: [
      { horizon: 1, share: 0.35 },
      { horizon: 3, share: 0.65 },
    ],
    topMoves: 4,
    temperatureCp: 40,
  },
};

export const levelStrengths: Readonly<Record<LevelId, Strength>> = {
  ...horizonStrengths,
  club: { kind: "nodeLimit", nodes: levelNodeLimits.club },
  strongClub: { kind: "nodeLimit", nodes: levelNodeLimits.strongClub },
  full: { kind: "full" },
};

export const defaultLevel: OfferedLevelId = "club";

export function nodeLimit(strength: Strength): number | undefined {
  switch (strength.kind) {
    case "nodeLimit":
      return strength.nodes;
    case "horizon":
    case "full":
      return undefined;
  }
}

export type ReplyPacing = {
  readonly minMs: number;
  readonly maxMs: number;
  readonly quickMs: number;
  readonly fewMoves: number;
  readonly manyMoves: number;
  readonly closeGapCp: number;
  readonly clearGapCp: number;
  readonly complexityShare: number;
  readonly clockFraction: number;
};

export const replyPacing: ReplyPacing = {
  minMs: 600,
  maxMs: 1_500,
  quickMs: 300,
  fewMoves: 10,
  manyMoves: 40,
  closeGapCp: 20,
  clearGapCp: 100,
  complexityShare: 0.5,
  clockFraction: 40,
};
