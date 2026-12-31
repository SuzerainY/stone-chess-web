import { type EditionSeries, latestEdition, type Paper, paperPath } from "./paper";

export function editionRedirect(papers: readonly Paper[], series: EditionSeries): Response {
  const latest = latestEdition(papers, series);
  return latest === undefined
    ? new Response(null, { status: 404 })
    : new Response(null, { status: 307, headers: { Location: paperPath(latest) } });
}
