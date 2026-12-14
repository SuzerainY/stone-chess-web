import { numberField, objectField, stringField, type JsonObject } from "./json";

export type Opening = {
  readonly name: string;
  readonly ply: number;
};

export function decodeOpening(game: JsonObject): Opening | undefined {
  const opening = objectField(game, "opening");
  const name = opening === undefined ? undefined : stringField(opening, "name");
  const ply = opening === undefined ? undefined : numberField(opening, "ply");
  return name === undefined || ply === undefined ? undefined : { name, ply };
}

export function shownOpening(opening: Opening | undefined, shownPly: number): string | undefined {
  return opening !== undefined && opening.ply <= shownPly ? opening.name : undefined;
}
