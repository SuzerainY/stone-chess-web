const desktopSearchMs = 60_000;
const phoneSearchMs = 20_000;

export function searchMsFor(coarsePointer: boolean): number {
  return coarsePointer ? phoneSearchMs : desktopSearchMs;
}
