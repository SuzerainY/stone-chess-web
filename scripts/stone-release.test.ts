import { execFileSync } from "node:child_process";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

import { afterEach, describe, expect, test } from "vitest";

const stoneRelease = fileURLToPath(new URL("./stone-release.sh", import.meta.url));

const identity = ["-c", "user.name=test", "-c", "user.email=test@example.invalid"];

const spawningTestTimeoutMs = 30_000;

const folders: string[] = [];

afterEach(() => {
  folders.splice(0).forEach((folder) => rmSync(folder, { recursive: true, force: true }));
});

function git(repository: string, ...args: string[]): string {
  return execFileSync("git", ["-C", repository, ...identity, ...args], { encoding: "utf8" });
}

function repositoryTagged(tags: readonly string[]): string {
  const repository = mkdtempSync(join(tmpdir(), "stone-origin-"));
  folders.push(repository);
  git(repository, "init", "--quiet");
  writeFileSync(join(repository, "go.mod"), "module stone\n");
  git(repository, "add", "go.mod");
  git(repository, "commit", "--quiet", "-m", "release");
  tags.forEach((tag) => git(repository, "tag", "-a", tag, "-m", tag));
  return repository;
}

function cloneStone(repository: string, tag: string): string {
  const parent = mkdtempSync(join(tmpdir(), "stone-clone-"));
  folders.push(parent);
  const clone = join(parent, "stone");
  execFileSync("sh", ["-c", '. "$1" && clone_stone "$2" "$3" "$4"', "sh", stoneRelease, repository, tag, clone]);
  return clone;
}

describe("clone_stone", () => {
  test("fetches only the pinned tag, so Go stamps the build with it when another tag shares the commit", () => {
    const repository = repositoryTagged(["v1.0.0-rc.1", "v1.0.0"]);
    const clone = cloneStone(repository, "v1.0.0-rc.1");
    expect(git(clone, "tag").trim()).toBe("v1.0.0-rc.1");
  }, spawningTestTimeoutMs);
});
