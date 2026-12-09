import { describe, expect, it } from "vitest";

import { idOf, run, tableFromLayout } from "../../../../../test/harness/scene-kit.ts";
import { settle } from "../../../engine/machine.ts";
import type { EngineStep } from "../../../core/intents.ts";
import { syncConstants } from "../../../interpret/constants.ts";

// Rules: rr.constant-ability, rr.cannot, rr.reveal; ledger line 305168:A:2 (docs/scenarios/oaths-of-the-rohirrim/mustering-of-the-rohirrim.md, Readings: Massing at the Isen and the Massing deck). The Massing deck is the set-aside cards with the trait Massing; 305155 is Raven Clan Warchief (an enemy), 305156 The Far Bank (a location).
const table = (tokens: number, setAside: readonly string[]) => {
  const made = tableFromLayout("mustering-of-the-rohirrim", { stage: "305179", staging: [{ code: "305168", damage: tokens }], setAside });
  return { ...made, state: syncConstants(made.state, made.ctx) };
};
const settled = (made: ReturnType<typeof table>) => settle({ ...made.state, window: null, mode: "stopped" }, made.ctx, []);
const zone = (state: ReturnType<typeof settled>, code: string) => state.cards[idOf(state, code)]?.zone;

describe("Massing at the Isen: the constant check", () => {
  it("with 5 tokens removes them and reveals one Massing card, which goes where its type says", () => {
    const next = settled(table(5, ["305155"]));
    expect(next.cards[idOf(next, "305168")]?.damage).toBe(0);
    expect(zone(next, "305155")).toBe("staging");
    expect(next.lost).toBe(false);
  });

  it("names the card's own line as the cause of the reveal, not the staging step's rule", () => {
    const made = table(5, ["305155"]);
    const steps: EngineStep[] = [];
    // The settle runs the reveal frame to its end, so its step lands in `steps`.
    settle({ ...made.state, window: null, mode: "stopped" }, made.ctx, steps);
    const reveal = steps.find((step) => step.kind === "reveal");
    expect(reveal).toMatchObject({ kind: "reveal", cause: { line: "305168:A:2" } });
  });

  it("with 4 tokens does nothing", () => {
    const next = settled(table(4, ["305155"]));
    expect(next.cards[idOf(next, "305168")]?.damage).toBe(4);
    expect(zone(next, "305155")).toBe("setAside");
  });

  it("reveals again while 5 or more tokens remain, each pass removing 5", () => {
    const next = settled(table(11, ["305155", "305156"]));
    expect(next.cards[idOf(next, "305168")]?.damage).toBe(1);
    expect(zone(next, "305155")).toBe("staging");
    expect(zone(next, "305156")).toBe("staging");
    expect(next.lost).toBe(false);
  });

  it("takes the 5 tokens off first, then loses the game when no Massing card is left", () => {
    const next = settled(table(5, []));
    expect(next.cards[idOf(next, "305168")]?.damage).toBe(0);
    expect(next.lost).toBe(true);
  });

  it("a set-aside card that is no Massing card is not drawn", () => {
    const next = settled(table(5, ["305160"]));
    expect(next.lost).toBe(true);
    expect(zone(next, "305160")).toBe("setAside");
  });

  it("is checked when a token is placed by an effect", () => {
    const made = table(4, ["305155"]);
    const placed = run(made, made.state, { verb: "PlaceDamageOn", code: "305168", amount: 1 });
    expect(placed.cards[idOf(placed, "305168")]?.damage).toBe(0);
    expect(zone(placed, "305155")).toBe("staging");
  });
});
