import type { Dests, Key } from "@lichess-org/chessground/types";
import type { Chess } from "chessops/chess";
import { chessgroundDests, chessgroundMove } from "chessops/compat";
import { makeFen } from "chessops/fen";
import type { Color, NormalMove, SquareName } from "chessops/types";
import { useMemo, useRef, useState, type ReactNode } from "react";

import { BoardFrame } from "@/components/board-frame";
import { PlayBoard, type BoardEvents, type PlayBoardHandle } from "@/components/play-board";
import { PromotionPicker } from "@/components/play-promotion";
import {
  boardMoveStep,
  noPick,
  picked,
  premoveCleared,
  premoveSet,
  type PromotionPick,
} from "@/components/promotion-pick";
import { boardMove, needsPromotion, type PromotionRole } from "@/game/moves";

const noDests: Dests = new Map();

type PlayMove = (move: NormalMove) => void;

type Picking = Extract<PromotionPick, { readonly kind: "picking" }>;

type MoveBoardProps = {
  readonly label: string;
  readonly position: Chess;
  readonly ply: number;
  readonly lastMove: NormalMove | undefined;
  readonly orientation: Color;
  readonly mover: Color;
  readonly canMove: boolean;
  readonly locked?: boolean;
  readonly onMove: PlayMove;
  readonly onPremove?: PlayMove;
  readonly arrow?: NormalMove;
  readonly beside?: ReactNode;
};

function isSquare(key: Key): key is SquareName {
  return key !== "a0";
}

function showsPicker(pick: PromotionPick, canMove: boolean): pick is Picking {
  return pick.kind === "picking" && (pick.premove || canMove);
}

function picksMove(pick: PromotionPick): boolean {
  return pick.kind === "picking" && !pick.premove;
}

export function MoveBoard({
  label,
  position,
  ply,
  lastMove,
  orientation,
  mover,
  canMove,
  locked = false,
  onMove,
  onPremove = onMove,
  arrow,
  beside,
}: MoveBoardProps) {
  const [pick, setPick] = useState<PromotionPick>(noPick);
  const [revision, setRevision] = useState(0);
  const board = useRef<PlayBoardHandle>(null);
  const dests = useMemo(() => (canMove ? chessgroundDests(position) : noDests), [canMove, position]);
  const shownMove = useMemo(() => (lastMove === undefined ? undefined : chessgroundMove(lastMove)), [lastMove]);

  function playBoardMove(from: Key, to: Key, play: PlayMove) {
    if (!isSquare(from) || !isSquare(to)) {
      return;
    }
    const step = boardMoveStep(pick, from, to, needsPromotion(position, from, to));
    if (step.kind === "pick") {
      setPick(step.pick);
      return;
    }
    setPick(noPick);
    play(boardMove(position, from, to, step.role));
  }

  const events: BoardEvents = {
    onMove: (from, to) => playBoardMove(from, to, onMove),
    onPremove: (from, to) => playBoardMove(from, to, onPremove),
    onPremoveSet: (from, to) => {
      if (isSquare(from) && isSquare(to)) {
        setPick(premoveSet(from, to, needsPromotion(position, from, to)));
      }
    },
    onPremoveUnset: () => setPick(premoveCleared),
  };

  function promote(role: PromotionRole) {
    setPick(picked(pick, role));
    if (pick.kind === "picking" && !pick.premove) {
      onMove(boardMove(position, pick.from, pick.to, role));
    }
  }

  function cancelPromotion() {
    setPick(noPick);
    board.current?.cancelPremove();
    setRevision((count) => count + 1);
  }

  return (
    <BoardFrame orientation={orientation} beside={beside}>
      <div className="relative isolate">
        <div role="img" aria-label={label} className="aspect-square w-full">
          <PlayBoard
            fen={makeFen(position.toSetup())}
            ply={ply}
            orientation={orientation}
            turnColor={position.turn}
            movable={locked || picksMove(pick) ? undefined : mover}
            dests={dests}
            lastMove={shownMove}
            check={position.isCheck()}
            revision={revision}
            events={events}
            arrow={arrow}
            ref={board}
          />
        </div>
        {showsPicker(pick, canMove) ? (
          <PromotionPicker
            to={pick.to}
            color={mover}
            orientation={orientation}
            onPick={promote}
            onCancel={cancelPromotion}
          />
        ) : null}
      </div>
    </BoardFrame>
  );
}
