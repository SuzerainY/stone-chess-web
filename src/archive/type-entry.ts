import { Chess } from "chessops/chess";
import { parseFen } from "chessops/fen";
import type { SquareName } from "chessops/types";

import { type BoardData, boardDataProblems } from "./board";
import type { EvidenceRef, PaperText } from "./paper";
import { contextNames, isJudgmentType, listedType, type ListedType, type TypeList, type TypeNote } from "./type-list";
import { type KeyNames, proofKey, proofMarks, type ProofMarks } from "./type-marks";
import type { TypeProof } from "./type-proof";

export type BoardRole = "member" | "second" | "near-miss";

export type DrawnGame = { readonly id: string; readonly ply: number };

export type TypeBoard = {
  readonly type: string;
  readonly role: BoardRole;
  readonly branch?: string;
  readonly fails?: string;
  readonly fen: string;
  readonly lastMove?: readonly [from: SquareName, to: SquareName];
  readonly game: DrawnGame;
  readonly seed: string;
  readonly drawIndex: number;
  readonly types: readonly string[];
  readonly proof?: TypeProof;
  readonly candidate?: TypeProof;
};

export type TypeExamples = {
  readonly list: string;
  readonly fingerprint: string;
  readonly corpusSha256: string;
  readonly gamesSha256: string;
  readonly seedPatterns: readonly string[];
  readonly drawCommit: string;
  readonly boards: readonly TypeBoard[];
};

export type BoardCaptions = Partial<Readonly<Record<BoardRole, PaperText>>>;

export type TypeText = {
  readonly limits?: PaperText;
  readonly replacesNotes?: readonly string[];
  readonly captions?: BoardCaptions;
};

export type TypeEntryBlock = {
  readonly kind: "type-entry";
  readonly type: ListedType;
  readonly notes: readonly TypeNote[];
  readonly contextNames: readonly string[];
  readonly limits: PaperText | undefined;
  readonly captions: BoardCaptions;
  readonly boards: readonly [TypeBoard, ...TypeBoard[]];
  readonly countedIn?: string;
  readonly source?: EvidenceRef;
};

export type ContextTypesBlock = {
  readonly kind: "context-types";
  readonly types: readonly [ListedType, ...ListedType[]];
  readonly limits: ReadonlyMap<string, PaperText>;
  readonly hiddenNotes: readonly string[];
  readonly boards: readonly TypeBoard[];
  readonly countedIn?: ReadonlyMap<string, string>;
  readonly source?: EvidenceRef;
};

export type TypeBitsBlock = {
  readonly kind: "type-bits";
  readonly types: readonly [ListedType, ...ListedType[]];
};

export const secondBoardTypes = ["king-in-center", "thin-shield", "backward-pawn"] as const;

export const nearMissTypes = ["advanced-passer", "safe-checks", "isolated-queen-pawn"] as const;

const sha256Pattern = /^[0-9a-f]{64}$/;
const commitPattern = /^[0-9a-f]{40}$/;
const plainId = /^[A-Za-z0-9._:-]+(?: [A-Za-z0-9._:-]+)?$/;

export function boardLabel(board: TypeBoard): string {
  return `${board.type} ${board.role}${board.branch === undefined ? "" : ` ${board.branch}`}`;
}

export function boardMarks(board: TypeBoard): ProofMarks | undefined {
  const proof = board.proof ?? board.candidate;
  return proof === undefined ? undefined : proofMarks(board.type, proof);
}

export function typeBoardData(board: TypeBoard, names: KeyNames): BoardData {
  const proof = boardMarks(board);
  return {
    fen: board.fen,
    ...(board.lastMove === undefined ? {} : { lastMove: board.lastMove }),
    ...(proof === undefined
      ? {}
      : {
          marks: proof.marks.map(({ square, shape }) => ({ square, shape })),
          arrows: proof.arrows,
          key: proofKey(proof, names),
        }),
  };
}

const plainNames: KeyNames = { roleName: (role) => role, arrow: "arrow" };

export function positionProblems(board: TypeBoard): readonly string[] {
  const position = parseFen(board.fen).chain((setup) => Chess.fromSetup(setup));
  return [
    ...boardDataProblems(typeBoardData(board, plainNames)),
    ...(position.isOk && position.value.isCheck() ? ["has the side to move in check, which no type covers"] : []),
  ];
}

function typesProblems(board: TypeBoard, list: TypeList): readonly string[] {
  const bits = board.types.map((name) => listedType(list, name)?.bit);
  const known = bits.every((bit) => bit !== undefined);
  const ordered = known && bits.every((bit, at) => at === 0 || (bits[at - 1] ?? -1) < (bit ?? -1));
  return [...(known ? [] : ["names a type the list does not hold"]), ...(known && !ordered ? ["lists its types out of the list's order"] : [])];
}

function inRule(type: ListedType, fails: string): boolean {
  return [type.rule.text, ...type.rule.items].some((text) => text.includes(fails));
}

function roleProblems(board: TypeBoard, type: ListedType): readonly string[] {
  const fires = board.types.includes(type.name);
  const unknown = boardMarks(board)?.unknownRoles ?? [];
  const asNearMiss = board.role === "near-miss";
  return [
    ...(fires === asNearMiss ? [asNearMiss ? "is a near miss that has the type" : "does not have its type"] : []),
    ...(asNearMiss === (board.proof !== undefined) ? [asNearMiss ? "is a near miss with a proof" : "has no proof"] : []),
    ...(asNearMiss && (board.fails === undefined || !inRule(type, board.fails)) ? ["needs the failing clause, quoted from the rule"] : []),
    ...((board.role === "second") === (board.branch === undefined) ? ["needs a branch only as a second board"] : []),
    ...(!asNearMiss && board.candidate !== undefined ? ["has a candidate, which only a near miss may have"] : []),
    ...unknown.map((role) => `has a proof role with no mark: ${role}`),
  ];
}

function boardProblems(board: TypeBoard, list: TypeList): readonly string[] {
  const type = listedType(list, board.type);
  const problems = [
    ...(type === undefined ? ["is of a type the list does not hold"] : roleProblems(board, type)),
    ...positionProblems(board),
    ...typesProblems(board, list),
    ...(plainId.test(board.game.id) && Number.isSafeInteger(board.game.ply) && board.game.ply >= 0 ? [] : ["needs a plain game id and ply"]),
  ];
  return problems.map((problem) => `${boardLabel(board)} ${problem}`);
}

function allowedRoles(type: ListedType): readonly BoardRole[] {
  const second = secondBoardTypes.some((name) => name === type.name);
  const nearMiss = isJudgmentType(type) || nearMissTypes.some((name) => name === type.name);
  return ["member", ...(second ? (["second"] as const) : []), ...(nearMiss ? (["near-miss"] as const) : [])];
}

function planProblems(examples: TypeExamples, list: TypeList): readonly string[] {
  return list.types.flatMap((type) => {
    const boards = examples.boards.filter((board) => board.type === type.name);
    const count = (role: BoardRole) => boards.filter((board) => board.role === role).length;
    const allowed = allowedRoles(type);
    return [
      ...(count("member") === 1 ? [] : [`${type.name} needs exactly one member board`]),
      ...(allowed.includes("second") && count("second") !== 1 ? [`${type.name} needs exactly one second board`] : []),
      ...(["second", "near-miss"] as const)
        .filter((role) => count(role) > (allowed.includes(role) ? 1 : 0))
        .map((role) => `${type.name} has too many ${role} boards`),
    ];
  });
}

export function examplesProblems(examples: TypeExamples, list: TypeList): readonly string[] {
  return [
    ...(examples.list === list.list ? [] : [`the examples are for list ${examples.list}, not ${list.list}`]),
    ...(examples.fingerprint === list.fingerprint ? [] : ["the examples have another fingerprint"]),
    ...([examples.corpusSha256, examples.gamesSha256].every((hash) => sha256Pattern.test(hash)) ? [] : ["the examples need their corpus and games hashes"]),
    ...(commitPattern.test(examples.drawCommit) ? [] : ["the examples need the draw rule's commit"]),
    ...(examples.seedPatterns.length > 0 ? [] : ["the examples need their seed patterns"]),
    ...planProblems(examples, list),
    ...examples.boards.flatMap((board) => boardProblems(board, list)),
  ];
}

export function missingNearMisses(examples: TypeExamples, list: TypeList): readonly string[] {
  return list.types
    .filter((type) => allowedRoles(type).includes("near-miss"))
    .filter((type) => !examples.boards.some((board) => board.type === type.name && board.role === "near-miss"))
    .map((type) => type.name);
}

const roleOrder: Readonly<Record<BoardRole, number>> = { member: 0, second: 1, "near-miss": 2 };

export function shownNotes(type: ListedType, hidden: readonly string[]): readonly TypeNote[] {
  return type.notes.filter((note) => !hidden.includes(note.label));
}

export function typeEntry(
  list: TypeList,
  examples: TypeExamples,
  type: ListedType,
  text: TypeText,
  hiddenNotes: readonly string[],
): TypeEntryBlock | undefined {
  const [first, ...rest] = examples.boards
    .filter((board) => board.type === type.name)
    .toSorted((a, b) => roleOrder[a.role] - roleOrder[b.role]);
  return first === undefined
    ? undefined
    : {
        kind: "type-entry",
        type,
        notes: shownNotes(type, [...hiddenNotes, ...(text.replacesNotes ?? [])]),
        contextNames: [...contextNames(list)],
        limits: text.limits,
        captions: text.captions ?? {},
        boards: [first, ...rest],
      };
}

export function contextTypes(
  list: TypeList,
  examples: TypeExamples,
  hiddenNotes: readonly string[],
  texts: ReadonlyMap<string, TypeText> = new Map(),
): ContextTypesBlock | undefined {
  const [first, ...rest] = list.types.filter((type) => type.context);
  const names = new Set([first, ...rest].map((type) => type?.name));
  const boards = examples.boards.filter((board) => board.role === "member" && names.has(board.type));
  const limits = new Map(
    [first, ...rest].flatMap((type) => {
      const text = type === undefined ? undefined : texts.get(type.name)?.limits;
      return type === undefined || text === undefined ? [] : [[type.name, text] as const];
    }),
  );
  return first === undefined ? undefined : { kind: "context-types", types: [first, ...rest], limits, hiddenNotes, boards };
}

export function typeBits(list: TypeList): TypeBitsBlock | undefined {
  const [first, ...rest] = list.types.toSorted((a, b) => a.bit - b.bit);
  return first === undefined ? undefined : { kind: "type-bits", types: [first, ...rest] };
}
