import type { MetadataRoute } from "next";

import { siteMap } from "@/archive/sitemap";
import { visiblePapers } from "@/archive/published";
import { site } from "@/content/site";

export default function sitemap(): MetadataRoute.Sitemap {
  return siteMap(site.url, visiblePapers());
}
