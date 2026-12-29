import type { Labels } from "@/archive/labels";
import type { PaperText, PaperTextPart } from "@/archive/paper";
import { MathView } from "@/components/archive/math-view";
import { SiteLink } from "@/components/site-link";

export type TextContext = {
  readonly labels: Labels;
  readonly citations: ReadonlyMap<string, number>;
};

const linkClass = "font-medium text-foreground underline underline-offset-4";

export const referenceAnchor = (id: string) => `ref-${id}`;

function Part({ part, context }: { part: Exclude<PaperTextPart, string>; context: TextContext }) {
  if ("code" in part) {
    const shown = <code className="rounded bg-muted px-1 py-0.5 font-mono text-[0.9em] text-foreground">{part.code}</code>;
    return "href" in part ? (
      <SiteLink href={part.href} className={linkClass}>
        {shown}
      </SiteLink>
    ) : (
      shown
    );
  }
  if ("href" in part) {
    return (
      <SiteLink href={part.href} className={linkClass}>
        {part.label}
      </SiteLink>
    );
  }
  if ("strong" in part) {
    return <strong className="font-semibold text-foreground">{part.strong}</strong>;
  }
  if ("cite" in part) {
    return (
      <SiteLink href={`#${referenceAnchor(part.cite)}`} className={linkClass}>
        [{context.citations.get(part.cite)}]
      </SiteLink>
    );
  }
  if ("ref" in part) {
    return (
      <SiteLink href={`#${part.ref}`} className={linkClass}>
        {context.labels.get(part.ref)}
      </SiteLink>
    );
  }
  if ("math" in part) {
    return <MathView node={part.math} />;
  }
  return <span className="tabular-nums">{part.figure}</span>;
}

export function PaperTextView({ text, context }: { text: PaperText; context: TextContext }) {
  return text.map((part, index) =>
    typeof part === "string" ? part : <Part key={index} part={part} context={context} />,
  );
}
