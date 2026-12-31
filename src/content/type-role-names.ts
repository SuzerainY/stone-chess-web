import type { KeyNames } from "@/archive/type-marks";

const sharedRoleNames: Readonly<Record<string, string>> = {
  attacks: "attacked square",
  "no pawn on": "files checked for pawns",
  "no own pawn on": "files checked for own pawns",
};

const typeRoleNames: Readonly<Record<string, Readonly<Record<string, string>>>> = {
  "backward-pawn": {
    "pawn beside it": "own pawn beside it",
    attacker: "enemy pawn attacking the square in front",
  },
};

export const typeRoleName = (type: string, role: string): string => typeRoleNames[type]?.[role] ?? sharedRoleNames[role] ?? role;

export const arrowRoleName = "a check counted by the rule";

export const typeKeyNames = (type: string): KeyNames => ({ roleName: (role) => typeRoleName(type, role), arrow: arrowRoleName });
