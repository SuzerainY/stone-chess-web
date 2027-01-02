import { Chess } from "chessops/chess";
import { defaultGame, emptyHeaders, parseVariant, PgnError, PgnParser, type Game, type Node, type PgnNodeData } from "chessops/pgn";
import { makeSan, parseSan } from "chessops/san";
import { isNormal, type Color, type NormalMove } from "chessops/types";
import { moveEquals } from "chessops/util";

import { standardMove } from "./moves";
import { parserText, unreadMove } from "./movetext";
import type { PgnHeaders } from "./pgn";
import { parsePosition, type ParsedPosition, type PositionProblem } from "./start";
import { emptyTree, type MoveTree } from "./tree";

export const longestPaste = 1_000_000;
export const pgnBudget = 1_000_000;

export type IllegalMove = {
  readonly number: number;
  readonly turn: Color;
  readonly text: string;
  readonly inVariation: boolean;
};

export type ImportedGame = {
  readonly tree: MoveTree;
  readonly playedPlies: number;
  readonly headers: PgnHeaders;
  readonly illegalMoves: readonly IllegalMove[];
  readonly droppedNotes: boolean;
  readonly moreGames: boolean;
};

export type ImportProblem = PositionProblem | "noGame" | "variant" | "tooLarge";

export type Import =
  | { readonly kind: "ok"; readonly game: ImportedGame }
  | { readonly kind: "error"; readonly problem: ImportProblem };

type PgnNode = Node<PgnNodeData>;

type Parsed = { readonly game: Game<PgnNodeData>; readonly complete: boolean };

type GrowingNode = { readonly move: NormalMove; readonly san: string; readonly children: GrowingNode[] };

type Branch = {
  readonly source: PgnNode;
  readonly children: GrowingNode[];
  readonly position: Chess;
  readonly inVariation: boolean;
};

const fenPattern = /^[1-8pnbrqk~]+\/[1-8pnbrqk~/]*(?:\s|$)/i;
const chess960Pattern = /960|fischer/i;

function failed(problem: ImportProblem): Import {
  return { kind: "error", problem };
}

function parseGames(text: string): Parsed[] {
  const games: Parsed[] = [];
  const keep = (game: Game<PgnNodeData>, error: Error | undefined) => games.push({ game, complete: error === undefined });
  try {
    new PgnParser(keep, emptyHeaders, pgnBudget).parse(parserText(text));
  } catch (error) {
    if (!(error instanceof PgnError)) {
      throw error;
    }
    keep(defaultGame(emptyHeaders), error);
  }
  return games;
}

function hasContent({ game, complete }: Parsed): boolean {
  return !complete || game.headers.size > 0 || game.moves.children.length > 0;
}

function carriesNotes(data: PgnNodeData): boolean {
  const notes = (data.comments ?? []).slice(unreadMove(data) === undefined ? 0 : 1);
  return notes.length > 0 || data.startingComments !== undefined || data.nags !== undefined;
}

function hasNotes(game: Game<PgnNodeData>): boolean {
  const pending: PgnNode[] = [game.moves];
  for (let node = pending.pop(); node !== undefined; node = pending.pop()) {
    for (const child of node.children) {
      if (carriesNotes(child.data)) {
        return true;
      }
      pending.push(child);
    }
  }
  return game.comments !== undefined;
}

function legalMove(position: Chess, san: string): NormalMove | undefined {
  const move = parseSan(position, san);
  return move !== undefined && isNormal(move) ? standardMove(position, move) : undefined;
}

function grow(children: GrowingNode[], position: Chess, move: NormalMove): GrowingNode {
  const existing = children.find((child) => moveEquals(child.move, move));
  if (existing !== undefined) {
    return existing;
  }
  const added = { move, san: makeSan(position, move), children: [] };
  children.push(added);
  return added;
}

function after(position: Chess, move: NormalMove): Chess {
  const next = position.clone();
  next.play(move);
  return next;
}

function legalMoves(start: Chess, moves: PgnNode): Pick<ImportedGame, "tree" | "playedPlies" | "illegalMoves"> {
  const root: GrowingNode[] = [];
  const illegalMoves: IllegalMove[] = [];
  let playedPlies = 0;
  const pending: Branch[] = [{ source: moves, children: root, position: start, inVariation: false }];
  for (let branch = pending.pop(); branch !== undefined; branch = pending.pop()) {
    const { source, children, position, inVariation } = branch;
    const next: Branch[] = [];
    source.children.forEach((child, index) => {
      const leavesMainLine = inVariation || index > 0;
      const move = legalMove(position, child.data.san);
      if (move === undefined) {
        const { fullmoves: number, turn } = position;
        illegalMoves.push({ number, turn, text: unreadMove(child.data) ?? child.data.san, inVariation: leavesMainLine });
        return;
      }
      playedPlies += leavesMainLine ? 0 : 1;
      const grown = grow(children, position, move);
      next.push({
        source: child,
        children: grown.children,
        position: after(position, move),
        inVariation: leavesMainLine,
      });
    });
    pending.push(...next.toReversed());
  }
  return { tree: { ...emptyTree(start), children: root }, playedPlies, illegalMoves };
}

function startOf(headers: ReadonlyMap<string, string>): ParsedPosition {
  const fen = headers.get("FEN");
  return fen === undefined ? { kind: "ok", position: Chess.default() } : parsePosition(fen);
}

function variantProblem(variant: string | undefined): ImportProblem | undefined {
  if (variant !== undefined && chess960Pattern.test(variant)) {
    return "chess960";
  }
  return parseVariant(variant) === "chess" ? undefined : "variant";
}

function importGame({ game, complete }: Parsed, moreGames: boolean): Import {
  if (!complete) {
    return failed("tooLarge");
  }
  const variant = variantProblem(game.headers.get("Variant"));
  if (variant !== undefined) {
    return failed(variant);
  }
  const start = startOf(game.headers);
  if (start.kind === "error") {
    return start;
  }
  const headers = [...game.headers];
  return {
    kind: "ok",
    game: { ...legalMoves(start.position, game.moves), headers, droppedNotes: hasNotes(game), moreGames },
  };
}

function importPgn(text: string): Import {
  const [first, ...others] = parseGames(text).filter(hasContent);
  return first === undefined ? failed("noGame") : importGame(first, others.length > 0);
}

function importFen(text: string): Import {
  const parsed = parsePosition(text);
  return parsed.kind === "error"
    ? parsed
    : {
        kind: "ok",
        game: {
          tree: emptyTree(parsed.position),
          playedPlies: 0,
          headers: [],
          illegalMoves: [],
          droppedNotes: false,
          moreGames: false,
        },
      };
}

export function importText(pasted: string): Import {
  if (pasted.length > longestPaste) {
    return failed("tooLarge");
  }
  const text = pasted.trim();
  return fenPattern.test(text) ? importFen(text) : importPgn(text);
}
