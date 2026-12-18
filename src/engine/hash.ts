export const desktopHashMb = 64;
export const phoneHashMb = 16;

export function hashMbFor(coarsePointer: boolean): number {
  return coarsePointer ? phoneHashMb : desktopHashMb;
}
