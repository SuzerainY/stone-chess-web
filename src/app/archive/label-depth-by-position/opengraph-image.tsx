import { paperImage, paperImageAlt, paperImageSize } from "@/components/archive/paper-image";

const slug = "label-depth-by-position";

export const alt = paperImageAlt(slug);
export const size = paperImageSize;
export const contentType = "image/png";

export default function LabelDepthByPositionImage() {
  return paperImage(slug);
}
