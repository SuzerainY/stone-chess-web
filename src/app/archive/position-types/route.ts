import { editionRedirect } from "@/archive/edition";
import { papers } from "@/content/archive";

export function GET() {
  return editionRedirect(papers, "position-types");
}
