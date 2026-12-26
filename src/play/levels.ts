import type { HorizonStrength } from "./horizon";

export type HorizonLevelId = "beginner" | "casual";

export type LevelId = HorizonLevelId | "club" | "strongClub" | "full";

export type PlainStrength = { readonly kind: "nodeLimit"; readonly nodes: number } | { readonly kind: "full" };

export type Strength = PlainStrength | HorizonStrength;

const levelNodeLimits = { club: 260, strongClub: 4_000 } as const;

export function byLevel<T>(value: (level: LevelId) => T): Readonly<Record<LevelId, T>> {
  return {
    beginner: value("beginner"),
    casual: value("casual"),
    club: value("club"),
    strongClub: value("strongClub"),
    full: value("full"),
  };
}

export const levelOrder = ["beginner", "casual", "club", "strongClub", "full"] as const satisfies readonly LevelId[];

export type OfferedLevelId = (typeof levelOrder)[number];

export const horizonStrengths: Readonly<Record<HorizonLevelId, HorizonStrength>> = {
  beginner: {
    kind: "horizon",
    shares: [
      { horizon: 0, share: 0.21 },
      { horizon: 1, share: 0.79 },
    ],
    topMoves: 6,
    temperatureCp: 80,
  },
  casual: {
    kind: "horizon",
    shares: [
      { horizon: 0, share: 0.12 },
      { horizon: 1, share: 0.88 },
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

export type ReplyKind = "mating" | "obvious" | "converting" | "opening" | "middlegame" | "ending";

export type WaitBand = { readonly minMs: number; readonly maxMs: number };

export const replyWaits: Readonly<Record<ReplyKind, WaitBand>> = {
  mating: { minMs: 1_000, maxMs: 2_000 },
  obvious: { minMs: 500, maxMs: 1_000 },
  converting: { minMs: 1_000, maxMs: 1_500 },
  opening: { minMs: 1_000, maxMs: 2_000 },
  middlegame: { minMs: 2_000, maxMs: 5_000 },
  ending: { minMs: 1_000, maxMs: 2_500 },
};

export const replyPacing = { openingMoves: 6, clockFraction: 40, incrementShare: 0.8 } as const;

export const pacedStrengths: Readonly<Record<Strength["kind"], boolean>> = {
  horizon: true,
  nodeLimit: true,
  full: false,
};
