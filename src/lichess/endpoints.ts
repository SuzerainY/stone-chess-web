import type { ExternalHref } from "@/content/site";

import type { Color } from "./game";

const origin = "https://lichess.org";

export function userUrl(username: string): string {
  return `${origin}/api/user/${encodeURIComponent(username)}`;
}

export function statusUrl(username: string): string {
  return `${origin}/api/users/status?ids=${encodeURIComponent(username)}&withGameMetas=true`;
}

export function currentGameUrl(username: string): string {
  return `${origin}/api/user/${encodeURIComponent(username)}/current-game?moves=true&tags=false&clocks=true&evals=false&opening=true&lastFen=true`;
}

export function gameStreamUrl(gameId: string): string {
  return `${origin}/api/stream/game/${gameId}`;
}

const colorPath: Readonly<Record<Color, string>> = { white: "", black: "/black" };

export function gamePageUrl(gameId: string, orientation: Color): ExternalHref {
  return `${origin}/${gameId}${colorPath[orientation]}`;
}
