import { createElement, Fragment } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, test } from "vitest";

import { textContext } from "@/archive/labels";
import { fixturePaper } from "@/archive/testdata/fixture-paper";
import { fixtureExamples } from "@/archive/testdata/position-types/examples";
import { contextTypes, typeBits, typeEntry, type TypeEntryBlock } from "@/archive/type-entry";
import { listedType, listText } from "@/archive/type-list";
import { partItems } from "@/archive/type-proof";
import { ContextTypesView, TypeBitsView, TypeEntryView } from "@/components/archive/type-entry-view";
import { archiveContent } from "@/content/archive";
import { positionTypeLayout2 } from "@/content/papers/position-types-layout";
import { positionTypes2 } from "@/content/papers/position-types-list";

const copy = archiveContent.types;
const context = textContext(fixturePaper, "");
const examples = fixtureExamples(["thin-shield", "king-in-center"]);
const hidden = positionTypeLayout2.hiddenNotes;
const text = { limits: ["It misses a fixture."], captions: { "near-miss": ["A fixture caption."] } };
const markup = (text: string) => renderToStaticMarkup(createElement(Fragment, null, text));

function entry(name: string): TypeEntryBlock {
  const type = listedType(positionTypes2, name);
  const block = type === undefined ? undefined : typeEntry(positionTypes2, examples, type, name === "backward-pawn" ? {} : text, hidden);
  if (block === undefined) {
    throw new Error(`no entry for ${name}`);
  }
  return block;
}

function render(name: string): string {
  return renderToStaticMarkup(createElement(TypeEntryView, { block: entry(name), context }));
}

describe("TypeEntryView", () => {
  const thinShield = render("thin-shield");
  const kingInCenter = render("king-in-center");

  test("anchors the entry by the type's name", () => {
    expect(thinShield).toContain('id="type-thin-shield"');
  });

  test("shows the sentence, the rule and its items word for word from the list", () => {
    const type = entry("thin-shield").type;
    expect(thinShield).toContain(markup(type.sentence));
    expect(type.rule.items).toHaveLength(4);
    for (const part of [type.rule.text, ...type.rule.items].flatMap(listText)) {
      expect(thinShield).toContain(typeof part === "string" ? markup(part) : `>${"code" in part ? markup(part.code) : ""}</code>`);
    }
  });

  test("shows each of the list's notes under its own label", () => {
    for (const note of entry("king-in-center").type.notes) {
      expect(kingInCenter).toContain(`${markup(note.label)}:</span>`);
    }
  });

  test("leaves out the notes that compare the rule with internal training code", () => {
    expect(thinShield).not.toContain("Not the Attacking start");
    expect(entry("thin-shield").type.notes.map((note) => note.label)).toEqual(["Not the Attacking start"]);
  });

  test("puts each board's title and side to move above the board", () => {
    const board = thinShield.indexOf("cg-wrap");
    expect(thinShield.indexOf(">Example</p>")).toBeLessThan(board);
    expect(thinShield.indexOf(">Black to move</p>")).toBeLessThan(board);
  });

  test("names the files and ranks beside every board", () => {
    expect(thinShield.match(/<span class="flex-1 text-center">a<\/span>/g)).toHaveLength(3);
    expect(thinShield.match(/<span class="flex flex-1 items-center">8<\/span>/g)).toHaveLength(3);
  });

  test("keeps each type name on one line", () => {
    expect(thinShield).toContain("whitespace-nowrap text-foreground\">men-8-plus</code>");
  });

  test("names roles for the reader in the legend", () => {
    expect(thinShield).toContain(`${markup(archiveContent.labels.marks.dot)}:</span> attacked square`);
    expect(render("backward-pawn")).toContain(
      "own pawn beside it, enemy pawn attacking the square in front",
    );
  });

  test("titles a near miss plainly and puts its failing clause under the board, before its caption", () => {
    const nearMiss = thinShield.indexOf(">Near miss</p>");
    const fails = thinShield.indexOf(">Fails &quot;", nearMiss);
    expect(fails).toBeGreaterThan(thinShield.indexOf("</cg-board>", nearMiss));
    expect(thinShield.indexOf("A fixture caption.")).toBeGreaterThan(fails);
  });

  test("shows the paper's caption under the near miss only", () => {
    const nearMiss = thinShield.indexOf(">Near miss</p>");
    expect(thinShield.indexOf("A fixture caption.")).toBeGreaterThan(nearMiss);
    expect(thinShield.match(/A fixture caption\./g)).toHaveLength(1);
  });

  test("shows the paper's text on what the type does not capture", () => {
    expect(thinShield).toContain(markup(copy.doesNotCapture));
    expect(thinShield).toContain("It misses a fixture.");
  });

  test("shows member, second and near-miss boards in that order", () => {
    const member = thinShield.indexOf(">Example</p>");
    const second = thinShield.indexOf(">Second example: fixture branch</p>");
    const nearMiss = thinShield.indexOf(">Near miss</p>");
    expect(member).toBeGreaterThan(-1);
    expect(second).toBeGreaterThan(member);
    expect(nearMiss).toBeGreaterThan(second);
  });

  test("prints every item of the proof as the program writes it, one to a line under its side", () => {
    const proof = entry("thin-shield").boards[0].proof ?? [];
    expect(proof.length).toBeGreaterThan(0);
    for (const part of proof) {
      expect(thinShield).toContain(`>${part.side === undefined ? "" : archiveContent.types.sideNames[part.side]}:</span>`);
      for (const item of partItems(part)) {
        expect(thinShield).toContain(`<li>${markup(item)}</li>`);
      }
    }
  });

  test("marks the board from the proof and gives a key for every shape it uses", () => {
    expect(thinShield).toMatch(/<pattern id="[^"]+-hatch"/);
    const names = archiveContent.labels.marks;
    for (const label of [names.outline, names.corner, names.hatch, names.dot]) {
      expect(thinShield).toContain(`${markup(label)}:</span>`);
    }
  });

  test("gives a near miss no proof and no marks", () => {
    const nearMiss = thinShield.slice(thinShield.indexOf(">Near miss</p>"));
    expect(nearMiss).not.toContain(markup(copy.proof));
    expect(nearMiss).not.toContain("<pattern");
    expect(nearMiss).not.toContain("<circle");
  });

  test("heads the proof with the short label", () => {
    expect(copy.proof).toBe("Why it counts");
    expect(thinShield).toContain(`>${markup(copy.proof)}</p>`);
  });

  test("names where each board was drawn from", () => {
    const board = entry("thin-shield").boards[0];
    expect(thinShield).toContain(markup(copy.drawn(board.game)));
  });
});

describe("ContextTypesView", () => {
  const block = contextTypes(positionTypes2, examples, hidden);
  const html = block === undefined ? "" : renderToStaticMarkup(createElement(ContextTypesView, { block, context }));

  test("lists every context type in the table with an anchor", () => {
    for (const type of block?.types ?? []) {
      expect(html).toContain(`id="type-${type.name}"`);
      expect(html).toContain(markup(type.sentence));
    }
    expect(block?.types).toHaveLength(11);
  });

  test("shows one small board for each context type, with its files and ranks", () => {
    expect(html.match(/<li class="break-inside-avoid/g)).toHaveLength(11);
    expect(html.match(/<span class="flex-1 text-center">h<\/span>/g)).toHaveLength(11);
  });

  test("draws the context boards without marks", () => {
    expect(html).not.toContain("<pattern");
    expect(html).not.toContain(`${markup(archiveContent.labels.marks.outline)}:</span>`);
  });
});

describe("TypeBitsView", () => {
  const block = typeBits(positionTypes2);
  const html = block === undefined ? "" : renderToStaticMarkup(createElement(TypeBitsView, { block }));

  test("gives every type a row with its bit, a link to its entry, its family and whether it is context", () => {
    expect(html.match(/<tr /g)).toHaveLength(41);
    expect(html).toContain('<td class="py-1 pr-4 tabular-nums">34</td><td class="py-1 pr-4"><a href="#type-outpost">');
    expect(html.match(new RegExp(`>${copy.contextMark}</td>`, "g"))).toHaveLength(11);
  });
});
