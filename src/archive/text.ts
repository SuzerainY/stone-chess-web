import type { InlineCode, Link } from "@/content/site";

import type { MathNode } from "./math";
import type { Cite, CodeLink, EvidenceRef, InlineMath, PaperText, PaperTextPart, QuotedFigure, Ref, Strong } from "./paper";

export function text(strings: TemplateStringsArray, ...parts: readonly PaperTextPart[]): PaperText {
  return strings.flatMap((literal, index) => [literal, ...parts.slice(index, index + 1)]).filter((part) => part !== "");
}

export const strong = (value: string): Strong => ({ strong: value });

export const code = (value: string): InlineCode => ({ code: value });

const engineRepository = "https://github.com/SuzerainY/stone-chess-go";

export const commit = (sha: string, shown = sha): CodeLink => ({ code: shown, href: `${engineRepository}/commit/${sha}` });

export const release = (tag: string): CodeLink => ({ code: tag, href: `${engineRepository}/releases/tag/${tag}` });

export const pullRequest = (number: number): Link => ({
  label: `#${number}`,
  href: `${engineRepository}/pull/${number}`,
});

export const see = (id: string): Ref => ({ ref: id });

export const cite = (id: string): Cite => ({ cite: id });

export const math = (node: MathNode): InlineMath => ({ math: node });

export const quoting =
  (source: EvidenceRef) =>
  (figure: string): QuotedFigure => ({ figure, source });
