import { INITIAL_FEN } from "chessops/fen";

import { lineMoves, lineText } from "@/analyze/line-text";
import type { PlayContent } from "@/content/play";
import { site, type ExternalHref } from "@/content/site";
import { stoneVersion } from "@/engine/pin";
import { mainLinePgn, treePgn, type PgnHeaders } from "@/game/pgn";
import { endAt, linesAfter } from "@/game/tree";

import { lineOf, startFen, type GameEnd, type PlayGame } from "./game";
import { levelStrengths, nodeLimit, type LevelId } from "./levels";
import { resultToken } from "./result-text";
import { controls, pgnTimeControl } from "./time-control";

type PgnCopy = PlayContent["pgn"];

const lichessAnalysisPrefix = "https://lichess.org/analysis/pgn/";

function twoDigits(value: number): string {
  return String(value).padStart(2, "0");
}

export function pgnDate(ms: number): string {
  const date = new Date(ms);
  return `${date.getUTCFullYear()}.${twoDigits(date.getUTCMonth() + 1)}.${twoDigits(date.getUTCDate())}`;
}

function setupHeaders(game: PlayGame): PgnHeaders {
  const fen = startFen(game);
  return fen === INITIAL_FEN
    ? []
    : [
        ["SetUp", "1"],
        ["FEN", fen],
      ];
}

function playerHeaders(game: PlayGame, copy: PgnCopy): PgnHeaders {
  const stone = copy.stoneName(stoneVersion);
  const stoneWhite = game.settings.stoneColor === "white";
  return [
    ["White", stoneWhite ? stone : copy.visitorName],
    ["Black", stoneWhite ? copy.visitorName : stone],
  ];
}

function termination(end: GameEnd | undefined): string {
  if (end === undefined) {
    return "Unterminated";
  }
  return end.reason === "timeout" && end.winner !== undefined ? "Time forfeit" : "Normal";
}

export function pgnEvent(level: LevelId, levelLabel: string, copy: PgnCopy): string {
  return copy.event(levelLabel, nodeLimit(levelStrengths[level]));
}

function takenBackAtEnd(game: PlayGame, copy: PgnCopy): readonly string[] {
  const position = lineOf(game).current;
  const lines = linesAfter(game.tree, game.path).map((nodes) =>
    lineText(
      lineMoves(
        position,
        nodes.map((node) => node.move),
      ),
    ),
  );
  return lines.length === 0 ? [] : [copy.takenBackAtEnd(lines)];
}

export function playPgn(game: PlayGame, levelLabel: string, copy: PgnCopy): string {
  const headers: PgnHeaders = [
    ["Event", pgnEvent(game.settings.level, levelLabel, copy)],
    ["Site", `${site.url}/play`],
    ["Date", pgnDate(game.startedAt)],
    ["Round", "-"],
    ...playerHeaders(game, copy),
    ["Result", game.end === undefined ? "*" : resultToken(game.end.winner)],
    ["TimeControl", pgnTimeControl(controls[game.settings.control])],
    ["Termination", termination(game.end)],
    ...setupHeaders(game),
  ];
  return treePgn(endAt(game.tree, game.path), headers, copy.takenBack, takenBackAtEnd(game, copy));
}

export function lichessAnalysisUrl(game: PlayGame): ExternalHref {
  const pgn = mainLinePgn(endAt(game.tree, game.path), setupHeaders(game)).trim().replaceAll(" ", "_");
  return `${lichessAnalysisPrefix}${encodeURIComponent(pgn)}`;
}
