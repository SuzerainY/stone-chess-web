import type { ExternalHref } from "@/content/site";

import type { Color } from "./game";

const origin = "https://lichess.org";
const exportFields = "moves=true&tags=false&clocks=true&evals=false&opening=true&lastFen=true";

export const jsonType = "application/json";
export const ndjsonType = "application/x-ndjson";
export const lastGamesScanned = 10;

export function userUrl(username: string): string {
  return `${origin}/api/user/${encodeURIComponent(username)}`;
}

export function statusUrl(username: string): string {
  return `${origin}/api/users/status?ids=${encodeURIComponent(username)}&withGameMetas=true`;
}

export function currentGameUrl(username: string): string {
  return `${origin}/api/user/${encodeURIComponent(username)}/current-game?${exportFields}`;
}

export function lastGamesUrl(username: string): string {
  return `${origin}/api/games/user/${encodeURIComponent(username)}?max=${lastGamesScanned}&${exportFields}`;
}

export function gameStreamUrl(gameId: string): string {
  return `${origin}/api/stream/game/${gameId}`;
}

const colorPath: Readonly<Record<Color, string>> = { white: "", black: "/black" };

export function gamePageUrl(gameId: string, orientation: Color): ExternalHref {
  return `${origin}/${gameId}${colorPath[orientation]}`;
}
