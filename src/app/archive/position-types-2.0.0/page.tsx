import { PaperRoute, paperMetadata } from "@/components/archive/paper-route";

const slug = "position-types-2.0.0";

export const metadata = paperMetadata(slug);

export default function PositionTypes200Page() {
  return <PaperRoute slug={slug} />;
}
