import type { Color } from "chessops/types";
import type { PropsWithChildren, ReactNode } from "react";

const files = ["a", "b", "c", "d", "e", "f", "g", "h"] as const;
const ranks = ["8", "7", "6", "5", "4", "3", "2", "1"] as const;

const labelText = "text-[10px] leading-none text-muted-foreground tabular-nums select-none sm:text-xs";

export function frameLabels(orientation: Color): { readonly files: readonly string[]; readonly ranks: readonly string[] } {
  return orientation === "white"
    ? { files, ranks }
    : { files: files.toReversed(), ranks: ranks.toReversed() };
}

type BoardFrameProps = PropsWithChildren<{ readonly orientation: Color; readonly beside?: ReactNode }>;

export function BoardFrame({ orientation, beside, children }: BoardFrameProps) {
  const labels = frameLabels(orientation);
  return (
    <div className={`grid gap-x-1 ${beside === undefined ? "grid-cols-[auto_minmax(0,1fr)]" : "grid-cols-[auto_auto_minmax(0,1fr)]"}`}>
      {beside}
      <div aria-hidden="true" className={`flex flex-col ${labelText}`}>
        {labels.ranks.map((rank) => (
          <span key={rank} className="flex flex-1 items-center">
            {rank}
          </span>
        ))}
      </div>
      {children}
      <span className={beside === undefined ? undefined : "col-span-2"} />
      <div aria-hidden="true" className={`mt-1 flex ${labelText}`}>
        {labels.files.map((file) => (
          <span key={file} className="flex-1 text-center">
            {file}
          </span>
        ))}
      </div>
    </div>
  );
}
