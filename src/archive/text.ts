import type { InlineCode } from "@/content/site";

import type { MathNode } from "./math";
import type { Cite, EvidenceRef, InlineMath, PaperText, PaperTextPart, QuotedFigure, Ref, Strong } from "./paper";

export function text(strings: TemplateStringsArray, ...parts: readonly PaperTextPart[]): PaperText {
  return strings.flatMap((literal, index) => [literal, ...parts.slice(index, index + 1)]).filter((part) => part !== "");
}

export const strong = (value: string): Strong => ({ strong: value });

export const code = (value: string): InlineCode => ({ code: value });

export const see = (id: string): Ref => ({ ref: id });

export const cite = (id: string): Cite => ({ cite: id });

export const math = (node: MathNode): InlineMath => ({ math: node });

export const quoting =
  (source: EvidenceRef) =>
  (figure: string): QuotedFigure => ({ figure, source });
