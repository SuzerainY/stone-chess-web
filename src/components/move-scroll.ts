const roomBelowList = 4;

type Hidden = { readonly above: number; readonly below: number };

function hiddenParts(list: HTMLElement, move: HTMLElement): Hidden {
  const [frame, shown] = [list.getBoundingClientRect(), move.getBoundingClientRect()];
  const room = Number.parseFloat(list.style.paddingBottom) || 0;
  return { above: Math.max(0, frame.top - shown.top), below: Math.max(0, shown.bottom - (frame.bottom - room)) };
}

export function showMove(list: HTMLElement, move: HTMLElement | null) {
  if (move === null) {
    list.scrollTop = 0;
    return;
  }
  const { above, below } = hiddenParts(list, move);
  list.scrollTop += below - above;
}

export function keepClearOf(controls: HTMLElement, list: HTMLElement) {
  const move = list.querySelector<HTMLElement>("[aria-current=step]");
  const hidden = move === null ? undefined : hiddenParts(list, move);
  const covered = list.getBoundingClientRect().bottom - controls.getBoundingClientRect().top;
  list.style.paddingBottom = `${Math.max(0, covered) + roomBelowList}px`;
  if (hidden?.above === 0 && hidden.below === 0) {
    showMove(list, move);
  }
}
