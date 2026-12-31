import { describe, expect, test } from "vitest";

import { examplesProblems, missingNearMisses } from "@/archive/type-entry";
import { parseTypeExamples } from "@/archive/type-examples";
import { positionTypeExamples2 } from "@/content/papers/position-types-examples";
import { positionTypes2 } from "@/content/papers/position-types-list";

import examples2 from "../../../public/archive/position-types-2.0.0/evidence/boards/examples.json";

describe("the position types 2.0.0 boards", () => {
  test("are read from the published file whole, not from the empty fallback", () => {
    expect(parseTypeExamples(examples2)).toEqual(examples2);
    expect(positionTypeExamples2).toEqual(examples2);
  });

  test("pass every check of the examples format", () => {
    expect(examplesProblems(positionTypeExamples2, positionTypes2)).toEqual([]);
  });

  test("hold all 54 boards and a near miss for every type that may have one", () => {
    expect(positionTypeExamples2.boards).toHaveLength(54);
    expect(missingNearMisses(positionTypeExamples2, positionTypes2)).toEqual([]);
  });
});
