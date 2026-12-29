import type { MetadataRoute } from "next";

import { siteMap } from "@/archive/sitemap";
import { archivePapers } from "@/archive/published";
import { site } from "@/content/site";

export default function sitemap(): MetadataRoute.Sitemap {
  return siteMap(site.url, archivePapers());
}
