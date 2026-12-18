export const resignConfirmDelayMs = 500;

export function resignConfirmArmed(shownAtMs: number, nowMs: number): boolean {
  return nowMs - shownAtMs >= resignConfirmDelayMs;
}
