import type { CurrentGame } from "./current-game";
import { hasResult, type GameEnd, type GameHead } from "./game";
import type { Opening } from "./opening";
import type { Position } from "./position";
import type { FinishedGame, LiveGame } from "./shown-game";
import type { BotStatus, PlayingStatus } from "./status";
import type { StreamLine } from "./stream-line";

export type Presence = BotStatus["kind"];

export type Board =
  | { readonly kind: "idle" }
  | { readonly kind: "elsewhere"; readonly gameId: string }
  | {
      readonly kind: "connecting";
      readonly gameId: string;
      readonly timeControl: string | undefined;
      readonly head: GameHead | undefined;
      readonly opening: Opening | undefined;
    }
  | { readonly kind: "live"; readonly game: LiveGame };

export type WatchState = {
  readonly presence: Presence | undefined;
  readonly board: Board;
  readonly lastGame: FinishedGame | undefined;
  readonly finishedGameId: string | undefined;
};

export type WatchEvent =
  | { readonly type: "status"; readonly status: BotStatus }
  | { readonly type: "currentGame"; readonly game: CurrentGame }
  | { readonly type: "line"; readonly line: StreamLine }
  | { readonly type: "streamGone" };

export type ShownGame =
  | { readonly kind: "live"; readonly game: LiveGame }
  | { readonly kind: "last"; readonly game: FinishedGame }
  | { readonly kind: "none" };

export type CardView = {
  readonly presence: Presence | undefined;
  readonly shown: ShownGame;
  readonly elsewhereGameId: string | undefined;
};

export const firstShownPly = 1;

const idle: Board = { kind: "idle" };

export function watchStateFrom(lastGame: FinishedGame | undefined): WatchState {
  return { presence: undefined, board: idle, lastGame, finishedGameId: undefined };
}

export function boardGameId(board: Board): string | undefined {
  switch (board.kind) {
    case "idle":
      return undefined;
    case "elsewhere":
    case "connecting":
      return board.gameId;
    case "live":
      return board.game.head.id;
  }
}

export function boardPly(board: Board): number {
  return board.kind === "live" ? board.game.position.ply : -1;
}

export function wantsStream(board: Board): boolean {
  return board.kind === "connecting" || board.kind === "live";
}

export function shownGame(state: WatchState): ShownGame {
  if (state.board.kind === "live" && state.board.game.position.ply >= firstShownPly) {
    return { kind: "live", game: state.board.game };
  }
  return state.lastGame === undefined ? { kind: "none" } : { kind: "last", game: state.lastGame };
}

export function wantsCurrentGame(state: WatchState, status: BotStatus, lastGameChecked: boolean): boolean {
  if (status.kind !== "playing") {
    return !lastGameChecked;
  }
  return status.standard && status.gameId !== state.finishedGameId && status.gameId !== boardGameId(state.board);
}

function boardFor(status: PlayingStatus): Board {
  return status.standard
    ? { kind: "connecting", gameId: status.gameId, timeControl: status.timeControl, head: undefined, opening: undefined }
    : { kind: "elsewhere", gameId: status.gameId };
}

const presenceAfterGame: Readonly<Record<Presence, Presence>> = { playing: "online", online: "online", offline: "offline" };

function elsewhereGameId(board: Board): string | undefined {
  return board.kind === "elsewhere" ? board.gameId : undefined;
}

function shownPresence(presence: Presence | undefined, gameOnCard: boolean): Presence | undefined {
  return presence === undefined || gameOnCard ? presence : presenceAfterGame[presence];
}

export function cardView(state: WatchState): CardView {
  const shown = shownGame(state);
  const elsewhere = elsewhereGameId(state.board);
  const gameOnCard = shown.kind === "live" || elsewhere !== undefined;
  return { presence: shownPresence(state.presence, gameOnCard), shown, elsewhereGameId: elsewhere };
}

function presenceOf(status: BotStatus, finishedGameId: string | undefined): Presence {
  return status.kind === "playing" && status.gameId === finishedGameId ? presenceAfterGame.playing : status.kind;
}

function onStatus(board: Board, status: BotStatus, finishedGameId: string | undefined): Board {
  if (status.kind !== "playing" || status.gameId === finishedGameId) {
    return idle;
  }
  return boardGameId(board) === status.gameId ? board : boardFor(status);
}

function withOpening(board: Board, gameId: string, opening: Opening | undefined): Board {
  if (board.kind === "connecting" && board.gameId === gameId) {
    return { ...board, opening };
  }
  return board.kind === "live" && board.game.head.id === gameId ? { kind: "live", game: { ...board.game, opening } } : board;
}

function onCurrentGame(state: WatchState, game: CurrentGame): WatchState {
  switch (game.kind) {
    case "ongoing":
      return { ...state, board: withOpening(state.board, game.status.gameId, game.opening) };
    case "finished":
      return { ...state, lastGame: game.game };
    case "skipped":
      return state;
  }
}

function onHead(board: Board, head: GameHead): Board {
  return board.kind === "connecting" && board.gameId === head.id ? { ...board, head } : board;
}

function onPosition(board: Board, position: Position): Board {
  if (board.kind === "connecting" && board.head !== undefined) {
    const { head, timeControl, opening } = board;
    return { kind: "live", game: { head, timeControl, position, opening } };
  }
  if (board.kind === "live" && position.ply >= board.game.position.ply) {
    return { kind: "live", game: { ...board.game, position } };
  }
  return board;
}

function finishedGameOf(board: Board, end: GameEnd): FinishedGame | undefined {
  const { status, winner } = end;
  return board.kind === "live" && hasResult(status) ? { ...board.game, status, winner } : undefined;
}

function onEnd(state: WatchState, end: GameEnd): WatchState {
  if (!wantsStream(state.board) || boardGameId(state.board) !== end.id) {
    return state;
  }
  const lastGame = finishedGameOf(state.board, end) ?? state.lastGame;
  const presence = state.presence === undefined ? undefined : presenceAfterGame[state.presence];
  return { ...state, presence, board: idle, lastGame, finishedGameId: end.id };
}

function onLine(state: WatchState, line: StreamLine): WatchState {
  switch (line.kind) {
    case "head":
      return { ...state, board: onHead(state.board, line.head) };
    case "position":
      return { ...state, board: onPosition(state.board, line.position) };
    case "end":
      return onEnd(state, line.end);
    case "flush":
      return state;
  }
}

function onStreamGone(board: Board): Board {
  return wantsStream(board) ? idle : board;
}

export function reduceWatch(state: WatchState, event: WatchEvent): WatchState {
  switch (event.type) {
    case "status":
      return {
        ...state,
        presence: presenceOf(event.status, state.finishedGameId),
        board: onStatus(state.board, event.status, state.finishedGameId),
      };
    case "currentGame":
      return onCurrentGame(state, event.game);
    case "line":
      return onLine(state, event.line);
    case "streamGone":
      return { ...state, board: onStreamGone(state.board) };
  }
}
