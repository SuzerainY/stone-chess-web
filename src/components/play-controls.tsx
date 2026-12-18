"use client";

import type { Chess } from "chessops/chess";
import { useId, useState, type FormEvent } from "react";

import { Button } from "@/components/ui/button";
import { playContent } from "@/content/play";
import { legalMoveFromText } from "@/game/moves";
import type { PlayController } from "@/play/controller";
import type { DrawOfferStatus } from "@/play/draw-offer";

const copy = playContent.game;

type GameControlsProps = {
  readonly controller: PlayController;
  readonly canTakeBack: boolean;
  readonly canOfferDraw: boolean;
  readonly drawOffer: DrawOfferStatus;
};

function ResignButton({ controller }: { controller: PlayController }) {
  const [confirming, setConfirming] = useState(false);
  if (!confirming) {
    return (
      <Button variant="outline" onClick={() => setConfirming(true)}>
        {copy.resign}
      </Button>
    );
  }
  return (
    <span className="flex gap-2">
      <Button variant="destructive" onClick={controller.resign}>
        {copy.resignConfirm}
      </Button>
      <Button variant="ghost" onClick={() => setConfirming(false)}>
        {copy.resignCancel}
      </Button>
    </span>
  );
}

export function GameControls({ controller, canTakeBack, canOfferDraw, drawOffer }: GameControlsProps) {
  return (
    <div className="flex flex-col gap-2">
      <div className="flex flex-wrap gap-2">
        <Button variant="outline" disabled={!canTakeBack} onClick={controller.takeBack}>
          {copy.takeback}
        </Button>
        <Button variant="outline" disabled={!canOfferDraw} onClick={controller.offerDraw}>
          {copy.offerDraw}
        </Button>
        <ResignButton controller={controller} />
      </div>
      <p role="status" className="min-h-5 text-sm text-muted-foreground">
        {copy.drawOffer[drawOffer]}
      </p>
    </div>
  );
}

type MoveInputProps = {
  readonly position: Chess;
  readonly enabled: boolean;
  readonly controller: PlayController;
};

export function MoveInput({ position, enabled, controller }: MoveInputProps) {
  const [text, setText] = useState("");
  const [error, setError] = useState<string>();
  const inputId = useId();
  const hintId = useId();

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const move = legalMoveFromText(position, text);
    if (move === undefined) {
      setError(copy.illegalMove(text.trim()));
      return;
    }
    controller.move(move);
    setText("");
    setError(undefined);
  }

  return (
    <form onSubmit={submit} className="flex flex-col gap-1">
      <label htmlFor={inputId} className="text-sm font-medium">
        {copy.moveInputLabel}
      </label>
      <div className="flex gap-2">
        <input
          id={inputId}
          value={text}
          onChange={(event) => setText(event.target.value)}
          disabled={!enabled}
          aria-describedby={hintId}
          aria-invalid={error !== undefined}
          autoComplete="off"
          autoCapitalize="off"
          spellCheck={false}
          className="h-8 w-36 rounded-lg border bg-background px-2.5 font-mono text-sm disabled:opacity-50"
        />
        <Button type="submit" variant="outline" disabled={!enabled || text.trim() === ""}>
          {copy.moveInputSubmit}
        </Button>
      </div>
      <p id={hintId} className="text-xs text-muted-foreground">
        {error ?? copy.moveInputHint}
      </p>
    </form>
  );
}
