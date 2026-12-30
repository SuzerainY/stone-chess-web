import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, test } from "vitest";

import { BoardFrame, frameLabels } from "@/components/board-frame";

function labelsIn(html: string, className: string): readonly string[] {
  return [...html.matchAll(new RegExp(`<span class="${className}">([a-h1-8])</span>`, "g"))].map((match) => match[1] ?? "");
}

describe("BoardFrame", () => {
  test("names files a to h and ranks 8 to 1 from White's side", () => {
    expect(frameLabels("white")).toEqual({ files: ["a", "b", "c", "d", "e", "f", "g", "h"], ranks: ["8", "7", "6", "5", "4", "3", "2", "1"] });
  });

  test("names files h to a and ranks 1 to 8 from Black's side", () => {
    expect(frameLabels("black")).toEqual({ files: ["h", "g", "f", "e", "d", "c", "b", "a"], ranks: ["1", "2", "3", "4", "5", "6", "7", "8"] });
  });

  test("puts the ranks beside the board and the files below it, hidden from screen readers", () => {
    const html = renderToStaticMarkup(createElement(BoardFrame, { orientation: "black" }, createElement("div", { id: "board" })));
    expect(labelsIn(html, "flex flex-1 items-center")).toEqual(["1", "2", "3", "4", "5", "6", "7", "8"]);
    expect(labelsIn(html, "flex-1 text-center")).toEqual(["h", "g", "f", "e", "d", "c", "b", "a"]);
    expect(html.indexOf('id="board"')).toBeGreaterThan(html.indexOf(">8</span>"));
    expect(html.indexOf('id="board"')).toBeLessThan(html.indexOf(">h</span>"));
    expect(html.match(/aria-hidden="true"/g)).toHaveLength(2);
  });
});
