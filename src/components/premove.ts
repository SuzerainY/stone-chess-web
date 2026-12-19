import type { Color } from "chessops/types";

export type PremoveAction = "play" | "cancel" | "keep";

export function premoveAction(
  shownPly: number | undefined,
  ply: number,
  turn: Color,
  movable: Color | undefined,
): PremoveAction {
  if (movable === undefined || shownPly === undefined || ply < shownPly) {
    return "cancel";
  }
  return ply === shownPly + 1 && turn === movable ? "play" : "keep";
}

export function clearsPremove(key: string, handled: boolean): boolean {
  return key === "Escape" && !handled;
}
