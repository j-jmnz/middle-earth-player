// Rules: rr.constant-ability, rr.cannot, rr.reveal, rr.in-play-and-out-of-play, rr.step-6-4-1 (data/rules/entries.json); ledger lines 305168:A:2, 305155:A:2
import { describe, expect } from "vitest";

import { lineSpec } from "../../../../test/harness/line-spec.ts";
import { fight, idOf, legalIntents, opened, run, tableFromLayout, where, type Layout } from "../../../../test/harness/scene-kit.ts";
import { settle } from "../../../rules/engine/machine.ts";
import { syncConstants } from "../../../rules/interpret/constants.ts";
import { runInstruction } from "../../../rules/interpret/interpret.ts";

// Massing at the Isen's check on a table from the scene kit: the Massing deck is the set-aside cards with the trait Massing (the Warchief 305155 and The Far Bank 305156 are the two used here).
const MASSING = "305168";
const table = (layout: Layout, effects: Parameters<typeof tableFromLayout>[2]) => {
  const made = tableFromLayout("mustering-of-the-rohirrim", { stage: "305179", ...layout } as Layout, effects);
  return { ...made, state: syncConstants(made.state, made.ctx) };
};
const tokens = (state: ReturnType<typeof run>): number => state.cards[idOf(state, MASSING)]?.damage ?? 0;

describe("Massing at the Isen, the Massing deck from the first reveal to the loss", () => {
  lineSpec("305168:A:2", "5 tokens come off and a Massing card is revealed each time, and the players lose after the removal when the Massing deck is empty, with no window and no legal intent left", (effects) => {
    const made = table({ staging: [{ code: MASSING, damage: 3 }], setAside: ["305155", "305156"] }, { effects });
    // The instruction runs with the round stopped and the table settled, as `run` does, and the state is kept as the engine leaves it (`run` gives an earlier window back).
    const place = (state: ReturnType<typeof run>, amount: number) => settle(runInstruction({ ...state, window: null, mode: "stopped" }, { verb: "PlaceDamageOn", code: MASSING, amount }, { seat: 0, sourceId: null }, made.ctx, []), made.ctx, []);
    const four = place(made.state, 1);
    expect(tokens(four)).toBe(4);
    expect([where(four, "305155"), where(four, "305156")]).toEqual(["setAside", "setAside"]);
    const first = place(four, 1);
    expect(tokens(first)).toBe(0);
    expect([where(first, "305155"), where(first, "305156")].filter((zone) => zone === "staging")).toHaveLength(1);
    expect(first.lost).toBe(false);
    const second = place(first, 5);
    expect([where(second, "305155"), where(second, "305156")]).toEqual(["staging", "staging"]);
    expect(second.lost).toBe(false);
    const third = place(second, 5);
    // The 5 tokens are taken off first, and then the players lose: the verdict leaves no window and nothing to do.
    expect(tokens(third)).toBe(0);
    expect(third.lost).toBe(true);
    expect(third.window).toBeNull();
    expect(legalIntents(third, made.ctx)).toEqual([]);
  });

  lineSpec("305168:A:2", "a count of 10 reveals two Massing cards, one for each 5 tokens, and one of 9 reveals only one", (effects) => {
    const revealed = (damage: number): number => {
      const made = table({ staging: [{ code: MASSING, damage: 0 }], setAside: ["305155", "305156"] }, { effects });
      const done = run(made, made.state, { verb: "PlaceDamageOn", code: MASSING, amount: damage });
      return [where(done, "305155"), where(done, "305156")].filter((zone) => zone === "staging").length;
    };
    expect(revealed(9)).toBe(1);
    expect(revealed(10)).toBe(2);
  });

  lineSpec("305168:A:2", "the 5th token the Warchief places as his attack begins reveals the Massing card when that attack has ended: his attack is made once, his Forced runs once and the Massing attack of Bitter Betrayal follows", (effects) => {
    const made = table({ phase: "Combat", staging: [{ code: MASSING, damage: 4 }], engaged: ["305155"], setAside: ["305157"], play: ["ally"] }, { effects });
    const asked = fight(made, opened(made), (state) => state.window?.kind === "defense");
    // The Warchief's attack is in progress, its defender is to be named, and the card is not revealed yet: no second attack starts inside this one.
    expect(asked.state.pendingAttack?.enemyId).toBe(idOf(asked.state, "305155"));
    expect(tokens(asked.state)).toBe(5);
    expect(where(asked.state, "305157")).toBe("setAside");
    // The attack ends (nobody defends), then the check removes the 5 tokens and reveals Bitter Betrayal, whose attack is the ally's.
    const ended = fight(made, asked, (state) => state.pendingAttack?.enemyId === idOf(state, "ally"));
    expect(tokens(ended.state)).toBe(0);
    expect(where(ended.state, "305155")).toBe("engaged");
    // The ally's attack ends and the ally leaves the game; the Warchief's Forced did not run again (no token).
    const done = fight(made, ended, (state) => where(state, "ally") === "removed");
    expect(tokens(done.state)).toBe(0);
    expect(where(done.state, "305155")).toBe("engaged");
    expect(where(done.state, "305157")).toBe("victory");
  });
});
