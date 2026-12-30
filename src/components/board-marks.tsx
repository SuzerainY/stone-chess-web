import type { Color, SquareName } from "chessops/types";
import { parseSquare, squareFile, squareRank } from "chessops/util";
import type { ReactElement } from "react";

import type { BoardArrow, KeyEntry, KeyMark, MarkShape, SquareMark } from "@/archive/board";

const lastIndex = 7;
const ink = "#1b2126";
const halo = "#ffffff";

type Corner = { readonly x: number; readonly y: number };

export function squareCorner(square: SquareName, orientation: Color): Corner {
  const at = parseSquare(square);
  const [file, rank] = [squareFile(at), squareRank(at)];
  return orientation === "white" ? { x: file, y: lastIndex - rank } : { x: lastIndex - file, y: rank };
}

function center(square: SquareName, orientation: Color): Corner {
  const { x, y } = squareCorner(square, orientation);
  return { x: x + 0.5, y: y + 0.5 };
}

type Shape = Corner & { readonly ids: string };

function Outline({ x, y }: Shape) {
  return (
    <>
      <rect x={x + 0.06} y={y + 0.06} width={0.88} height={0.88} fill="none" stroke={halo} strokeWidth={0.12} />
      <rect x={x + 0.06} y={y + 0.06} width={0.88} height={0.88} fill="none" stroke={ink} strokeWidth={0.07} />
    </>
  );
}

function CornerTriangle({ x, y }: Shape) {
  return <polygon points={`${x},${y} ${x + 0.4},${y} ${x},${y + 0.4}`} fill={ink} stroke={halo} strokeWidth={0.03} />;
}

function Hatch({ x, y, ids }: Shape) {
  return <rect x={x} y={y} width={1} height={1} fill={`url(#${ids}-hatch)`} />;
}

function Dot({ x, y }: Shape) {
  return <circle cx={x + 0.78} cy={y + 0.78} r={0.15} fill={ink} stroke={halo} strokeWidth={0.05} />;
}

const shapes: Readonly<Record<MarkShape, (at: Shape) => ReactElement>> = {
  outline: Outline,
  corner: CornerTriangle,
  hatch: Hatch,
  dot: Dot,
};

function Mark({ mark, orientation, ids }: { mark: SquareMark; orientation: Color; ids: string }) {
  const Drawn = shapes[mark.shape];
  return <Drawn {...squareCorner(mark.square, orientation)} ids={ids} />;
}

function Arrow({ arrow, orientation, ids }: { arrow: BoardArrow; orientation: Color; ids: string }) {
  const [from, to] = [center(arrow.from, orientation), center(arrow.to, orientation)];
  const length = Math.hypot(to.x - from.x, to.y - from.y);
  const shorten = 0.3 / length;
  const end = { x: to.x - (to.x - from.x) * shorten, y: to.y - (to.y - from.y) * shorten };
  return (
    <line x1={from.x} y1={from.y} x2={end.x} y2={end.y} stroke={ink} strokeWidth={0.09} markerEnd={`url(#${ids}-arrow)`} />
  );
}

const layer = { position: "absolute", inset: 0, width: "100%", height: "100%", pointerEvents: "none" } as const;

export type MarkLayerProps = {
  readonly marks: readonly SquareMark[];
  readonly arrows: readonly BoardArrow[];
  readonly orientation: Color;
  readonly ids: string;
};

export function MarksBelow({ marks, orientation, ids }: MarkLayerProps) {
  const below = marks.filter((mark) => mark.shape === "hatch");
  return below.length === 0 ? null : (
    <svg viewBox="0 0 8 8" aria-hidden="true" style={{ ...layer, zIndex: 1 }}>
      <defs>
        <pattern id={`${ids}-hatch`} width={0.2} height={0.2} patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
          <rect width={0.2} height={0.2} fill={halo} fillOpacity={0.4} />
          <line x1={0} y1={0} x2={0} y2={0.2} stroke={ink} strokeWidth={0.055} strokeOpacity={0.75} />
        </pattern>
      </defs>
      {below.map((mark) => (
        <Mark key={`${mark.square} ${mark.shape}`} mark={mark} orientation={orientation} ids={ids} />
      ))}
    </svg>
  );
}

export function MarksAbove({ marks, arrows, orientation, ids }: MarkLayerProps) {
  const above = marks.filter((mark) => mark.shape !== "hatch");
  return above.length === 0 && arrows.length === 0 ? null : (
    <svg viewBox="0 0 8 8" aria-hidden="true" style={{ ...layer, zIndex: 3 }}>
      <defs>
        <marker id={`${ids}-arrow`} viewBox="0 0 4 4" refX={1} refY={2} markerWidth={4} markerHeight={4} orient="auto">
          <path d="M0,0 L4,2 L0,4 z" fill={ink} />
        </marker>
      </defs>
      {above.map((mark) => (
        <Mark key={`${mark.square} ${mark.shape}`} mark={mark} orientation={orientation} ids={ids} />
      ))}
      {arrows.map((arrow) => (
        <Arrow key={`${arrow.from}-${arrow.to}`} arrow={arrow} orientation={orientation} ids={ids} />
      ))}
    </svg>
  );
}

const keyIcons: Readonly<Record<KeyMark, ReactElement>> = {
  outline: <rect x={0.1} y={0.1} width={0.8} height={0.8} fill="none" stroke="currentColor" strokeWidth={0.1} />,
  corner: <polygon points="0.1,0.1 0.6,0.1 0.1,0.6" fill="currentColor" />,
  hatch: <path d="M0.1,0.5 L0.5,0.1 M0.1,0.9 L0.9,0.1 M0.5,0.9 L0.9,0.5" stroke="currentColor" strokeWidth={0.08} />,
  dot: <circle cx={0.5} cy={0.5} r={0.2} fill="currentColor" />,
  arrow: <path d="M0.1,0.5 L0.7,0.5 M0.55,0.3 L0.85,0.5 L0.55,0.7" fill="none" stroke="currentColor" strokeWidth={0.1} />,
};

export type MarkNames = Readonly<Record<KeyMark, string>>;

export function keyText(key: readonly KeyEntry[], names: MarkNames): string {
  return key.map((entry) => `${names[entry.mark]}: ${entry.label}.`).join(" ");
}

export function MarkKey({ entries, names }: { entries: readonly KeyEntry[]; names: MarkNames }) {
  return entries.length === 0 ? null : (
    <ul className="mt-2 space-y-0.5 text-left text-xs hyphens-manual" aria-hidden="true">
      {entries.map((entry) => (
        <li key={entry.mark} className="flex items-baseline gap-1.5">
          <svg viewBox="0 0 1 1" className="size-3 shrink-0 self-center text-foreground">
            {keyIcons[entry.mark]}
          </svg>
          <span>
            <span className="font-medium text-foreground">{names[entry.mark]}:</span> {entry.label}
          </span>
        </li>
      ))}
    </ul>
  );
}
