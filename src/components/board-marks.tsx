import type { SquareName } from "chessops/types";
import { parseSquare, squareFile, squareRank } from "chessops/util";
import type { ReactElement } from "react";

import {
  markOrder,
  markRoles,
  type BoardArrow,
  type BoardMarks,
  type MarkKind,
  type SquareMark,
} from "@/archive/type-marks";

const topRank = 7;
const ink = "#1b2126";
const halo = "#ffffff";

type Corner = { readonly x: number; readonly y: number };

function corner(square: SquareName): Corner {
  const at = parseSquare(square);
  return { x: squareFile(at), y: topRank - squareRank(at) };
}

function center(square: SquareName): Corner {
  const { x, y } = corner(square);
  return { x: x + 0.5, y: y + 0.5 };
}

function Ring({ x, y }: Corner) {
  return (
    <>
      <rect x={x + 0.06} y={y + 0.06} width={0.88} height={0.88} fill="none" stroke={halo} strokeWidth={0.12} />
      <rect x={x + 0.06} y={y + 0.06} width={0.88} height={0.88} fill="none" stroke={ink} strokeWidth={0.07} />
    </>
  );
}

function Triangle({ x, y }: Corner) {
  return <polygon points={`${x},${y} ${x + 0.4},${y} ${x},${y + 0.4}`} fill={ink} stroke={halo} strokeWidth={0.03} />;
}

type Shape = Corner & { readonly ids: string };

function Hatch({ x, y, ids }: Shape) {
  return <rect x={x} y={y} width={1} height={1} fill={`url(#${ids}-hatch)`} />;
}

function Dot({ x, y }: Corner) {
  return <circle cx={x + 0.78} cy={y + 0.78} r={0.15} fill={ink} stroke={halo} strokeWidth={0.05} />;
}

const shapes: Readonly<Record<MarkKind, (at: Shape) => ReactElement>> = {
  piece: Ring,
  support: Triangle,
  area: Hatch,
  attacked: Dot,
};

export function MarkShape({ kind, at, ids }: { kind: MarkKind; at: Corner; ids: string }) {
  const Drawn = shapes[kind];
  return <Drawn {...at} ids={ids} />;
}

function Arrow({ arrow, ids }: { arrow: BoardArrow; ids: string }) {
  const [from, to] = [center(arrow.from), center(arrow.to)];
  const length = Math.hypot(to.x - from.x, to.y - from.y);
  const shorten = 0.3 / length;
  const end = { x: to.x - (to.x - from.x) * shorten, y: to.y - (to.y - from.y) * shorten };
  const head = `url(#${ids}-arrow)`;
  return <line x1={from.x} y1={from.y} x2={end.x} y2={end.y} stroke={ink} strokeWidth={0.09} markerEnd={head} />;
}

function marksOf(marks: BoardMarks, below: boolean): readonly SquareMark[] {
  return marks.squares.filter((mark) => (mark.kind === "area") === below);
}

const layer = { position: "absolute", inset: 0, width: "100%", height: "100%", pointerEvents: "none" } as const;

type LayerProps = { readonly marks: BoardMarks; readonly ids: string };

export function MarksBelow({ marks, ids }: LayerProps) {
  return (
    <svg viewBox="0 0 8 8" aria-hidden="true" style={{ ...layer, zIndex: 1 }}>
      <defs>
        <pattern
          id={`${ids}-hatch`}
          width={0.2}
          height={0.2}
          patternUnits="userSpaceOnUse"
          patternTransform="rotate(45)"
        >
          <rect width={0.2} height={0.2} fill={halo} fillOpacity={0.4} />
          <line x1={0} y1={0} x2={0} y2={0.2} stroke={ink} strokeWidth={0.055} strokeOpacity={0.75} />
        </pattern>
      </defs>
      {marksOf(marks, true).map((mark) => (
        <MarkShape key={`${mark.square} ${mark.kind}`} kind={mark.kind} at={corner(mark.square)} ids={ids} />
      ))}
    </svg>
  );
}

export function MarksAbove({ marks, ids }: LayerProps) {
  return (
    <svg viewBox="0 0 8 8" aria-hidden="true" style={{ ...layer, zIndex: 3 }}>
      <defs>
        <marker id={`${ids}-arrow`} viewBox="0 0 4 4" refX={1} refY={2} markerWidth={4} markerHeight={4} orient="auto">
          <path d="M0,0 L4,2 L0,4 z" fill={ink} />
        </marker>
      </defs>
      {marksOf(marks, false).map((mark) => (
        <MarkShape key={`${mark.square} ${mark.kind}`} kind={mark.kind} at={corner(mark.square)} ids={ids} />
      ))}
      {marks.arrows.map((arrow) => (
        <Arrow key={`${arrow.from}-${arrow.to}`} arrow={arrow} ids={ids} />
      ))}
    </svg>
  );
}

const legendIcons: Readonly<Record<MarkKind | "arrow", ReactElement>> = {
  piece: <rect x={0.1} y={0.1} width={0.8} height={0.8} fill="none" stroke="currentColor" strokeWidth={0.1} />,
  support: <polygon points="0.1,0.1 0.6,0.1 0.1,0.6" fill="currentColor" />,
  area: <path d="M0.1,0.5 L0.5,0.1 M0.1,0.9 L0.9,0.1 M0.5,0.9 L0.9,0.5" stroke="currentColor" strokeWidth={0.08} />,
  attacked: <circle cx={0.5} cy={0.5} r={0.2} fill="currentColor" />,
  arrow: <path d="M0.1,0.5 L0.7,0.5 M0.55,0.3 L0.85,0.5 L0.55,0.7" fill="none" stroke="currentColor" strokeWidth={0.1} />,
};

export type LegendRow = { readonly icon: MarkKind | "arrow"; readonly label: string; readonly roles: string };

export function legendRows(
  marks: BoardMarks,
  labels: Readonly<Record<MarkKind | "arrow", string>>,
  arrowRole: string,
  roleName: (role: string) => string,
): readonly LegendRow[] {
  const squares = markOrder.flatMap((kind) => {
    const roles = [...new Set(markRoles(marks, kind).map(roleName))];
    return roles.length === 0 ? [] : [{ icon: kind, label: labels[kind], roles: roles.join(", ") }];
  });
  return marks.arrows.length === 0 ? squares : [...squares, { icon: "arrow", label: labels.arrow, roles: arrowRole }];
}

export function legendText(rows: readonly LegendRow[]): string {
  return rows.map((row) => `${row.label}: ${row.roles}.`).join(" ");
}

export function MarkLegend({ rows }: { rows: readonly LegendRow[] }) {
  return rows.length === 0 ? null : (
    <ul className="mt-2 space-y-0.5 text-left text-xs hyphens-manual" aria-hidden="true">
      {rows.map((row) => (
        <li key={row.icon} className="flex items-baseline gap-1.5">
          <svg viewBox="0 0 1 1" className="size-3 shrink-0 self-center text-foreground">
            {legendIcons[row.icon]}
          </svg>
          <span>
            <span className="font-medium text-foreground">{row.label}:</span> {row.roles}
          </span>
        </li>
      ))}
    </ul>
  );
}
