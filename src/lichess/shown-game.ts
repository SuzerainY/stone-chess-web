import type { Color, GameHead, ResultStatus } from "./game";
import type { Opening } from "./opening";
import type { Position } from "./position";

export type LiveGame = {
  readonly head: GameHead;
  readonly timeControl: string | undefined;
  readonly position: Position;
  readonly opening: Opening | undefined;
};

export type FinishedGame = LiveGame & {
  readonly status: ResultStatus;
  readonly winner: Color | undefined;
};
