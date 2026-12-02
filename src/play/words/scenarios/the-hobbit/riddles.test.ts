// Rules: hob.riddles, rr.effects (data/rules/entries.json); ledger lines 131074:A:1, 905707:A:1. The words of Gollum's attack on Bilbo Baggins: 905707:A:1 prints no "Do not deal a shadow card", so its attack says a shadow card is dealt; 131074:A:1's says none is.
import { describe, expect, it } from "vitest";

import { riddlesWords } from "./riddles.ts";

describe("riddlesWords GollumAttacksBilbo", () => {
  it("says a shadow card is dealt when the attack has one, and none when it has none", () => {
    expect(riddlesWords({ verb: "GollumAttacksBilbo", shadow: true })).toBe("Gollum attacks Bilbo Baggins and is dealt a shadow card. Only Bilbo can defend");
    expect(riddlesWords({ verb: "GollumAttacksBilbo" })).toBe("Gollum attacks Bilbo Baggins. No shadow card is dealt. Only Bilbo can defend");
  });
});
