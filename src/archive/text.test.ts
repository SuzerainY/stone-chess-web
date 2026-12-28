import { describe, expect, test } from "vitest";

import { cite, code, quoting, see, strong, text } from "./text";

const gain = quoting({ set: "gain", file: "gain.txt" });

describe("text", () => {
  test("interleaves literal text with parts, in order", () => {
    expect(text`Cut by ${gain("2.58%")}; see ${see("results")}.`).toEqual([
      "Cut by ",
      { figure: "2.58%", source: { set: "gain", file: "gain.txt" } },
      "; see ",
      { ref: "results" },
      ".",
    ]);
  });

  test("drops the empty literals around parts at the edges and side by side", () => {
    expect(text`${strong("Result.")}${cite("talkchess")}`).toEqual([{ strong: "Result." }, { cite: "talkchess" }]);
  });

  test("keeps plain text as one part", () => {
    expect(text`No parts here.`).toEqual(["No parts here."]);
  });

  test("builds inline code", () => {
    expect(text`Run ${code("go test")}.`).toEqual(["Run ", { code: "go test" }, "."]);
  });
});
