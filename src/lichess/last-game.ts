import { finishedStandardGame, type CurrentGame } from "./current-game";
import { isObject, parseJson } from "./json";
import { appendChunk } from "./ndjson";

export type LastGameReading = Extract<CurrentGame, { readonly kind: "finished" | "skipped" }>;

const noUsableGame: LastGameReading = { kind: "skipped" };

export function decodeLastGame(text: string, botId: string): LastGameReading | undefined {
  const games = appendChunk("", `${text}\n`).lines.map(parseJson);
  if (!games.every(isObject)) {
    return undefined;
  }
  const game = games.map((json) => finishedStandardGame(json, botId)).find((found) => found !== undefined);
  return game === undefined ? noUsableGame : { kind: "finished", game };
}
