import type { Color, ResultStatus } from "./game";

export type Outcome = "won" | "lost" | "drawn";

export type ResultWording = Readonly<Record<Outcome, string>>;

export type ResultCopy = {
  readonly scores: Readonly<Record<Color | "none", string>>;
  readonly sentences: Readonly<Record<ResultStatus, ResultWording>>;
};

export type GameResult = {
  readonly score: string;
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
  return {
    score: copy.scores[winner ?? "none"],
    sentence: copy.sentences[status][outcomeOf(winner, botColor)],
  };
}
