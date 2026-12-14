import { LichessPanel } from "@/components/lichess-panel";
import { lichessContent } from "@/content/lichess";
import { getCachedLichess } from "@/lichess/cached-lichess";

export async function LichessCard() {
  const snapshot = await getCachedLichess(lichessContent.username);
  return (
    <section id="lichess" aria-labelledby="lichess-heading" className="mx-auto max-w-5xl px-4 sm:px-6">
      <LichessPanel snapshot={snapshot} />
    </section>
  );
}
