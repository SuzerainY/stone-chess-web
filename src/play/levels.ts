export type LevelId = "club" | "strongClub" | "full";

export type PlainStrength = { readonly kind: "nodeLimit"; readonly nodes: number } | { readonly kind: "full" };

const uncalibratedNodeLimits = { club: 400, strongClub: 10_000 } as const;

export function byLevel<T>(value: (level: LevelId) => T): Readonly<Record<LevelId, T>> {
  return { club: value("club"), strongClub: value("strongClub"), full: value("full") };
}

export const levelOrder: readonly LevelId[] = ["club", "strongClub", "full"];

export const levelStrengths: Readonly<Record<LevelId, PlainStrength>> = {
  club: { kind: "nodeLimit", nodes: uncalibratedNodeLimits.club },
  strongClub: { kind: "nodeLimit", nodes: uncalibratedNodeLimits.strongClub },
  full: { kind: "full" },
};

export const defaultLevel: LevelId = "club";

export function nodeLimit(strength: PlainStrength): number | undefined {
  switch (strength.kind) {
    case "nodeLimit":
      return strength.nodes;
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
