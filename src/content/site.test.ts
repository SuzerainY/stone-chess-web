import { describe, expect, test } from "vitest";

import { archiveContent } from "@/content/archive";
import { site, type PhaseStatus, type TrackedFeature } from "@/content/site";

const phases = site.roadmap.phases;
const statusOrder: Readonly<Record<PhaseStatus, number>> = { done: 0, current: 1, planned: 2 };
const featureLabel = (feature: string | TrackedFeature) => (typeof feature === "string" ? feature : feature.label);

describe("roadmap phases", () => {
  test("are numbered from 0 without gaps, in order", () => {
    expect(phases.map((phase) => phase.number)).toEqual(phases.map((_, index) => index));
  });

  test("have exactly one phase in progress", () => {
    expect(phases.filter((phase) => phase.status === "current")).toHaveLength(1);
  });

  test("list done phases before the current one and planned phases after it", () => {
    const order = phases.map((phase) => statusOrder[phase.status]);
    expect(order).toEqual([...order].sort((a, b) => a - b));
  });

  test.each(phases)("name each feature of $title once", (phase) => {
    const labels = phase.features.map(featureLabel);
    expect(new Set(labels).size).toBe(labels.length);
  });
});

describe("where it stands today", () => {
  const statusText = site.status.body
    .map((part) => (typeof part === "string" ? part : "label" in part ? part.label : part.code))
    .join("");
  const current = phases.find((phase) => phase.status === "current");

  test("names the phase in progress", () => {
    expect(statusText).toContain(`Stone is in Phase ${current?.number} of the roadmap.`);
  });

  test("names the latest release and rating that the current phase's result gives", () => {
    const [, version, rating] = /^(v\d+\.\d+\.\d+): (\d+)/.exec(current?.result ?? "") ?? [];
    expect(version).toBeDefined();
    expect(statusText).toContain(`Its latest release, ${version}, plays at about ${rating} on the CCRL Blitz scale`);
  });
});

describe("the header's links", () => {
  test.each([...site.nav, archiveContent.link])("reach $label from every page, not only the home page", (link) => {
    expect(link.href).toMatch(/^\//);
  });
});
