import { visiblePapers } from "@/archive/published";
import { RichText } from "@/components/rich-text";
import { SiteLink } from "@/components/site-link";
import { archiveContent } from "@/content/archive";
import { site, type Link } from "@/content/site";

function homeLinks(): readonly Link[] {
  const archive = visiblePapers().length > 0 ? [archiveContent.link] : [];
  return [site.links.download, site.links.github, site.links.lichess, ...archive];
}

export function SiteFooter({ links = homeLinks() }: { links?: readonly Link[] }) {
  return (
    <footer className="border-t print:hidden">
      <div className="mx-auto flex max-w-5xl flex-col gap-2 px-6 py-5 text-sm text-muted-foreground sm:flex-row sm:items-center sm:justify-between">
        <div className="space-y-1">
          <p>
            {site.name}. {site.footer.licence}
          </p>
          <p>
            <RichText content={site.footer.boardCredit} />
          </p>
        </div>
        <ul className="flex flex-wrap gap-x-6 gap-y-2">
          {links.map((link) => (
            <li key={link.href}>
              <SiteLink href={link.href} className="hover:text-foreground">
                {link.label}
              </SiteLink>
            </li>
          ))}
        </ul>
      </div>
    </footer>
  );
}
