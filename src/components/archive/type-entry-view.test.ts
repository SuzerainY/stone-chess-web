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
import { positionTypes2 } from "@/content/papers/position-types-list";

const copy = archiveContent.types;
const context = textContext(fixturePaper, "");
const examples = fixtureExamples(["thin-shield", "king-in-center"]);
const markup = (text: string) => renderToStaticMarkup(createElement(Fragment, null, text));

function entry(name: string): TypeEntryBlock {
  const type = listedType(positionTypes2, name);
  const block = type === undefined ? undefined : typeEntry(positionTypes2, examples, type, ["It misses a fixture."]);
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

  test("shows the paper's text on what the type does not capture", () => {
    expect(thinShield).toContain(markup(copy.doesNotCapture));
    expect(thinShield).toContain("It misses a fixture.");
  });

  test("shows member, second and near-miss boards in that order", () => {
    const member = thinShield.indexOf(">Example</h4>");
    const second = thinShield.indexOf(">Second example: fixture branch</h4>");
    const nearMiss = thinShield.indexOf(">Near miss: fails");
    expect(member).toBeGreaterThan(-1);
    expect(second).toBeGreaterThan(member);
    expect(nearMiss).toBeGreaterThan(second);
  });

  test("prints every item of the proof as the program writes it, one to a line under its side", () => {
    const proof = entry("thin-shield").boards[0].proof ?? [];
    expect(proof.length).toBeGreaterThan(0);
    for (const part of proof) {
      expect(thinShield).toContain(`${part.side ?? ""}:</span>`);
      for (const item of partItems(part)) {
        expect(thinShield).toContain(`<li>${markup(item)}</li>`);
      }
    }
  });

  test("marks the board from the proof and gives a legend for every kind it uses", () => {
    expect(thinShield).toContain("thin-shield-member-hatch");
    for (const label of [copy.marks.piece, copy.marks.support, copy.marks.area, copy.marks.attacked]) {
      expect(thinShield).toContain(markup(label));
    }
  });

  test("gives a near miss no proof and no marks", () => {
    const nearMiss = thinShield.slice(thinShield.indexOf(">Near miss: fails"));
    expect(nearMiss).not.toContain(markup(copy.proof));
    expect(thinShield).not.toContain("thin-shield-near-miss-hatch");
  });

  test("names where each board was drawn from", () => {
    const board = entry("thin-shield").boards[0];
    expect(thinShield).toContain(markup(copy.drawn(board.game)));
  });
});

describe("ContextTypesView", () => {
  const block = contextTypes(positionTypes2, examples);
  const html = block === undefined ? "" : renderToStaticMarkup(createElement(ContextTypesView, { block, context }));

  test("lists every context type in the table with an anchor", () => {
    for (const type of block?.types ?? []) {
      expect(html).toContain(`id="type-${type.name}"`);
      expect(html).toContain(markup(type.sentence));
    }
    expect(block?.types).toHaveLength(11);
  });

  test("shows one small board for each context type", () => {
    expect(html.match(/<li /g)).toHaveLength(11);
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
