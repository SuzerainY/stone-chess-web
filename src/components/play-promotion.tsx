"use client";

import "./promotion-choice.css";

import type { Color, SquareName } from "chessops/types";
import { createElement, useEffect, useEffectEvent, useRef, type CSSProperties, type RefObject } from "react";

import { promotionColumn, type ColumnChoice } from "@/components/promotion-column";
import { playContent } from "@/content/play";
import type { PromotionRole } from "@/game/moves";

const copy = playContent.game;
const squarePercent = 100 / 8;

type PromotionPickerProps = {
  readonly to: SquareName;
  readonly color: Color;
  readonly orientation: Color;
  readonly onPick: (role: PromotionRole) => void;
  readonly onCancel: () => void;
};

function PieceImage({ role, color }: { role: PromotionRole; color: Color }) {
  return createElement("piece", { className: `${role} ${color}` });
}

function placement(choice: ColumnChoice): CSSProperties {
  return { left: `${choice.column * squarePercent}%`, top: `${choice.row * squarePercent}%` };
}

function useDismissal(root: RefObject<HTMLElement | null>, onCancel: () => void) {
  const cancel = useEffectEvent(onCancel);

  useEffect(() => {
    function cancelOutside(event: Event) {
      if (!(event.target instanceof Node && root.current?.contains(event.target))) {
        cancel();
      }
    }
    function cancelOnEscape(event: KeyboardEvent) {
      if (event.key === "Escape") {
        cancel();
      }
    }
    document.addEventListener("pointerdown", cancelOutside, true);
    document.addEventListener("focusin", cancelOutside);
    document.addEventListener("keydown", cancelOnEscape);
    return () => {
      document.removeEventListener("pointerdown", cancelOutside, true);
      document.removeEventListener("focusin", cancelOutside);
      document.removeEventListener("keydown", cancelOnEscape);
    };
  }, [root]);
}

export function PromotionPicker({ to, color, orientation, onPick, onCancel }: PromotionPickerProps) {
  const root = useRef<HTMLDivElement>(null);
  useDismissal(root, onCancel);

  return (
    <div ref={root} role="dialog" aria-label={copy.promotionLabel} className="absolute inset-0 z-10">
      <div className="cg-wrap size-full">
        {promotionColumn(to, color, orientation).map((choice, index) => (
          <button
            key={choice.role}
            type="button"
            autoFocus={index === 0}
            aria-label={copy.promotionRoles[choice.role]}
            style={placement(choice)}
            onClick={() => onPick(choice.role)}
            className="promotion-choice absolute z-10 size-1/8 rounded-full bg-radial from-white to-zinc-400 outline-none hover:from-orange-500 hover:to-orange-700 focus-visible:from-orange-500 focus-visible:to-orange-700 focus-visible:ring-3 focus-visible:ring-white"
          >
            <PieceImage role={choice.role} color={color} />
          </button>
        ))}
        <button
          type="button"
          aria-label={copy.promotionCancel}
          onClick={onCancel}
          className="absolute inset-0 cursor-default bg-black/50 outline-none focus-visible:ring-3 focus-visible:ring-white focus-visible:ring-inset"
        />
      </div>
    </div>
  );
}
