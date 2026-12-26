import { decodeExportEnd, decodeHead, hasResult, type Color } from "./game";
import { isKeyOf, numberField, objectField, type JsonObject } from "./json";
import { profileWith, shownPerfs, type PerfRating, type ProfileResult, type ShownPerf } from "./profile";

export type GameRating = {
  readonly perf: ShownPerf;
  readonly rating: PerfRating;
};

const shownPerfKeys: Readonly<Record<ShownPerf, true>> = { blitz: true, rapid: true };

function ratingDiffOf(game: JsonObject, color: Color): number {
  const players = objectField(game, "players");
  const player = players === undefined ? undefined : objectField(players, color);
  return (player === undefined ? undefined : numberField(player, "ratingDiff")) ?? 0;
}

export function ratingAfterGame(game: JsonObject, botId: string): GameRating | undefined {
  const head = decodeHead(game, botId);
  const end = decodeExportEnd(game);
  if (head === undefined || end === undefined || !head.rated || !hasResult(end.status)) {
    return undefined;
  }
  const bot = head.players[head.botColor];
  if (!isKeyOf(shownPerfKeys, head.speed) || bot.rating === undefined) {
    return undefined;
  }
  const rating = bot.rating + ratingDiffOf(game, head.botColor);
  return { perf: head.speed, rating: { rating, provisional: bot.provisional } };
}

export function ratingsFromGames(newestFirst: readonly JsonObject[], botId: string): ProfileResult {
  const ratings = newestFirst.map((game) => ratingAfterGame(game, botId)).filter((found) => found !== undefined);
  return shownPerfs.reduce<ProfileResult>((result, perf) => {
    const newest = ratings.find((found) => found.perf === perf);
    return newest === undefined ? result : profileWith(result, perf, newest.rating);
  }, { ok: true, profile: { perfs: {} } });
}
