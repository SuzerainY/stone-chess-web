import type { Color } from "chessops/types";
import type { PropsWithChildren } from "react";

const files = ["a", "b", "c", "d", "e", "f", "g", "h"] as const;
const ranks = ["8", "7", "6", "5", "4", "3", "2", "1"] as const;

const labelText = "text-[10px] leading-none text-muted-foreground tabular-nums select-none sm:text-xs";

export function frameLabels(orientation: Color): { readonly files: readonly string[]; readonly ranks: readonly string[] } {
  return orientation === "white"
    ? { files, ranks }
    : { files: files.toReversed(), ranks: ranks.toReversed() };
}

export function BoardFrame({ orientation, children }: PropsWithChildren<{ orientation: Color }>) {
  const labels = frameLabels(orientation);
  return (
    <div className="grid grid-cols-[auto_minmax(0,1fr)] gap-x-1">
      <div aria-hidden="true" className={`flex flex-col ${labelText}`}>
        {labels.ranks.map((rank) => (
          <span key={rank} className="flex flex-1 items-center">
            {rank}
          </span>
        ))}
      </div>
      {children}
      <span />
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
