import { describe, expect, test } from "vitest";

import { arrowRoleName, typeKeyNames, typeRoleName } from "./type-role-names";

describe("the names of the roles a type board marks", () => {
  test("name a role the way one type words it, before the shared name", () => {
    expect(typeRoleName("backward-pawn", "attacker")).toBe("enemy pawn attacking the square in front");
  });

  test("fall back to the shared name, then to the role itself", () => {
    expect(typeRoleName("thin-shield", "attacks")).toBe("attacked square");
    expect(typeRoleName("thin-shield", "king")).toBe("king");
  });

  test("give a type's key its role names and the arrow's name", () => {
    const names = typeKeyNames("outpost");
    expect(names.roleName("attacks")).toBe("attacked square");
    expect(names.arrow).toBe(arrowRoleName);
  });
});
