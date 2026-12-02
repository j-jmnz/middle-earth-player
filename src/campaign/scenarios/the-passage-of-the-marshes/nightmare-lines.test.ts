// Rules: mec112.mire, mec112.gollum-smeagol, rr.forced, rr.travel, rr.cannot, rr.explored, rr.search, rr.shadow-effects, rr.first-player (data/rules/entries.json); ledger lines 907001:A:2, 907002:A:1, 907002:A:3, 907003:A:1, 907003:A:2, 907003:A:3, 907004:A:1, 907005:A:1,
// 907005:A:3, 907006:A:2, 907006:A:3, 907008:A:2, 907008:A:3. What a card-spec row cannot hold on the Passage of the Marshes Nightmare deck: a record that leaves a case alone (a row that holds without the records is no row), the discards at Mire X, the seat a search belongs to,
// the Fellowship cost of Candle-lit Pool and the bar on the engaged seat alone. Each test title starts with the line it covers (scripts/checks/spec-coverage.test.ts).
import { describe, expect, it } from "vitest";

import { EFFECTS } from "../../../effects/index.ts";
import { heldAmount, type ScenarioState } from "../../../rules/core/state.ts";
import { settle } from "../../../rules/engine/machine.ts";
import { runInstruction } from "../../../rules/interpret/interpret.ts";
import { syncConstants } from "../../../rules/interpret/constants.ts";
import { travelCostUnpayable } from "../../../rules/interpret/restrictions.ts";
import { playedLayout } from "../../../../test/harness/card-spec-play.ts";
import { engagedCodes, idOf, resolveRecords, tableFromLayout, type Layout } from "../../../../test/harness/scene-kit.ts";
import { announce, attack, damageOn, offers, resourcesOn, reveal, rowProblems, threat, zone, type Row } from "../../../../test/harness/card-spec.ts";

const ID = "the-passage-of-the-marshes";
const at = (layout: Layout = {}) => tableFromLayout(ID, layout);
const holds = (row: Row): void => expect(rowProblems(ID, row, EFFECTS)).toEqual([]);
const rest = (state: ScenarioState, ctx: ReturnType<typeof at>["ctx"]): ScenarioState => settle({ ...state, window: null, mode: "stopped" }, ctx, []);
// One more mire token on the location, as the refresh step places it: at X tokens the location is discarded by Mire.
const mire = (made: ReturnType<typeof at>, id: string): ScenarioState => rest(runInstruction(made.state, { verb: "PlaceMireToken", on: "self", amount: 1 }, { seat: 0, sourceId: id }, made.ctx, []), made.ctx);
const discardedAt = (code: string, held: number): boolean => {
  const made = at({ staging: [{ code, resources: held }], deck: ["f0", "f0"] });
  return mire(made, idOf(made.state, code)).cards[idOf(made.state, code)]?.zone === "encounterDiscard";
};

describe("The Passage of the Marshes Nightmare setup card", () => {
  it("907001:A:2 raises each player's threat by 0 for a location with no Mire value", () =>
    holds({ line: "907001:A:2", layout: { seats: 2, nightmare: "907001", staging: ["place"] }, act: announce("locationExplored", "place"), expect: [threat(28, 0), threat(28, 1)] }));
  it("907001:A:2 hears no exploring of the active location", () =>
    holds({ line: "907001:A:2", layout: { seats: 2, nightmare: "907001", discard: ["907003"] }, act: announce("activeExplored", "907003"), expect: [threat(28, 0), threat(28, 1)] }));
});

describe("the Mire keyword of the Nightmare locations", () => {
  it("907002:A:1 Festering Mire is discarded by Mire at 2 mire tokens, not at 1", () => {
    expect(discardedAt("907002", 1)).toBe(true);
    expect(discardedAt("907002", 0)).toBe(false);
  });
  it("907003:A:1 Candle-lit Pool is discarded by Mire at 3 mire tokens, not at 2", () => {
    expect(discardedAt("907003", 2)).toBe(true);
    expect(discardedAt("907003", 1)).toBe(false);
  });
  it("907004:A:1 Great Reed Thicket is discarded by Mire at 2 mire tokens, not at 1", () => {
    expect(discardedAt("907004", 1)).toBe(true);
    expect(discardedAt("907004", 0)).toBe(false);
  });
});

describe("the Travel costs", () => {
  it("907002:A:3 Festering Mire cannot be travelled to while a player's hand is empty", () =>
    holds({ line: "907002:A:3", layout: { seats: 2, phase: "Travel", staging: ["907002"], hand: [{ code: "f0", seat: 0 }], engaged: ["f3"], deck: ["f0"] }, act: [], expect: offers("Travel", undefined, false) }));
  it("907003:A:3 Candle-lit Pool cannot be paid with fewer than 2 Fellowship resources in the heroes' pools, and spends 2 when it is paid", () => {
    const funded = (resources: number) => {
      const made = at({ staging: ["907003"] });
      // The stand-in hero is a Fellowship hero for this test, so its pool pays the Fellowship cost.
      made.cards.set("dh1", { ...made.cards.get("dh1")!, sphere: "fellowship" });
      const hero = made.state.seats[0]!.heroes[0]!;
      const state = syncConstants({ ...made.state, cards: { ...made.state.cards, [hero]: { ...made.state.cards[hero]!, resources } } }, made.ctx);
      return { made, state, hero, id: idOf(state, "907003") };
    };
    const low = funded(1);
    expect(travelCostUnpayable(low.state, low.made.ctx, low.id)).toBe(true);
    const full = funded(3);
    expect(travelCostUnpayable(full.state, full.made.ctx, full.id)).toBe(false);
    const run = resolveRecords(full.state, full.made.ctx, "907003", "travel", full.id);
    expect(run.state.cards[full.hero]?.resources).toBe(1);
  });
});

describe("the engaged player's threat", () => {
  const barred = (code: string): void => {
    const engaged = at({ seats: 2, engaged: [{ code, seat: 1 }] });
    expect(heldAmount(engaged.state, "seat:1", "threatReductionBarred")).toBeGreaterThan(0);
    expect(heldAmount(engaged.state, "seat:0", "threatReductionBarred")).toBe(0);
    expect(heldAmount(at({ seats: 2, staging: [code] }).state, "seat:1", "threatReductionBarred")).toBe(0);
  };
  it("907005:A:1 Pale Faces bars threat reduction for the engaged seat alone, and not from the staging area", () => barred("907005"));
  it("907006:A:2 Rotting Thing bars threat reduction for the engaged seat alone, and not from the staging area", () => barred("907006"));
});

describe("what the Nightmare shadows leave alone", () => {
  it("907005:A:3 Pale Faces' Shadow adds nothing with no active location", () =>
    holds({ line: "907005:A:3", layout: {}, act: attack("f3", { shadow: "907005", undefended: true }), expect: damageOn("dh1", 1) }));
  it("907006:A:3 Rotting Thing places no mire token when its attack destroys no character", () =>
    holds({ line: "907006:A:3", layout: { active: "place" }, act: attack("907006", { undefended: true }), expect: resourcesOn("place", 0) }));
  it("907008:A:2 Gollum's Rage is discarded as a revealed treachery when Gollum is out of play", () =>
    holds({ line: "907008:A:2", layout: { deck: ["f0", "f0"] }, act: reveal("907008"), expect: zone("907008", "encounterDiscard") }));
  it("907008:A:3 Gollum's Rage gives an attacker that is not Gollum no extra Attack and no additional attack", () =>
    holds({ line: "907008:A:3", layout: {}, act: attack("f3", { shadow: "907008", undefended: true }), expect: damageOn("dh1", 1) }));
});

describe("each player's search", () => {
  it("907003:A:2 puts the Undead enemy each seat finds into play engaged with that seat", () => {
    const done = playedLayout(ID, { seats: 2, staging: ["907003"], deck: ["144016", "144017", "f0"] }, announce("discardedByMire", "907003"));
    expect(engagedCodes(done.run.state, 0)).toContain("144016");
    expect(engagedCodes(done.run.state, 1)).toContain("144017");
  });
});
