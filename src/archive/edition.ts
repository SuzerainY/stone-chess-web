import { type EditionSeries, type Paper, paperPath } from "./paper";
import { currentEdition } from "./works";

export function editionRedirect(papers: readonly Paper[], series: EditionSeries): Response {
  const current = currentEdition(papers, series);
  return current === undefined
    ? new Response(null, { status: 404 })
    : new Response(null, { status: 307, headers: { Location: paperPath(current) } });
}
