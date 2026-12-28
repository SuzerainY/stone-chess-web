import { lastUpdated, paperPath, type Paper } from "./paper";

export type SiteMapEntry = { readonly url: string; readonly lastModified?: string };

const fixedRoutes = ["", "/play"] as const;

export function siteMap(siteUrl: string, papers: readonly Paper[]): SiteMapEntry[] {
  const archive =
    papers.length === 0
      ? []
      : [
          { url: `${siteUrl}/archive`, lastModified: papers.map(lastUpdated).toSorted().at(-1) },
          ...papers.map((paper) => ({ url: `${siteUrl}${paperPath(paper)}`, lastModified: lastUpdated(paper) })),
        ];
  return [...fixedRoutes.map((route) => ({ url: `${siteUrl}${route}` })), ...archive];
}
