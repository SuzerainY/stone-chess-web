import { paperImage, paperImageAlt, paperImageSize } from "@/components/archive/paper-image";

const slug = "position-types-2.0.0";

export const alt = paperImageAlt(slug);
export const size = paperImageSize;
export const contentType = "image/png";

export default function PositionTypes200Image() {
  return paperImage(slug);
}
