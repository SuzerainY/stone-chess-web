import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";

import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, test } from "vitest";

import type { BoardData } from "@/archive/board";
import { PaperBoard } from "@/components/archive/paper-board";
import { archiveContent } from "@/content/archive";

const names = archiveContent.labels.marks;

const board: BoardData = {
  fen: "4k3/8/8/8/8/8/4K3/8 b - - 1 1",
  lastMove: ["e1", "e2"],
  marks: [
    { square: "e2", shape: "outline" },
    { square: "d3", shape: "hatch" },
    { square: "f3", shape: "dot" },
  ],
  arrows: [{ from: "e8", to: "e7" }],
  key: [
    { mark: "outline", label: "king" },
    { mark: "hatch", label: "square it guards" },
    { mark: "dot", label: "square it attacks" },
    { mark: "arrow", label: "a reply" },
  ],
};

function render(data: BoardData, title?: string, caption?: string): string {
  return renderToStaticMarkup(createElement(PaperBoard, { board: data, label: "A king step", title, caption }));
}

describe("PaperBoard", () => {
  const html = render(board, "King step", "The king moved.");

  test("puts the title and side to move above the board, and the caption after it", () => {
    const at = html.indexOf('role="img"');
    expect(html.indexOf(">King step</p>")).toBeLessThan(at);
    expect(html.indexOf(">Black to move</p>")).toBeLessThan(at);
    expect(html.indexOf("The king moved.")).toBeGreaterThan(at);
  });

  test("names the files and ranks outside the board", () => {
    expect(html.indexOf(">8</span>")).toBeLessThan(html.indexOf('role="img"'));
    expect(html.indexOf(">a</span>")).toBeGreaterThan(html.indexOf("</cg-board>"));
  });

  test("draws hatching under the pieces and the other marks and arrows over them", () => {
    const pieces = html.indexOf("<piece");
    expect(html.indexOf("-hatch)")).toBeLessThan(pieces);
    expect(html.indexOf("<circle")).toBeGreaterThan(pieces);
    expect(html.indexOf("marker-end=")).toBeGreaterThan(pieces);
  });

  test("lists each kind of mark in the key and reads it out in the board's label", () => {
    for (const entry of board.key ?? []) {
      expect(html).toContain(`${names[entry.mark]}:</span> ${entry.label}`);
    }
    expect(html).toContain(`aria-label="A king step ${names.outline}: king. ${names.hatch}: square it guards.`);
  });

  test("turns the board, its pieces, last move and marks for Black's side", () => {
    const flipped = render({ ...board, orientation: "black" });
    expect(flipped).toContain('<piece class="white king" style="left:37.5%;top:12.5%"></piece>');
    expect(flipped).toContain('<square class="last-move" style="left:37.5%;top:0%"></square>');
    expect(flipped).toContain('<rect x="4" y="2" width="1" height="1"');
    expect(flipped.indexOf(">1</span>")).toBeLessThan(flipped.indexOf(">8</span>"));
    expect(flipped.indexOf(">h</span>")).toBeLessThan(flipped.indexOf(">a</span>"));
  });

  test("sets the small size's title, side to move and caption in the smallest text", () => {
    const small = renderToStaticMarkup(
      createElement(PaperBoard, { board, label: "A king step", title: "King step", caption: "The king moved.", size: "small" }),
    );
    expect(small.match(/class="[^"]*text-xs leading-5[^"]*"/g)).toHaveLength(3);
    expect(html).not.toContain("text-xs leading-5");
  });

  test("gives each board its own pattern ids", () => {
    const two = renderToStaticMarkup(createElement("div", null, createElement(PaperBoard, { board, label: "1" }), createElement(PaperBoard, { board, label: "2" })));
    const ids = [...two.matchAll(/<pattern id="([^"]+)"/g)].map((match) => match[1]);
    expect(new Set(ids).size).toBe(2);
  });

  test("is the only way a paper draws a board", () => {
    const folders = [join("src", "components", "archive"), join("src", "content", "papers")];
    const drawsBoards = folders.flatMap((folder) =>
      readdirSync(join(process.cwd(), folder))
        .filter((file) => /\.tsx?$/.test(file) && !file.startsWith("paper-board"))
        .filter((file) => /static-board"|board-marks"|board-frame"/.test(readFileSync(join(process.cwd(), folder, file), "utf8")))
        .map((file) => join(folder, file)),
    );
    expect(drawsBoards).toEqual([]);
  });
});
