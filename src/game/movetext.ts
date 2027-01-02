import type { PgnNodeData } from "chessops/pgn";

const nullMove = "--";
const unreadMark = "\u0000unread ";
const figurineLetters = "KQRBN";
const firstFigurine = 0x2654;
const figurineRoles = 6;

const segmentPattern = new RegExp(
  [
    String.raw`(?<comment>\{[^}]*\}?)`,
    String.raw`;(?<lineComment>[^\n]*)`,
    String.raw`(?<unmoved>^%[^\n]*|^[ \t]*\[(?:[^\n]*\]|[^\n]*))`,
    String.raw`(?<figurine>[\u2654-\u265f])\ufe0e?\ufe0f?`,
    String.raw`(?<lead>[\p{L}:×]{0,8}?)(?<move>[NBKRQ]?[a-h]?[1-8]?[-x]?[a-h][1-8](?:=?[nbrqkNBRQK])?[+#]?)`,
  ].join("|"),
  "gmu",
);

const pawnLead = "P";
const doubledFile = /^([a-h])\1/;

type Segment = {
  readonly lineComment?: string;
  readonly figurine?: string;
  readonly lead?: string;
  readonly move?: string;
};

function figurineLetter(figurine: string): string {
  return figurineLetters[(figurine.charCodeAt(0) - firstFigurine) % figurineRoles] ?? "";
}

function readable(lead: string, move: string): boolean {
  return (lead === "" || lead === pawnLead) && !doubledFile.test(move);
}

function rewritten(segment: string, { lineComment, figurine, lead = "", move }: Segment): string {
  if (lineComment !== undefined) {
    return `{${lineComment.replaceAll("}", "")}}`;
  }
  if (figurine !== undefined) {
    return figurineLetter(figurine);
  }
  return move === undefined || readable(lead, move) ? segment : ` ${nullMove} {${unreadMark}${segment}} `;
}

export function parserText(pgn: string): string {
  return pgn.replaceAll(segmentPattern, (segment, ...rest) => rewritten(segment, rest.at(-1) as Segment));
}

export function unreadMove({ san, comments }: PgnNodeData): string | undefined {
  const first = comments?.[0];
  return san === nullMove && first?.startsWith(unreadMark) ? first.slice(unreadMark.length) : undefined;
}
