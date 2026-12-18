import { expect, test } from "vitest";

import { hashMbFor, startupCommands } from "./options";

test("gives Stone a 64 MB hash with a mouse and 16 MB on a touch screen", () => {
  expect(hashMbFor(false)).toBe(64);
  expect(hashMbFor(true)).toBe(16);
});

test("sets the hash and a browser Move Overhead before Stone's first search", () => {
  expect(startupCommands(16)).toEqual(["setoption name Hash value 16", "setoption name Move Overhead value 250"]);
});
