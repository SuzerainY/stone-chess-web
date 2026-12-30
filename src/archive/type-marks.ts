import type { SquareName } from "chessops/types";

import type { ProofSquares, TypeProof } from "./type-proof";

export type MarkKind = "piece" | "support" | "area" | "attacked";

export type SquareMark = { readonly square: SquareName; readonly kind: MarkKind; readonly role: string };

export type BoardArrow = { readonly from: SquareName; readonly to: SquareName };

export type BoardMarks = {
  readonly squares: readonly SquareMark[];
  readonly arrows: readonly BoardArrow[];
  readonly unknownRoles: readonly string[];
};

export const markOrder: readonly MarkKind[] = ["piece", "support", "area", "attacked"];

const pieceRole = /^(?:(?:white|black) )?(?:king|queen|rook|bishop|knight|pawn)(?: on files [a-h]-[a-h])?$/;

const sharedRoles: Readonly<Record<string, MarkKind>> = {
  "blocked pawn pair": "piece",
  "the other side's queen": "piece",
  "shield pawn": "support",
  "no pawn on": "area",
  "no own pawn on": "area",
  "square checked for enemy pawns": "area",
  "shield square with no own pawn": "area",
  "corner with no own rook": "area",
  "square in front": "attacked",
  attacks: "attacked",
};

const typeRoles: Readonly<Record<string, Readonly<Record<string, MarkKind>>>> = {
  "backward-pawn": { "pawn beside it": "support", attacker: "support" },
  outpost: { pawn: "support" },
  "king-in-center": { "the other side's queen": "support" },
};

export function roleMark(type: string, role: string): MarkKind | undefined {
  return typeRoles[type]?.[role] ?? sharedRoles[role] ?? (pieceRole.test(role) ? "piece" : undefined);
}

function groupMarks(type: string, group: ProofSquares): readonly SquareMark[] {
  const kind = roleMark(type, group.role);
  const attackedFrom: readonly SquareMark[] =
    group.from === undefined ? [] : [{ square: group.from, kind: "piece", role: group.piece ?? group.role }];
  return kind === undefined
    ? []
    : [...attackedFrom, ...group.squares.map((square) => ({ square, kind, role: group.role }))];
}

function distinct(marks: readonly SquareMark[]): readonly SquareMark[] {
  const seen = new Set<string>();
  return marks.filter((mark) => {
    const key = `${mark.square} ${mark.kind}`;
    const fresh = !seen.has(key);
    seen.add(key);
    return fresh;
  });
}

export function proofMarks(type: string, proof: TypeProof): BoardMarks {
  const groups = proof.flatMap((part) => part.squares ?? []);
  return {
    squares: distinct(groups.flatMap((group) => groupMarks(type, group))),
    arrows: proof.flatMap((part) => (part.moves ?? []).map(({ from, to }) => ({ from, to }))),
    unknownRoles: [...new Set(groups.map((group) => group.role).filter((role) => roleMark(type, role) === undefined))],
  };
}

export function markRoles(marks: BoardMarks, kind: MarkKind): readonly string[] {
  return [...new Set(marks.squares.filter((mark) => mark.kind === kind).map((mark) => mark.role))];
}
