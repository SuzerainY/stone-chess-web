import { cacheLife } from "next/cache";

import { readSnapshot, type LichessSnapshot } from "./snapshot";

export async function getCachedLichess(username: string): Promise<LichessSnapshot> {
  "use cache";
  cacheLife("minutes");
  return readSnapshot(username, (input, init) => fetch(input, init));
}
