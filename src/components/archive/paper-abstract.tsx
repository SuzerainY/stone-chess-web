import type { TextContext } from "@/archive/labels";
import type { Paper } from "@/archive/paper";
import { PaperTextView } from "@/components/archive/paper-text";
import { archiveContent } from "@/content/archive";

function StatusNotice({ paper }: { paper: Paper }) {
  const notice = archiveContent.statusNotices[paper.status];
  return notice === undefined ? null : (
    <p role="note" className="mt-3 font-medium">
      {notice}
    </p>
  );
}

export function PaperAbstract({ paper, context }: { paper: Paper; context: TextContext }) {
  return (
    <>
      <StatusNotice paper={paper} />
      <p className="mt-3 leading-7">
        <PaperTextView text={paper.abstract} context={context} />
      </p>
      {paper.findings.length === 0 ? null : (
        <ol className="mt-4 list-decimal space-y-2 pl-6 leading-7">
          {paper.findings.map((finding, index) => (
            <li key={index}>
              <PaperTextView text={finding} context={context} />
            </li>
          ))}
        </ol>
      )}
      {paper.outlook === undefined ? null : (
        <p className="mt-4 leading-7">
          <PaperTextView text={paper.outlook} context={context} />
        </p>
      )}
    </>
  );
}
