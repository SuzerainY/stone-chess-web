import { pdfResponse } from "@/archive/paper-pdf";

const slug = "label-depth-by-position";

export function GET() {
  return pdfResponse(slug);
}
