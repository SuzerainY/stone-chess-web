export type SplitLines = {
  readonly lines: readonly string[];
  readonly rest: string;
};

export function appendChunk(rest: string, chunk: string): SplitLines {
  const parts = (rest + chunk).split("\n");
  const tail = parts.pop() ?? "";
  return {
    lines: parts.map((part) => part.trim()).filter((part) => part !== ""),
    rest: tail,
  };
}
