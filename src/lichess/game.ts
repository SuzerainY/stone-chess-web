import { isKeyOf, numberField, objectField, stringField, type JsonObject } from "./json";

export type Color = "white" | "black";

export type ByColor<T> = {
  readonly white: T;
  readonly black: T;
};

export const opposite: Readonly<Record<Color, Color>> = { white: "black", black: "white" };

export type Speed = "ultraBullet" | "bullet" | "blitz" | "rapid" | "classical" | "correspondence";

const speeds: Readonly<Record<Speed, true>> = {
  ultraBullet: true,
  bullet: true,
  blitz: true,
  rapid: true,
  classical: true,
  correspondence: true,
};

export type GameStatus =
  | "created"
  | "started"
  | "aborted"
  | "mate"
  | "resign"
  | "stalemate"
  | "timeout"
  | "draw"
  | "outoftime"
  | "cheat"
  | "noStart"
  | "unknownFinish"
  | "insufficientMaterialClaim"
  | "variantEnd";

const statuses: Readonly<Record<GameStatus, true>> = {
  created: true,
  started: true,
  aborted: true,
  mate: true,
  resign: true,
  stalemate: true,
  timeout: true,
  draw: true,
  outoftime: true,
  cheat: true,
  noStart: true,
  unknownFinish: true,
  insufficientMaterialClaim: true,
  variantEnd: true,
};

export type NoResultStatus = "created" | "started" | "aborted" | "noStart";

export type ResultStatus = Exclude<GameStatus, NoResultStatus>;

const noResultStatuses: Readonly<Record<NoResultStatus, true>> = {
  created: true,
  started: true,
  aborted: true,
  noStart: true,
};

export function hasResult(status: GameStatus): status is ResultStatus {
  return !isKeyOf(noResultStatuses, status);
}

export type Player = {
  readonly id: string;
  readonly name: string;
  readonly title: string | undefined;
  readonly rating: number | undefined;
  readonly provisional: boolean;
};

export type GameHead = {
  readonly id: string;
  readonly createdAt: number;
  readonly speed: Speed;
  readonly rated: boolean;
  readonly players: ByColor<Player>;
  readonly botColor: Color;
};

export type GameEnd = {
  readonly id: string;
  readonly status: GameStatus;
  readonly winner: Color | undefined;
};

const gameIdPattern = /^[A-Za-z0-9]{8}$/;

export function isGameId(value: string | undefined): value is string {
  return value !== undefined && gameIdPattern.test(value);
}

const colorKeys: Readonly<Record<Color, true>> = { white: true, black: true };

function decodePlayer(json: JsonObject | undefined): Player | undefined {
  const user = json === undefined ? undefined : objectField(json, "user");
  const id = user === undefined ? undefined : stringField(user, "id");
  const name = user === undefined ? undefined : stringField(user, "name");
  if (json === undefined || user === undefined || id === undefined || name === undefined) {
    return undefined;
  }
  return {
    id,
    name,
    title: stringField(user, "title"),
    rating: numberField(json, "rating"),
    provisional: json["provisional"] === true,
  };
}

function decodePlayers(json: JsonObject): ByColor<Player> | undefined {
  const players = objectField(json, "players");
  const white = decodePlayer(players === undefined ? undefined : objectField(players, "white"));
  const black = decodePlayer(players === undefined ? undefined : objectField(players, "black"));
  return white === undefined || black === undefined ? undefined : { white, black };
}

function botColorIn(players: ByColor<Player>, botId: string): Color | undefined {
  const colors = (["white", "black"] as const).filter((color) => players[color].id === botId);
  return colors.length === 1 ? colors[0] : undefined;
}

export function decodeHead(json: JsonObject, botId: string): GameHead | undefined {
  const id = stringField(json, "id");
  const createdAt = numberField(json, "createdAt");
  const speed = stringField(json, "speed");
  const rated = json["rated"];
  const players = decodePlayers(json);
  const botColor = players === undefined ? undefined : botColorIn(players, botId);
  if (!isGameId(id) || createdAt === undefined || !isKeyOf(speeds, speed) || typeof rated !== "boolean") {
    return undefined;
  }
  return players === undefined || botColor === undefined ? undefined : { id, createdAt, speed, rated, players, botColor };
}

function endOf(json: JsonObject, status: string | undefined): GameEnd | undefined {
  const id = stringField(json, "id");
  const winner = stringField(json, "winner");
  const winnerValid = winner === undefined || isKeyOf(colorKeys, winner);
  if (!isGameId(id) || !isKeyOf(statuses, status) || !winnerValid) {
    return undefined;
  }
  return { id, status, winner };
}

export function decodeEnd(json: JsonObject): GameEnd | undefined {
  const statusObject = objectField(json, "status");
  return endOf(json, statusObject === undefined ? undefined : stringField(statusObject, "name"));
}

export function decodeExportEnd(json: JsonObject): GameEnd | undefined {
  return endOf(json, stringField(json, "status"));
}

export function userIdOf(username: string): string {
  return username.toLowerCase();
}
