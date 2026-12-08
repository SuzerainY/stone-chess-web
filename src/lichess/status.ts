import { isGameId } from "./game";
import { isObject, objectField, stringField } from "./json";

export type BotStatus =
  | { readonly kind: "offline" }
  | { readonly kind: "online" }
  | {
      readonly kind: "playing";
      readonly gameId: string;
      readonly timeControl: string | undefined;
      readonly standard: boolean;
    };

const offline: BotStatus = { kind: "offline" };
const online: BotStatus = { kind: "online" };

function isStandard(variant: string | undefined): boolean {
  return variant === undefined || variant === "standard";
}

export function decodeStatus(json: unknown, botId: string): BotStatus | undefined {
  const entry = Array.isArray(json) ? json.find((item) => isObject(item) && item["id"] === botId) : undefined;
  if (!isObject(entry)) {
    return Array.isArray(json) ? offline : undefined;
  }
  const playing = objectField(entry, "playing");
  const gameId = playing === undefined ? undefined : stringField(playing, "id");
  if (playing === undefined || !isGameId(gameId)) {
    return entry["online"] === true ? online : offline;
  }
  return {
    kind: "playing",
    gameId,
    timeControl: stringField(playing, "clock"),
    standard: isStandard(stringField(playing, "variant")),
  };
}
