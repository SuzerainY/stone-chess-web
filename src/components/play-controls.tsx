"use client";

import type { Chess } from "chessops/chess";
import type { NormalMove } from "chessops/types";
import { CheckIcon, XIcon } from "lucide-react";
import {
  useEffect,
  useEffectEvent,
  useId,
  useRef,
  useState,
  type FormEvent,
  type KeyboardEvent,
  type ReactNode,
  type RefObject,
} from "react";
import { flushSync } from "react-dom";

import { resignConfirmArmed } from "@/components/resign-confirm";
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

function StackedState({ shown, children }: { shown: boolean; children: ReactNode }) {
  return (
    <span inert={!shown} className={`col-start-1 row-start-1 flex justify-between gap-0.5 ${shown ? "" : "opacity-0"}`}>
      {children}
    </span>
  );
}

function ignoreHeldKey(event: KeyboardEvent) {
  if (event.repeat) {
    event.preventDefault();
  }
}

function useEscapeCloses(open: boolean, onClose: () => void) {
  const close = useEffectEvent(onClose);

  useEffect(() => {
    if (!open) {
      return;
    }
    function closeOnEscape(event: globalThis.KeyboardEvent) {
      if (event.key === "Escape") {
        event.preventDefault();
        close();
      }
    }
    document.addEventListener("keydown", closeOnEscape, true);
    return () => document.removeEventListener("keydown", closeOnEscape, true);
  }, [open]);
}

function ResignButton({ controller }: { controller: PlayController }) {
  const [confirming, setConfirming] = useState(false);
  const resign = useRef<HTMLButtonElement>(null);
  const confirm = useRef<HTMLButtonElement>(null);
  const shownAt = useRef(0);
  useEscapeCloses(confirming, () => show(false, resign));

  function show(next: boolean, focus: RefObject<HTMLButtonElement | null>) {
    flushSync(() => setConfirming(next));
    focus.current?.focus();
  }

  function open(timeStamp: number) {
    shownAt.current = timeStamp;
    show(true, confirm);
  }

  function confirmResign(timeStamp: number) {
    if (resignConfirmArmed(shownAt.current, timeStamp)) {
      controller.resign();
    }
  }

  return (
    <span className="grid">
      <StackedState shown={!confirming}>
        <Button ref={resign} variant="outline" className="grow" onClick={(event) => open(event.timeStamp)}>
          {copy.resign}
        </Button>
      </StackedState>
      <StackedState shown={confirming}>
        <Button
          ref={confirm}
          variant="destructive"
          size="icon"
          aria-label={copy.resignConfirm}
          title={copy.resignConfirm}
          onClick={(event) => confirmResign(event.timeStamp)}
          onKeyDown={ignoreHeldKey}
        >
          <CheckIcon />
        </Button>
        <Button
          variant="outline"
          size="icon"
          aria-label={copy.resignCancel}
          title={copy.resignCancel}
          onClick={() => show(false, resign)}
        >
          <XIcon />
        </Button>
      </StackedState>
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
  readonly onMove: (move: NormalMove) => void;
};

export function MoveInput({ position, enabled, onMove }: MoveInputProps) {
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
    onMove(move);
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
