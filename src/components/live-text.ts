import type { LichessContent } from "@/content/lichess";
import { opposite, type Player } from "@/lichess/game";
import type { Position } from "@/lichess/position";
import { resultOf, type GameResult } from "@/lichess/result";
import type { FinishedGame, LiveGame } from "@/lichess/shown-game";

type LiveCopy = LichessContent["live"];
type SpeechCopy = LiveCopy["speech"];

export function formatClock(seconds: number): string {
  const whole = Math.max(0, Math.floor(seconds));
  return `${Math.floor(whole / 60)}:${String(whole % 60).padStart(2, "0")}`;
}

export function visualRating(player: Player): string {
  return player.rating === undefined ? "" : `${player.rating}${player.provisional ? "?" : ""}`;
}

export function botVisualRating(player: Player): string {
  return player.provisional ? "" : visualRating(player);
}

export function headerLine(game: LiveGame, copy: LiveCopy): string {
  const parts = [copy.speeds[game.head.speed], game.timeControl, game.head.rated ? copy.rated : copy.casual];
  return parts.filter((part) => part !== undefined).join(" · ");
}

export function sides(game: LiveGame): { readonly bot: Player; readonly opponent: Player } {
  const { players, botColor } = game.head;
  return { bot: players[botColor], opponent: players[opposite[botColor]] };
}

function spokenName(player: Player): string {
  return player.title === undefined ? player.name : `${player.title} ${player.name}`;
}

function spokenRating(player: Player, speech: SpeechCopy): string {
  if (player.provisional) {
    return speech.provisional;
  }
  return player.rating === undefined ? speech.unrated : speech.rating(player.rating);
}

function openingSentence(position: Position, finished: boolean, speech: SpeechCopy): string {
  if (finished) {
    return speech.finishedGame;
  }
  return position.clocks === undefined ? speech.liveGame : speech.liveGameDelayed;
}

function moveSentence(position: Position, speech: SpeechCopy): string {
  const move = position.lastMove;
  if (move === undefined) {
    return speech.startingPosition;
  }
  const promotion = move.promotion === undefined ? "" : speech.promotion(move.promotion);
  return speech.lastMove(move.from, move.to, promotion);
}

function clocksSentence(game: LiveGame, speech: SpeechCopy): string | undefined {
  const clocks = game.position.clocks;
  if (clocks === undefined) {
    return undefined;
  }
  const { bot, opponent } = sides(game);
  const botColor = game.head.botColor;
  return speech.clocks(bot.name, formatClock(clocks[botColor]), opponent.name, formatClock(clocks[opposite[botColor]]));
}

export function boardLabel(game: LiveGame, finished: boolean, copy: LiveCopy): string {
  const { speech } = copy;
  const { bot, opponent } = sides(game);
  const sentences = [
    openingSentence(game.position, finished, speech),
    speech.players({
      bot: bot.name,
      botColor: copy.colors[game.head.botColor],
      botRating: spokenRating(bot, speech),
      opponent: spokenName(opponent),
      opponentRating: spokenRating(opponent, speech),
    }),
    moveSentence(game.position, speech),
    finished ? undefined : speech.toMove(copy.colors[game.position.turn]),
    clocksSentence(game, speech),
  ];
  return sentences.filter((sentence) => sentence !== undefined).join(" ");
}

export function playingAnnouncement(game: LiveGame, copy: LiveCopy): string {
  const { bot, opponent } = sides(game);
  return copy.speech.playing({
    bot: bot.name,
    rated: (game.head.rated ? copy.rated : copy.casual).toLowerCase(),
    speed: copy.speeds[game.head.speed].toLowerCase(),
    timeControl: game.timeControl,
    botColor: copy.colors[game.head.botColor],
    opponent: spokenName(opponent),
  });
}

export function gameResult(game: FinishedGame, copy: LiveCopy): GameResult {
  return resultOf(game.status, game.winner, game.head.botColor, copy.results);
}

export function resultLine(result: GameResult): string {
  return result.score === undefined ? result.sentence : `${result.score} · ${result.sentence}`;
}

export function endAnnouncement(game: FinishedGame, copy: LiveCopy): string {
  return copy.speech.gameOver(gameResult(game, copy).sentence);
}
