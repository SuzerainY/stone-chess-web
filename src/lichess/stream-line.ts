import { decodeEnd, decodeHead, type GameEnd, type GameHead } from "./game";
import { isObject, parseJson } from "./json";
import { decodePosition, type Position } from "./position";

export type StreamLine =
  | { readonly kind: "head"; readonly head: GameHead }
  | { readonly kind: "position"; readonly position: Position }
  | { readonly kind: "end"; readonly end: GameEnd }
  | { readonly kind: "flush" };

const flush: StreamLine = { kind: "flush" };

function lineOf<T>(value: T | undefined, wrap: (value: T) => StreamLine): StreamLine | undefined {
  return value === undefined ? undefined : wrap(value);
}

export function decodeStreamLine(text: string, botId: string): StreamLine | undefined {
  const json = parseJson(text);
  if (!isObject(json)) {
    return undefined;
  }
  if (Object.keys(json).length === 0) {
    return flush;
  }
  if ("status" in json) {
    return lineOf(decodeEnd(json), (end) => ({ kind: "end", end }));
  }
  if ("id" in json) {
    return lineOf(decodeHead(json, botId), (head) => ({ kind: "head", head }));
  }
  return lineOf(decodePosition(json), (position) => ({ kind: "position", position }));
}
