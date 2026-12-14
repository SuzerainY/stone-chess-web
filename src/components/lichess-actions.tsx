import { SiteLink } from "@/components/site-link";
import { buttonVariants } from "@/components/ui/button";
import { lichessContent } from "@/content/lichess";
import { gamePageUrl } from "@/lichess/endpoints";
import type { Presence, ShownGame } from "@/lichess/watch";

const copy = lichessContent.live;
const challengeClass = buttonVariants({ size: "lg", className: "w-full px-4 sm:w-auto" });
const gameClass = buttonVariants({ variant: "outline", size: "lg", className: "w-full px-4 sm:w-auto" });

function ChallengeButton({ hidden }: { hidden: boolean }) {
  return (
    <SiteLink
      href={copy.challenge.href}
      aria-hidden={hidden || undefined}
      tabIndex={hidden ? -1 : undefined}
      className={`${challengeClass} ${hidden ? "invisible" : ""}`}
    >
      {copy.challenge.label}
    </SiteLink>
  );
}

function Challenge({ presence }: { presence: Presence | undefined }) {
  if (presence === "offline") {
    return <p className="flex min-h-9 items-center text-sm text-muted-foreground">{copy.offline}</p>;
  }
  return <ChallengeButton hidden={presence === undefined} />;
}

function GameButton({ shown }: { shown: ShownGame }) {
  switch (shown.kind) {
    case "live":
      return (
        <SiteLink href={gamePageUrl(shown.game.head.id, shown.game.head.botColor)} className={gameClass}>
          {copy.watchLive}
        </SiteLink>
      );
    case "last":
      return (
        <SiteLink href={gamePageUrl(shown.game.head.id, shown.game.head.botColor)} className={gameClass}>
          {copy.replay}
        </SiteLink>
      );
    case "none":
      return null;
  }
}

export function LichessActions({ presence, shown }: { presence: Presence | undefined; shown: ShownGame }) {
  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap">
        <Challenge presence={presence} />
        <GameButton shown={shown} />
      </div>
      <p className="text-xs text-muted-foreground">{copy.challengeTerms}</p>
      <p className="text-xs">
        <SiteLink href={copy.recentGames.href} className="text-muted-foreground underline underline-offset-4">
          {copy.recentGames.label}
        </SiteLink>
      </p>
    </div>
  );
}
