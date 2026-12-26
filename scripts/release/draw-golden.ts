import type { Chess } from "chessops/chess";
import type { Color } from "chessops/types";

import { sideView, whiteView, type Score } from "@/engine/score";
import { positionCommand } from "@/engine/uci";
import { parseStartPosition } from "@/game/start";
import { acceptsDraw, drawAcceptanceCp, drawCheckGo, isLevelEnding, isOpeningOver } from "@/play/draw-offer";

import { noteMark } from "./positions";
import { siteScore, type UciEngine } from "./stone-process";

export type Verdict = "accept" | "decline";

export type GoldenOffer = {
  readonly line: number;
  readonly id: string;
  readonly fen: string;
  readonly position: Chess;
  readonly stone: Color;
  readonly expect: Verdict;
  readonly raw: Score;
  readonly stoneView: Score;
  readonly flips: boolean;
};

export type MeasuredOffer = { readonly id: string; readonly raw: Score | undefined; readonly verdict: Verdict };

export type Outcome = "same" | "expectedFlip" | "sentinelHeld" | "changed";

export type OfferResult = {
  readonly offer: GoldenOffer;
  readonly measured: MeasuredOffer;
  readonly outcome: Outcome;
};

export type PairResult = {
  readonly ids: readonly [string, string];
  readonly gapCp: number | undefined;
  readonly agrees: boolean;
};

export type ParsedGolden =
  | { readonly kind: "ok"; readonly offers: readonly GoldenOffer[] }
  | { readonly kind: "error"; readonly problems: readonly string[] };

export const drawMarginCp = 50;

export const pairToleranceCp = 25;

const linePattern =
  /^([A-Z]\d+[ab]?) \| ([^|]+?) \| stone (white|black) \| expect (accept|decline) \| raw (cp|mate) (-?\d+) \| stone-view (cp|mate) (-?\d+) \| flips (expected|no)$/;

const pairPattern = /^(.+)([ab])$/;

function scoreOf(kind: string, value: string): Score {
  return kind === "mate" ? { kind: "mate", moves: Number(value) } : { kind: "cp", cp: Number(value) };
}

export function scoreText(score: Score | undefined): string {
  if (score === undefined) {
    return "none";
  }
  return score.kind === "mate" ? `mate ${score.moves}` : `cp ${score.cp}`;
}

export function verdictOf(accepts: boolean): Verdict {
  return accepts ? "accept" : "decline";
}

export function decide(position: Chess, stone: Color, raw: Score | undefined): Verdict {
  const whiteScore = raw === undefined ? undefined : whiteView(raw, position.turn);
  return verdictOf(acceptsDraw(whiteScore, { position, stoneColor: stone, clockMs: undefined }));
}

function parsedOffer(line: number, source: string): GoldenOffer | string {
  const match = linePattern.exec(source);
  if (match === null) {
    return `line ${line} is not "id | FEN | stone | expect | raw | stone-view | flips"`;
  }
  const [, id = "", fen = "", stone, expect, rawKind = "", rawValue = "", viewKind = "", viewValue = "", flips] = match;
  const parsed = parseStartPosition(fen);
  if (parsed.kind === "error") {
    return `${id}: the FEN is ${parsed.problem}`;
  }
  return {
    line,
    id,
    fen,
    position: parsed.position,
    stone: stone === "white" ? "white" : "black",
    expect: expect === "accept" ? "accept" : "decline",
    raw: scoreOf(rawKind, rawValue),
    stoneView: scoreOf(viewKind, viewValue),
    flips: flips === "expected",
  };
}

function isExemptFromMargin(offer: GoldenOffer): boolean {
  return (
    offer.flips ||
    offer.raw.kind === "mate" ||
    isLevelEnding(offer.position.board) ||
    !isOpeningOver(offer.position)
  );
}

export function offerProblems(offer: GoldenOffer): readonly string[] {
  const stoneView = sideView(whiteView(offer.raw, offer.position.turn), offer.stone);
  const checks: readonly (readonly [boolean, string])[] = [
    [offer.stone === offer.position.turn, "Stone is to move, not the visitor"],
    [scoreText(stoneView) !== scoreText(offer.stoneView), `stone-view should be ${scoreText(stoneView)}`],
    [decide(offer.position, offer.stone, offer.raw) !== offer.expect, "the site's rule gives the other verdict"],
    [
      !isExemptFromMargin(offer) && stoneView.kind === "cp" && Math.abs(stoneView.cp - drawAcceptanceCp) < drawMarginCp,
      `the score is within ${drawMarginCp} cp of ${drawAcceptanceCp}`,
    ],
  ];
  return checks.filter(([failed]) => failed).map(([, problem]) => `${offer.id}: ${problem}`);
}

export function goldenPairs(offers: readonly GoldenOffer[]): ReadonlyMap<string, readonly GoldenOffer[]> {
  const pairs = new Map<string, GoldenOffer[]>();
  for (const offer of offers) {
    const stem = pairPattern.exec(offer.id)?.[1];
    if (stem !== undefined) {
      pairs.set(stem, [...(pairs.get(stem) ?? []), offer]);
    }
  }
  return pairs;
}

function setProblems(offers: readonly GoldenOffer[]): readonly string[] {
  const ids = offers.map((offer) => offer.id);
  const repeated = ids.filter((id, index) => ids.indexOf(id) !== index).map((id) => `${id}: the id is used twice`);
  const unpaired = [...goldenPairs(offers)]
    .filter(([, members]) => members.map((offer) => offer.id.at(-1)).join("") !== "ab")
    .map(([stem]) => `${stem}: a pair needs ${stem}a then ${stem}b`);
  return [...repeated, ...unpaired];
}

export function parseGolden(text: string): ParsedGolden {
  const sources = text.split(/\r?\n/);
  if (sources.at(-1) !== "") {
    return { kind: "error", problems: ["the golden file must end with a newline"] };
  }
  const offers: GoldenOffer[] = [];
  const problems: string[] = [];
  for (const [index, source] of sources.slice(0, -1).entries()) {
    if (source.startsWith(noteMark)) {
      continue;
    }
    const offer = parsedOffer(index + 1, source);
    if (typeof offer === "string") {
      problems.push(offer);
      continue;
    }
    offers.push(offer);
    problems.push(...offerProblems(offer));
  }
  problems.push(...setProblems(offers));
  return problems.length === 0 ? { kind: "ok", offers } : { kind: "error", problems };
}

export async function measureOffers(
  engine: UciEngine,
  offers: readonly GoldenOffer[],
): Promise<readonly MeasuredOffer[]> {
  const measured: MeasuredOffer[] = [];
  for (const offer of offers) {
    await engine.newGame();
    const search = await engine.search(positionCommand(offer.fen, []), drawCheckGo);
    const whiteScore = siteScore(search.info, offer.position.turn);
    const raw = whiteScore === undefined ? undefined : sideView(whiteScore, offer.position.turn);
    measured.push({ id: offer.id, raw, verdict: decide(offer.position, offer.stone, raw) });
  }
  return measured;
}

export function goldenDifferences(
  offers: readonly GoldenOffer[],
  measured: readonly MeasuredOffer[],
): readonly string[] {
  return offers.flatMap((offer, index) => {
    const found = scoreText(measured[index]?.raw);
    return found === scoreText(offer.raw) ? [] : [`${offer.id}: golden raw ${scoreText(offer.raw)}, measured ${found}`];
  });
}

function outcomeOf(offer: GoldenOffer, measured: MeasuredOffer): Outcome {
  const same = measured.verdict === offer.expect;
  if (offer.flips) {
    return same ? "sentinelHeld" : "expectedFlip";
  }
  return same ? "same" : "changed";
}

export function offerResults(
  offers: readonly GoldenOffer[],
  measured: readonly MeasuredOffer[],
): readonly OfferResult[] {
  return offers.flatMap((offer, index) => {
    const found = measured[index];
    return found === undefined ? [] : [{ offer, measured: found, outcome: outcomeOf(offer, found) }];
  });
}

function stoneScore(result: OfferResult): Score | undefined {
  const raw = result.measured.raw;
  return raw === undefined ? undefined : sideView(whiteView(raw, result.offer.position.turn), result.offer.stone);
}

function stoneCp(result: OfferResult): number | undefined {
  const own = stoneScore(result);
  return own?.kind === "cp" ? own.cp : undefined;
}

export function pairResults(results: readonly OfferResult[]): readonly PairResult[] {
  const byId = new Map(results.map((result) => [result.offer.id, result]));
  return [...goldenPairs(results.map((result) => result.offer)).keys()].map((stem) => {
    const a = byId.get(`${stem}a`);
    const b = byId.get(`${stem}b`);
    const cpA = a === undefined ? undefined : stoneCp(a);
    const cpB = b === undefined ? undefined : stoneCp(b);
    const gapCp = cpA === undefined || cpB === undefined ? undefined : Math.abs(cpA - cpB);
    return { ids: [`${stem}a`, `${stem}b`], gapCp, agrees: gapCp !== undefined && gapCp <= pairToleranceCp };
  });
}

export function drawsPass(results: readonly OfferResult[], pairs: readonly PairResult[]): boolean {
  return results.every((result) => result.outcome !== "changed") && pairs.every((pair) => pair.agrees);
}

const outcomeNotes: Readonly<Record<Outcome, string>> = {
  same: "",
  expectedFlip: "sentinel flipped, as only the 50-move scaling should make it: take it to Murphy",
  sentinelHeld: "sentinel held, as it should without the 50-move scaling",
  changed: "CHANGED",
};

export function formatResults(results: readonly OfferResult[], pairs: readonly PairResult[]): string {
  const header = "id\texpect\tverdict\tgolden stone-view\tmeasured stone-view\tnote";
  const rows = results.map((result) =>
    [
      result.offer.id,
      result.offer.expect,
      result.measured.verdict,
      scoreText(result.offer.stoneView),
      scoreText(stoneScore(result)),
      outcomeNotes[result.outcome],
    ].join("\t"),
  );
  const pairRows = pairs.map(
    (pair) =>
      `pair ${pair.ids.join("/")}: ${pair.gapCp === undefined ? "not both cp" : `${pair.gapCp} cp apart`}, ` +
      `${pair.agrees ? "within" : "beyond"} ${pairToleranceCp} cp`,
  );
  return [header, ...rows, ...pairRows].join("\n");
}
