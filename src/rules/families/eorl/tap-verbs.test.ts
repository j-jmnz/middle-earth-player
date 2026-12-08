import { describe, expect, it } from "vitest";

import type { Discount } from "../../core/discount-types.ts";
import { playCost } from "../../player/attach.ts";
import { idOf, tableFromLayout } from "../../../../test/harness/scene-kit.ts";

// Rules: rr.cost, rr.keywords, rr.lasting-effects (data/rules/entries.json); ledger lines 301002:A:1 and 301004:A:2.
// The discount fields The Aldburg Plot's player cards add (src/rules/core/discount-types.ts): `cardId` (only that card spends it), `round` (only in that round) and `secrecy` (it counts while the threat is 20 or less).
// Deeping Defender (300009) costs 2; Rammas Lookout (300014) costs 2 too.
const DEFENDER = "300009";
const LOOKOUT = "300014";

function table() {
  const made = tableFromLayout("ambush-at-erelas", { heroes: [{ code: "300003", seat: 0, resources: 3 }], hand: [DEFENDER, LOOKOUT], phase: "Planning" }, { extra: ["300003", DEFENDER, LOOKOUT] });
  return { ...made, defender: idOf(made.state, DEFENDER), lookout: idOf(made.state, LOOKOUT) };
}

const base = (id: string): Discount => ({ seat: 0, sourceId: id, pick: { type: "card", control: "you" }, amount: 1, until: "used" });

describe("Discount fields of the Aldburg Plot player cards", () => {
  it("301002:A:1 a discount with a cardId is spent by that card alone", () => {
    const t = table();
    const plain = playCost(t.state, t.defender, 0, t.ctx) ?? 0;
    const state = { ...t.state, discounts: [{ ...base(t.defender), amount: 2, cardId: t.lookout }] };
    expect(playCost(state, t.defender, 0, t.ctx)).toBe(plain);
    expect(playCost(state, t.lookout, 0, t.ctx)).toBe(Math.max(0, (playCost(t.state, t.lookout, 0, t.ctx) ?? 0) - 2));
  });

  it("301002:A:1 a discount of the first round is ignored in another round", () => {
    const t = table();
    const plain = playCost(t.state, t.defender, 0, t.ctx) ?? 0;
    const first = { ...t.state, round: 1, discounts: [{ ...base(t.defender), round: 1 }] };
    expect(playCost(first, t.defender, 0, t.ctx)).toBe(plain - 1);
    expect(playCost({ ...first, round: 2 }, t.defender, 0, t.ctx)).toBe(plain);
  });

  it("301004:A:2 a Secrecy discount counts while the threat is 20 or less and not above it", () => {
    const t = table();
    const plain = playCost(t.state, t.defender, 0, t.ctx) ?? 0;
    const state = { ...t.state, discounts: [{ ...base(t.defender), secrecy: true as const }] };
    const low = { ...state, seats: state.seats.map((seat) => ({ ...seat, threat: 20 })) };
    const high = { ...state, seats: state.seats.map((seat) => ({ ...seat, threat: 21 })) };
    expect(playCost(low, t.defender, 0, t.ctx)).toBe(plain - 1);
    expect(playCost(high, t.defender, 0, t.ctx)).toBe(plain);
  });
});
