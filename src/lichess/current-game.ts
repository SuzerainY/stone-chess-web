import { isGameId } from "./game";
import { isKeyOf, isObject, numberField, objectField, stringField, type JsonObject } from "./json";
import { online, type BotStatus } from "./status";

const ongoingStatuses: Readonly<Record<"created" | "started", true>> = { created: true, started: true };

const fractionalMinutes: Readonly<Record<number, string>> = { 15: "¼", 30: "½", 45: "¾" };

function timeControlOf(clock: JsonObject | undefined): string | undefined {
  const initial = clock === undefined ? undefined : numberField(clock, "initial");
  const increment = clock === undefined ? undefined : numberField(clock, "increment");
  if (initial === undefined || increment === undefined) {
    return undefined;
  }
  return `${fractionalMinutes[initial] ?? String(initial / 60)}+${increment}`;
}

export function decodeCurrentGame(json: unknown): BotStatus | undefined {
  const game = isObject(json) ? json : undefined;
  const id = game === undefined ? undefined : stringField(game, "id");
  const status = game === undefined ? undefined : stringField(game, "status");
  if (game === undefined || !isGameId(id) || status === undefined) {
    return undefined;
  }
  if (!isKeyOf(ongoingStatuses, status)) {
    return online;
  }
  return {
    kind: "playing",
    gameId: id,
    timeControl: timeControlOf(objectField(game, "clock")),
    standard: stringField(game, "variant") === "standard",
  };
}
