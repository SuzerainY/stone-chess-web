import { SiteLink } from "@/components/site-link";
import type { RichText as RichTextContent } from "@/content/site";

export function RichText({ content }: { content: RichTextContent }) {
  return content.map((part) =>
    typeof part === "string" ? (
      part
    ) : (
      <SiteLink key={part.label} href={part.href} className="font-medium text-foreground underline underline-offset-4">
        {part.label}
      </SiteLink>
    ),
  );
}
