import type { Paper } from "@/archive/paper";
import { Badge } from "@/components/ui/badge";
import { archiveContent } from "@/content/archive";

export function StatusBadge({ paper }: { paper: Paper }) {
  return archiveContent.statusNotices[paper.status] === undefined ? null : (
    <Badge variant="outline">{archiveContent.statusLabels[paper.status]}</Badge>
  );
}
