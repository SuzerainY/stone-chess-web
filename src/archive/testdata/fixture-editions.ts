import { editionSlug, type DraftPaper, type Edition, type IsoDate, type PublishedPaper } from "../paper";
import { fixtureDraft, fixturePaper } from "./fixture-paper";

const edition = (version: string): Edition => ({ series: "position-types", version });

export function fixtureEdition(version: string, published: IsoDate = "2026-12-29"): PublishedPaper & { readonly edition: Edition } {
  return {
    ...fixturePaper,
    slug: editionSlug(edition(version)),
    edition: edition(version),
    published,
    revisions: [{ date: published, summary: "First version." }],
  };
}

export function fixtureDraftEdition(version: string): DraftPaper & { readonly edition: Edition } {
  return { ...fixtureDraft, slug: editionSlug(edition(version)), edition: edition(version) };
}
