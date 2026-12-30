import { Chess } from "chessops/chess";
import { parseFen } from "chessops/fen";
import type { Color, SquareName } from "chessops/types";
import { opposite, parseSquare } from "chessops/util";

export const markShapes = ["outline", "corner", "hatch", "dot"] as const;

export type MarkShape = (typeof markShapes)[number];

export type KeyMark = MarkShape | "arrow";

export const keyMarks: readonly KeyMark[] = [...markShapes, "arrow"];

export type SquareMark = { readonly square: SquareName; readonly shape: MarkShape };

export type BoardArrow = { readonly from: SquareName; readonly to: SquareName };

export type KeyEntry = { readonly mark: KeyMark; readonly label: string };

export type BoardData = {
  readonly fen: string;
  readonly lastMove?: readonly [from: SquareName, to: SquareName];
  readonly orientation?: Color;
  readonly marks?: readonly SquareMark[];
  readonly arrows?: readonly BoardArrow[];
  readonly key?: readonly KeyEntry[];
};

function namedSquares(board: BoardData): readonly string[] {
  return [
    ...(board.lastMove ?? []),
    ...(board.marks ?? []).map((mark) => mark.square),
    ...(board.arrows ?? []).flatMap((arrow) => [arrow.from, arrow.to]),
  ];
}

function lastMoveFits(board: BoardData, position: Chess): boolean {
  if (board.lastMove === undefined) {
    return true;
  }
  const [from, to] = board.lastMove.map(parseSquare);
  return (
    from !== undefined &&
    to !== undefined &&
    !position.board.occupied.has(from) &&
    position.board.getColor(to) === opposite(position.turn)
  );
}

export function drawnMarks(board: BoardData): readonly KeyMark[] {
  const shapes = new Set<KeyMark>((board.marks ?? []).map((mark) => mark.shape));
  return keyMarks.filter((mark) => (mark === "arrow" ? (board.arrows ?? []).length > 0 : shapes.has(mark)));
}

function keyProblems(board: BoardData): readonly string[] {
  const keyed = (board.key ?? []).map((entry) => entry.mark);
  const drawn = drawnMarks(board);
  return [
    ...drawn.filter((mark) => !keyed.includes(mark)).map((mark) => `draws ${mark} marks with no label in its key`),
    ...keyed.filter((mark) => !drawn.includes(mark)).map((mark) => `has a key label for ${mark}, which it does not draw`),
    ...keyed.filter((mark, at) => keyed.indexOf(mark) !== at).map((mark) => `labels ${mark} twice in its key`),
    ...((board.key ?? []).some((entry) => entry.label.trim() === "") ? ["has an empty key label"] : []),
  ];
}

export function boardDataProblems(board: BoardData): readonly string[] {
  const unknown = namedSquares(board).filter((square) => parseSquare(square) === undefined);
  const position = parseFen(board.fen).chain((setup) => Chess.fromSetup(setup));
  return [
    ...(position.isErr ? ["is not a legal position"] : []),
    ...unknown.map((square) => `names a square that does not exist: ${square}`),
    ...(position.isOk && unknown.length === 0 && !lastMoveFits(board, position.value)
      ? ["has a last move that does not lead to its position"]
      : []),
    ...keyProblems(board),
  ];
}

export function sideToMove(fen: string): string {
  const { turn } = parseFen(fen).unwrap();
  return turn === "white" ? "White" : "Black";
}
