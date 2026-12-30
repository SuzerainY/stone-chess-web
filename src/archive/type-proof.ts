import type { Color, SquareName } from "chessops/types";

export type ProofNumber = {
  readonly what: string;
  readonly value: number;
  readonly min?: number;
  readonly max?: number;
  readonly scale?: string;
  readonly white?: number;
  readonly black?: number;
  readonly of?: Color;
};

export type ProofSquares = {
  readonly role: string;
  readonly squares: readonly SquareName[];
  readonly piece?: string;
  readonly from?: SquareName;
};

export type ProofMove = {
  readonly piece: string;
  readonly from: SquareName;
  readonly to: SquareName;
};

export type ProofPart = {
  readonly side?: Color;
  readonly numbers?: readonly ProofNumber[];
  readonly squares?: readonly ProofSquares[];
  readonly moves?: readonly ProofMove[];
  readonly facts?: readonly string[];
};

export type TypeProof = readonly ProofPart[];

const ranksPerFile = 8;

const other: Readonly<Record<Color, Color>> = { white: "black", black: "white" };

function limitText({ min, max }: ProofNumber): string {
  if (min !== undefined && max !== undefined) {
    return min === max ? `exactly ${min}` : `${min} to ${max}`;
  }
  return min === undefined ? `at most ${max}` : `at least ${min}`;
}

function measured(number: ProofNumber): string {
  const { what, value, white, black, of } = number;
  if (white === undefined || black === undefined) {
    return `${what} ${value}`;
  }
  const counted = `${what}: white ${white}, black ${black}`;
  return of === undefined ? `${counted}; difference ${value}` : `${counted}; ${of}'s less ${other[of]}'s ${value}`;
}

export function numberText(number: ProofNumber): string {
  const limits = [limitText(number), number.scale].filter((part) => part !== undefined).join("; ");
  return `${measured(number)} (${limits})`;
}

function wholeFiles(squares: readonly SquareName[]): readonly string[] | undefined {
  const named = [...new Set(squares.map((square) => square.charAt(0)))];
  const whole = named.every((file) => squares.filter((square) => square.startsWith(file)).length === ranksPerFile);
  return whole ? named.map((file) => `${file}-file`) : undefined;
}

export function squaresText(group: ProofSquares): string {
  const squares = (wholeFiles(group.squares) ?? group.squares).join(" ");
  return group.piece === undefined || group.from === undefined
    ? `${group.role} ${squares}`
    : `${group.piece} ${group.from} ${group.role} ${squares}`;
}

function movesText(moves: readonly ProofMove[]): string {
  return `checks ${moves.map((move) => `${move.piece} ${move.from}-${move.to}`).join(", ")}`;
}

export function partItems(part: ProofPart): readonly string[] {
  return [
    ...(part.numbers ?? []).map(numberText),
    ...(part.squares ?? []).map(squaresText),
    ...(part.moves === undefined ? [] : [movesText(part.moves)]),
    ...(part.facts ?? []),
  ];
}

export function partText(part: ProofPart): string {
  const items = partItems(part).join("; ");
  return part.side === undefined ? items : `${part.side}: ${items}`;
}

export function proofText(proof: TypeProof): string {
  return proof.map(partText).join(" | ");
}
