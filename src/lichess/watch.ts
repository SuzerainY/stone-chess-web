import { hasResult, type Color, type GameEnd, type GameHead, type ResultStatus } from "./game";
import type { Position } from "./position";
import type { BotStatus } from "./status";
import type { StreamLine } from "./stream-line";

export type Presence = BotStatus["kind"];

export type LiveGame = {
  readonly head: GameHead;
  readonly timeControl: string | undefined;
  readonly position: Position;
};

export type FinishedGame = LiveGame & {
  readonly status: ResultStatus;
  readonly winner: Color | undefined;
};

export type Board =
  | { readonly kind: "idle" }
  | { readonly kind: "elsewhere"; readonly gameId: string }
  | {
      readonly kind: "connecting";
      readonly gameId: string;
      readonly timeControl: string | undefined;
      readonly head: GameHead | undefined;
    }
  | { readonly kind: "live"; readonly game: LiveGame }
  | { readonly kind: "over"; readonly game: FinishedGame };

export type WatchState = {
  readonly presence: Presence | undefined;
  readonly board: Board;
  readonly finishedGameId: string | undefined;
};

export type WatchEvent =
  | { readonly type: "status"; readonly status: BotStatus }
  | { readonly type: "line"; readonly line: StreamLine }
  | { readonly type: "streamGone" }
  | { readonly type: "holdExpired" };

const idle: Board = { kind: "idle" };

export const initialWatchState: WatchState = { presence: undefined, board: idle, finishedGameId: undefined };

export function boardGameId(board: Board): string | undefined {
  switch (board.kind) {
    case "idle":
      return undefined;
    case "elsewhere":
    case "connecting":
      return board.gameId;
    case "live":
    case "over":
      return board.game.head.id;
  }
}

export function boardPly(board: Board): number {
  return board.kind === "live" || board.kind === "over" ? board.game.position.ply : -1;
}

export function wantsStream(board: Board): boolean {
  return board.kind === "connecting" || board.kind === "live";
}

type Playing = Extract<BotStatus, { kind: "playing" }>;

function boardFor(status: Playing): Board {
  return status.standard
    ? { kind: "connecting", gameId: status.gameId, timeControl: status.timeControl, head: undefined }
    : { kind: "elsewhere", gameId: status.gameId };
}

function onStatus(board: Board, status: BotStatus, finishedGameId: string | undefined): Board {
  if (status.kind !== "playing" || status.gameId === finishedGameId) {
    return board.kind === "over" ? board : idle;
  }
  return boardGameId(board) === status.gameId ? board : boardFor(status);
}

function onHead(board: Board, head: GameHead): Board {
  return board.kind === "connecting" && board.gameId === head.id ? { ...board, head } : board;
}

function onPosition(board: Board, position: Position): Board {
  if (board.kind === "connecting" && board.head !== undefined) {
    return { kind: "live", game: { head: board.head, timeControl: board.timeControl, position } };
  }
  if (board.kind === "live" && position.ply >= board.game.position.ply) {
    return { kind: "live", game: { ...board.game, position } };
  }
  return board;
}

function onEnd(board: Board, end: GameEnd): Board {
  if (board.kind !== "live" || board.game.head.id !== end.id) {
    return board.kind === "connecting" && board.gameId === end.id ? idle : board;
  }
  const { status, winner } = end;
  return hasResult(status) ? { kind: "over", game: { ...board.game, status, winner } } : idle;
}

function onLine(board: Board, line: StreamLine): Board {
  switch (line.kind) {
    case "head":
      return onHead(board, line.head);
    case "position":
      return onPosition(board, line.position);
    case "end":
      return onEnd(board, line.end);
    case "flush":
      return board;
  }
}

function finishedGameIdAfter(state: WatchState, line: StreamLine): string | undefined {
  return line.kind === "end" && line.end.id === boardGameId(state.board) ? line.end.id : state.finishedGameId;
}

function onStreamGone(board: Board): Board {
  return wantsStream(board) ? idle : board;
}

function onHoldExpired(board: Board): Board {
  return board.kind === "over" ? idle : board;
}

export function reduceWatch(state: WatchState, event: WatchEvent): WatchState {
  switch (event.type) {
    case "status":
      return { ...state, presence: event.status.kind, board: onStatus(state.board, event.status, state.finishedGameId) };
    case "line":
      return { ...state, board: onLine(state.board, event.line), finishedGameId: finishedGameIdAfter(state, event.line) };
    case "streamGone":
      return { ...state, board: onStreamGone(state.board) };
    case "holdExpired":
      return { ...state, board: onHoldExpired(state.board) };
  }
}
