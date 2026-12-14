import { isGameId } from "./game";
import { isObject, objectField, stringField } from "./json";

export type PlayingStatus = {
  readonly kind: "playing";
  readonly gameId: string;
  readonly timeControl: string | undefined;
  readonly standard: boolean;
};

export type BotStatus = { readonly kind: "offline" } | { readonly kind: "online" } | PlayingStatus;

export type StatusReading = BotStatus | { readonly kind: "playingUnidentified" };

const offline: BotStatus = { kind: "offline" };
export const online: BotStatus = { kind: "online" };
const playingUnidentified: StatusReading = { kind: "playingUnidentified" };

function isStandard(variant: string | undefined): boolean {
  return variant === undefined || variant === "standard";
}

export function decodeStatus(json: unknown, botId: string): StatusReading | undefined {
  const entry = Array.isArray(json) ? json.find((item) => isObject(item) && item["id"] === botId) : undefined;
  if (!isObject(entry)) {
    return Array.isArray(json) ? offline : undefined;
  }
  const playing = objectField(entry, "playing");
  const gameId = playing === undefined ? undefined : stringField(playing, "id");
  if (entry["playing"] === true) {
    return playingUnidentified;
  }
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
