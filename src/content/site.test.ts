import { describe, expect, test } from "vitest";

import { site, type PhaseStatus, type TrackedFeature } from "@/content/site";

const phases = site.roadmap.phases;
const statusOrder: Readonly<Record<PhaseStatus, number>> = { done: 0, current: 1, planned: 2 };
const featureLabel = (feature: string | TrackedFeature) => (typeof feature === "string" ? feature : feature.label);
const countWords =["Zero", "One", "Two", "Three", "Four", "Five", "Six", "Seven", "Eight", "Nine", "Ten", "Eleven"];

describe("roadmap phases", () => {
  test("are counted by the intro's first word", () => {
    expect(site.roadmap.intro.split(" ")[0]).toBe(countWords[phases.length]);
  });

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
