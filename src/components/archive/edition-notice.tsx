import { paperPath } from "@/archive/paper";
import type { Supersession } from "@/archive/works";
import { SiteLink } from "@/components/site-link";
import { archiveContent } from "@/content/archive";

function Notice({ shown, newest }: Supersession) {
  const { lead, text, link } = archiveContent.newerEdition(shown.edition, newest.edition);
  return (
    <div role="note" className="mb-8 rounded-xl border bg-muted/40 p-4 text-sm leading-6 print:hidden">
      <p>
        <strong className="font-semibold">{lead}</strong> {text}
      </p>
      <p className="mt-2">
        <SiteLink href={paperPath(newest)} className="font-medium underline underline-offset-4">
          {link}
        </SiteLink>
      </p>
    </div>
  );
}

export function EditionNotice({ supersession }: { supersession: Supersession | undefined }) {
  return supersession === undefined ? null : <Notice {...supersession} />;
}
