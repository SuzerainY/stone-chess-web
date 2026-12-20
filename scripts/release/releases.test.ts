import { fileURLToPath } from "node:url";

import { describe, expect, test } from "vitest";

import { absolutePath, referenceRelease, startStone, stoneName } from "./releases";

const fakeEngine = fileURLToPath(new URL("./testdata/fake-uci.mjs", import.meta.url));

const siteOptions = [
  "option name Hash type spin default 16 min 1 max 32768",
  "option name Move Overhead type spin default 100 min 0 max 5000",
];

function fakeArgs(script: object): readonly string[] {
  return [fakeEngine, JSON.stringify(script)];
}

describe("absolutePath", () => {
  test("resolves a relative argument from the folder npm was run in, with forward slashes", () => {
    const base = process.cwd();
    expect(absolutePath("work", base)).toBe(`${base.replaceAll("\\", "/")}/work`);
    expect(absolutePath("../work", `${base}/inner`)).toBe(`${base.replaceAll("\\", "/")}/work`);
  });

  test("keeps an absolute argument", () => {
    const absolute = absolutePath("/tmp/work", process.cwd());
    expect(absolutePath(absolute, "/elsewhere")).toBe(absolute);
  });
});

describe("stoneName", () => {
  test.each([
    ["v0.3.0", "Stone 0.3.0"],
    ["v1.0.0", "Stone 1.0.0"],
  ])("expects the build of %s to call itself %s", (tag, name) => {
    expect(stoneName(tag)).toBe(name);
  });
});

describe("startStone", () => {
  test("starts the named release with the site's desktop options", async () => {
    const engine = await startStone(
      referenceRelease,
      process.execPath,
      fakeArgs({ name: "Stone 0.3.0", options: siteOptions }),
    );
    expect(engine.name).toBe("Stone 0.3.0");
    await engine.close();
  });

  test("refuses a binary that names another version", async () => {
    await expect(
      startStone(referenceRelease, process.execPath, fakeArgs({ name: "Stone 0.2.0", options: siteOptions })),
    ).rejects.toThrow(/"Stone 0.2.0", not "Stone 0.3.0"/);
  });

  test("sets the options it is given instead of the site's", async () => {
    const engine = await startStone(
      referenceRelease,
      process.execPath,
      fakeArgs({ name: "Stone 0.3.0", options: siteOptions.slice(0, 1) }),
      ["setoption name Hash value 16"],
    );
    await engine.close();
    await expect(
      startStone(referenceRelease, process.execPath, fakeArgs({ name: "Stone 0.3.0", options: siteOptions.slice(0, 1) }), [
        "setoption name Hash value 0",
      ]),
    ).rejects.toThrow(/not an integer within the engine's range/);
  });

  test("refuses an engine without the site's options", async () => {
    await expect(
      startStone(referenceRelease, process.execPath, fakeArgs({ name: "Stone 0.3.0", options: siteOptions.slice(0, 1) })),
    ).rejects.toThrow(/Move Overhead/);
  });
});
