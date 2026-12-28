import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, test } from "vitest";

import { PlayersTable } from "@/components/players-table";
import type { Player } from "@/lichess/game";
import type { LiveGame } from "@/lichess/shown-game";

const stone: Player = { id: "stonechessgo", name: "StoneChessGo", title: "BOT", rating: 2373, provisional: false };

function gameAgainst(opponent: Player): LiveGame {
  return {
    head: {
      id: "abcdEFGH",
      createdAt: 1_796_706_850_134,
      speed: "blitz",
      rated: true,
      players: { white: opponent, black: stone },
      botColor: "black",
    },
    timeControl: undefined,
    position: {
      fen: "rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1",
      turn: "white",
      ply: 0,
      lastMove: undefined,
      clocks: undefined,
    },
    opening: undefined,
  };
}

function badgedNames(game: LiveGame): string[] {
  const html = renderToStaticMarkup(createElement(PlayersTable, { game }));
  return [...html.matchAll(/<span class="shrink-0[^"]*">([^<]*)<\/span><span[^>]*>([^<]*)<\/span>/g)].map(
    ([, title, name]) => `${title} ${name}`,
  );
}

describe("PlayersTable", () => {
  test("shows StoneChessGo's BOT badge beside its name, as for a bot opponent", () => {
    const opponent: Player = { id: "otherbot", name: "OtherBot", title: "BOT", rating: 2400, provisional: false };
    expect(badgedNames(gameAgainst(opponent))).toEqual(["BOT OtherBot", "BOT StoneChessGo"]);
  });

  test("shows a titled player's title and no badge for an untitled one", () => {
    const titled: Player = { id: "gm", name: "SomeGM", title: "GM", rating: 2700, provisional: false };
    const untitled: Player = { ...titled, id: "anon", name: "Someone", title: undefined };
    expect(badgedNames(gameAgainst(titled))).toEqual(["GM SomeGM", "BOT StoneChessGo"]);
    expect(badgedNames(gameAgainst(untitled))).toEqual(["BOT StoneChessGo"]);
  });
});
