import { expect, test } from "vitest";

import { hashMbFor } from "./hash";

test("gives Stone a 64 MB hash with a mouse and 16 MB on a touch screen", () => {
  expect(hashMbFor(false)).toBe(64);
  expect(hashMbFor(true)).toBe(16);
});
