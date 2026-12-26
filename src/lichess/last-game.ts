import { finishedStandardGame, type CurrentGame } from "./current-game";
import { isObject, parseJson, type JsonObject } from "./json";
import { appendChunk } from "./ndjson";

export type LastGameReading = Extract<CurrentGame, { readonly kind: "finished" | "skipped" }>;

const noUsableGame: LastGameReading = { kind: "skipped" };

export function exportedGames(text: string): readonly JsonObject[] | undefined {
  const games = appendChunk("", `${text}\n`).lines.map(parseJson);
  return games.every(isObject) ? games : undefined;
}

export function lastGameOf(games: readonly JsonObject[], botId: string): LastGameReading {
  const game = games.map((json) => finishedStandardGame(json, botId)).find((found) => found !== undefined);
  return game === undefined ? noUsableGame : { kind: "finished", game };
}

export function decodeLastGame(text: string, botId: string): LastGameReading | undefined {
  const games = exportedGames(text);
  return games === undefined ? undefined : lastGameOf(games, botId);
}
