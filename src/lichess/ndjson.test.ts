import { readFileSync } from "node:fs";

import { describe, expect, test } from "vitest";

import { appendChunk } from "./ndjson";

const recorded = readFileSync(new URL("./testdata/finished-game.ndjson", import.meta.url), "utf8");
const recordedLines = recorded.trim().split("\n");

function splitInTwo(text: string, at: number): readonly string[] {
  const first = appendChunk("", text.slice(0, at));
  const second = appendChunk(first.rest, text.slice(at));
  return [...first.lines, ...second.lines];
}

describe("appendChunk", () => {
  test("keeps a partial line until the chunk that completes it", () => {
    const first = appendChunk("", '{"a":1}\n{"b"');
    expect(first).toEqual({ lines: ['{"a":1}'], rest: '{"b"' });
    expect(appendChunk(first.rest, ":2}\n")).toEqual({ lines: ['{"b":2}'], rest: "" });
  });

  test("drops the blank lines Lichess sends to keep a stream alive", () => {
    expect(appendChunk("", "\n\n{}\n \n")).toEqual({ lines: ["{}"], rest: "" });
  });

  test("yields the same lines wherever a recorded stream is split", () => {
    for (let at = 0; at <= recorded.length; at += 1) {
      expect(splitInTwo(recorded, at)).toEqual(recordedLines);
    }
  });
});
