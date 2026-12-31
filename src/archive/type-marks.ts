import { type BoardArrow, type KeyEntry, markShapes, type MarkShape, type SquareMark } from "./board";
import type { ProofSquares, TypeProof } from "./type-proof";

export type RoleMark = SquareMark & { readonly role: string };

export type ProofMarks = {
  readonly marks: readonly RoleMark[];
  readonly arrows: readonly BoardArrow[];
  readonly unknownRoles: readonly string[];
};

export type KeyNames = {
  readonly roleName: (role: string) => string;
  readonly arrow: string;
};

const pieceRole = /^(?:(?:white|black) )?(?:king|queen|rook|bishop|knight|pawn)(?: on files [a-h]-[a-h])?$/;

const sharedRoles: Readonly<Record<string, MarkShape>> = {
  "blocked pawn pair": "outline",
  "the other side's queen": "outline",
  "shield pawn": "corner",
  "no pawn on": "hatch",
  "no own pawn on": "hatch",
  "square checked for enemy pawns": "hatch",
  "shield square with no own pawn": "hatch",
  "corner with no own rook": "hatch",
  "square in front": "dot",
  attacks: "dot",
};

const typeRoles: Readonly<Record<string, Readonly<Record<string, MarkShape>>>> = {
  "backward-pawn": { "pawn beside it": "corner", attacker: "corner" },
  outpost: { pawn: "corner" },
  "king-in-center": { "the other side's queen": "corner" },
};

export function roleMark(type: string, role: string): MarkShape | undefined {
  return typeRoles[type]?.[role] ?? sharedRoles[role] ?? (pieceRole.test(role) ? "outline" : undefined);
}

function groupMarks(type: string, group: ProofSquares): readonly RoleMark[] {
  const shape = roleMark(type, group.role);
  const attackedFrom: readonly RoleMark[] =
    group.from === undefined ? [] : [{ square: group.from, shape: "outline", role: group.piece ?? group.role }];
  return shape === undefined
    ? []
    : [...attackedFrom, ...group.squares.map((square) => ({ square, shape, role: group.role }))];
}

function distinct(marks: readonly RoleMark[]): readonly RoleMark[] {
  const seen = new Set<string>();
  return marks.filter((mark) => {
    const key = `${mark.square} ${mark.shape}`;
    const fresh = !seen.has(key);
    seen.add(key);
    return fresh;
  });
}

export function proofMarks(type: string, proof: TypeProof): ProofMarks {
  const groups = proof.flatMap((part) => part.squares ?? []);
  return {
    marks: distinct(groups.flatMap((group) => groupMarks(type, group))),
    arrows: proof.flatMap((part) => (part.moves ?? []).map(({ from, to }) => ({ from, to }))),
    unknownRoles: [...new Set(groups.map((group) => group.role).filter((role) => roleMark(type, role) === undefined))],
  };
}

export function proofKey(proof: ProofMarks, names: KeyNames): readonly KeyEntry[] {
  const squares = markShapes.flatMap((shape) => {
    const roles = [...new Set(proof.marks.filter((mark) => mark.shape === shape).map((mark) => names.roleName(mark.role)))];
    return roles.length === 0 ? [] : [{ mark: shape, label: roles.join(", ") }];
  });
  return proof.arrows.length === 0 ? squares : [...squares, { mark: "arrow", label: names.arrow }];
}
