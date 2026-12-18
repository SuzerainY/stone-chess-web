export const desktopHashMb = 64;
export const phoneHashMb = 16;
export const browserMoveOverheadMs = 250;

export function hashMbFor(coarsePointer: boolean): number {
  return coarsePointer ? phoneHashMb : desktopHashMb;
}

export function startupCommands(hashMb: number): readonly string[] {
  return [`setoption name Hash value ${hashMb}`, `setoption name Move Overhead value ${browserMoveOverheadMs}`];
}
