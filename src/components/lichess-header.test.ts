import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, test } from "vitest";

import { LichessHeader } from "@/components/lichess-header";
import { lichessContent } from "@/content/lichess";
import { profileUnavailable, type ProfileResult } from "@/lichess/profile";
import type { Presence } from "@/lichess/watch";

const heading = lichessContent.live.heading;
const profiles: Readonly<Record<string, ProfileResult>> = {
  rated: { ok: true, profile: { perfs: { blitz: { rating: 1893, games: 93, provisional: false } } } },
  unrated: { ok: true, profile: { perfs: {} } },
  unavailable: profileUnavailable,
};
const presences: readonly (Presence | undefined)[] = [undefined, ...(Object.keys(lichessContent.presence) as Presence[])];
const cases = Object.entries(profiles).flatMap(([name, profile]) =>
  presences.map((presence) => ({ state: `${name}, ${presence ?? "loading"}`, profile, presence })),
);

describe("LichessHeader", () => {
  test.each(cases)("names the bot in an underlined link ($state)", ({ profile, presence }) => {
    const html = renderToStaticMarkup(createElement(LichessHeader, { profile, presence }));
    const link = html.match(/<h2 id="lichess-heading"[^>]*><a ([^>]*)>([^<]*)<\/a><\/h2>/);
    expect(link?.[2]).toBe(heading.label);
    expect(link?.[1]).toContain(`href="${heading.href}"`);
    expect(link?.[1]).toMatch(/class="([^"]* )?underline[ "]/);
  });
});
