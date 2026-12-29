import { lastUpdated, paperPath, type Paper } from "./paper";

export type SiteMapEntry = { readonly url: string; readonly lastModified?: string };

const fixedRoutes = ["", "/play"] as const;

export function siteMap(siteUrl: string, papers: readonly Paper[]): SiteMapEntry[] {
  return [
    ...fixedRoutes.map((route) => ({ url: `${siteUrl}${route}` })),
    { url: `${siteUrl}/archive`, lastModified: papers.map(lastUpdated).toSorted().at(-1) },
    ...papers.map((paper) => ({ url: `${siteUrl}${paperPath(paper)}`, lastModified: lastUpdated(paper) })),
  ];
}
