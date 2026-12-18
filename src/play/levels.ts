export type LevelId = "club" | "strongClub" | "full";

export type PlainStrength = { readonly kind: "nodeLimit"; readonly nodes: number } | { readonly kind: "full" };

const uncalibratedNodeLimits = { club: 2_000, strongClub: 30_000 } as const;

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
