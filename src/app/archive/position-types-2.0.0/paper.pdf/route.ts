import { pdfResponse } from "@/archive/paper-pdf";

const slug = "position-types-2.0.0";

export function GET() {
  return pdfResponse(slug);
}
