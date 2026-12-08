export function animatesMove(shownPly: number | undefined, nextPly: number, reducedMotion: boolean): boolean {
  return !reducedMotion && shownPly !== undefined && nextPly === shownPly + 1;
}
