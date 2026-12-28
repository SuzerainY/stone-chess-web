import { PaperRoute, paperMetadata } from "@/components/archive/paper-route";

const slug = "label-depth-by-position";

export const metadata = paperMetadata(slug);

export default function LabelDepthByPositionPage() {
  return <PaperRoute slug={slug} />;
}
