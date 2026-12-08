import type { Color, ResultStatus } from "./game";

export type Outcome = "won" | "lost" | "drawn";

export type Wording = {
  readonly sentence: string;
  readonly scored: boolean;
};

export type ResultWording = Readonly<Record<Outcome, Wording>>;

export type ResultCopy = {
  readonly scores: Readonly<Record<Color | "none", string>>;
  readonly sentences: Readonly<Record<ResultStatus, ResultWording>>;
};

export type GameResult = {
  readonly score: string | undefined;
  readonly sentence: string;
};

const outcomeForBot: Readonly<Record<Color, Readonly<Record<Color, Outcome>>>> = {
  white: { white: "won", black: "lost" },
  black: { white: "lost", black: "won" },
};

export function outcomeOf(winner: Color | undefined, botColor: Color): Outcome {
  return winner === undefined ? "drawn" : outcomeForBot[botColor][winner];
}

export function resultOf(
  status: ResultStatus,
  winner: Color | undefined,
  botColor: Color,
  copy: ResultCopy,
): GameResult {
  const wording = copy.sentences[status][outcomeOf(winner, botColor)];
  return {
    score: wording.scored ? copy.scores[winner ?? "none"] : undefined,
    sentence: wording.sentence,
  };
}
