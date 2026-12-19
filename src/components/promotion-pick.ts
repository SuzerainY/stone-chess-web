import type { SquareName } from "chessops/types";

import type { PromotionRole } from "@/game/moves";

export type PromotionPick =
  | { readonly kind: "none" }
  | { readonly kind: "picking"; readonly from: SquareName; readonly to: SquareName; readonly premove: boolean }
  | { readonly kind: "held"; readonly from: SquareName; readonly to: SquareName; readonly role: PromotionRole };

export type BoardMoveStep =
  | { readonly kind: "play"; readonly role: PromotionRole | undefined }
  | { readonly kind: "pick"; readonly pick: PromotionPick };

export const noPick: PromotionPick = { kind: "none" };

export function premoveSet(from: SquareName, to: SquareName, promotes: boolean): PromotionPick {
  return promotes ? { kind: "picking", from, to, premove: true } : noPick;
}

function isForPremove(pick: PromotionPick): boolean {
  return pick.kind === "held" || (pick.kind === "picking" && pick.premove);
}

export function premoveCleared(pick: PromotionPick): PromotionPick {
  return isForPremove(pick) ? noPick : pick;
}

export function picked(pick: PromotionPick, role: PromotionRole): PromotionPick {
  return pick.kind === "picking" && pick.premove ? { kind: "held", from: pick.from, to: pick.to, role } : noPick;
}

function heldRole(pick: PromotionPick, from: SquareName, to: SquareName): PromotionRole | undefined {
  return pick.kind === "held" && pick.from === from && pick.to === to ? pick.role : undefined;
}

export function boardMoveStep(pick: PromotionPick, from: SquareName, to: SquareName, promotes: boolean): BoardMoveStep {
  const role = heldRole(pick, from, to);
  if (!promotes || role !== undefined) {
    return { kind: "play", role };
  }
  return { kind: "pick", pick: { kind: "picking", from, to, premove: false } };
}
