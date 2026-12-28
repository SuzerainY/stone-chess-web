import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";

import type { EvidenceReader } from "./checks";

export function evidenceRoot(slug: string): string {
  return join(process.cwd(), "public", "archive", slug, "evidence");
}

export function evidenceReader(root: string): EvidenceReader {
  return ({ set, file }) => {
    const path = join(root, set, file);
    return existsSync(path) ? readFileSync(path) : undefined;
  };
}
