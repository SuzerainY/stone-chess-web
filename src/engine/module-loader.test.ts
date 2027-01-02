import { describe, expect, test } from "vitest";

import { createModuleLoader } from "./module-loader";
import { emptyModule } from "./testdata/fake-stone";

function compileFailing(times: number) {
  let calls = 0;
  const load = createModuleLoader(async () => {
    calls += 1;
    if (calls <= times) {
      throw new Error("offline");
    }
    return emptyModule;
  });
  return { load, calls: () => calls };
}

describe("the module loader", () => {
  test("downloads Stone once, however many engines ask for it", async () => {
    const { load, calls } = compileFailing(0);
    expect(await Promise.all([load(), load()])).toEqual([emptyModule, emptyModule]);
    expect(await load()).toBe(emptyModule);
    expect(calls()).toBe(1);
  });

  test("downloads Stone again after a failed download", async () => {
    const { load, calls } = compileFailing(1);
    await expect(load()).rejects.toThrow("offline");
    expect(await load()).toBe(emptyModule);
    expect(calls()).toBe(2);
  });
});
