import { SiteLink } from "@/components/site-link";
import type { InlineCode, Link, RichText as RichTextContent } from "@/content/site";

function isCode(part: Link | InlineCode): part is InlineCode {
  return "code" in part;
}

function CodePart({ code }: InlineCode) {
  return <code className="rounded bg-muted px-1 py-0.5 font-mono text-[0.9em] text-foreground">{code}</code>;
}

function LinkPart({ label, href, ariaLabel }: Link) {
  return (
    <SiteLink href={href} aria-label={ariaLabel} className="font-medium text-foreground underline underline-offset-4">
      {label}
    </SiteLink>
  );
}

export function RichText({ content }: { content: RichTextContent }) {
  return content.map((part) => {
    if (typeof part === "string") {
      return part;
    }
    return isCode(part) ? <CodePart key={part.code} {...part} /> : <LinkPart key={part.label} {...part} />;
  });
}
