import { describe, expect, it } from "vitest";

import { familyCombatInstead } from "../../interpret/family-hooks.ts";
import { idleScenario } from "../../core/test-fixture.ts";
import { composeParts, type FellPart } from "./compose.ts";

// Rules: rr.damage (the combat damage a card replaces; the Fell Summer scenarios' hooks).
const state = idleScenario(1);
const ctx = { effects: [], cards: new Map() };
const part = (combat: FellPart["combat"]): FellPart => ({ verbs: [], run: () => null, combat });

describe("composing the parts of the fellsummer family", () => {
  it("takes the first part's replacement of combat damage, and none when no part has one", () => {
    const replaced = { ...state, seed: 9 };
    const family = composeParts("x", [part({ instead: () => null }), part({ instead: () => replaced })]);
    expect(familyCombatInstead(state, "e", "c", 2, ctx, [], [family])).toBe(replaced);
    expect(familyCombatInstead(state, "e", "c", 2, ctx, [], [composeParts("y", [part(undefined)])])).toBeNull();
  });
});
