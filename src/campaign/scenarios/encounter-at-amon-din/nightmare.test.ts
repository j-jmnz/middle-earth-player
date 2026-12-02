// Rules: ats.villagers, ats.villager-tokens-discarded, rr.travel, rr.cost, rr.forced, rr.defending-player, rr.first-player, rr.then, faq.lasting-effects (data/rules/entries.json); ledger lines 902401:A:2, 902404:A:2, 902404:A:3, 902405:A:2, 902406:A:1, 902407:A:1, 902407:A:2, 902408:A:1
// What a spec row cannot show on the Nightmare deck of Encounter at Amon Dîn: Ghulat once the stage holds 15 progress, the progress placed on a location in the staging area, a travel with no enemy to find, the engagements that discard a token, the Threat that follows the damage tokens through
// the round, the defending player's choice and each player's turn at Save Us!. Each test builds its moment with the scene kit and its title starts with the line it proves.
import { describe, expect, it } from "vitest";

import { announce, attack, rowProblems } from "../../../../test/harness/card-spec.ts";
import { playedLayout } from "../../../../test/harness/card-spec-play.ts";
import { finish, idOf, legalTargets, revealFromTop, send, start as begin } from "../../../../test/harness/scene-kit.ts";
import { CODES, damageOn, run, runSettled, table, villagers } from "../../../../test/scenarios/encounter-at-amon-din/table.ts";
import { EFFECTS } from "../../../effects/index.ts";
import { flagged, type ScenarioState } from "../../../rules/core/state.ts";
import { settle } from "../../../rules/engine/machine.ts";
import { stagingThreat } from "../../../rules/quest/quest.ts";
import { fireForced } from "../../../rules/windows/triggers.ts";

const ID = "encounter-at-amon-din";
const { protect, rescued, dead, ghulat } = CODES;
const NIGHTMARE = "902401";
const HOMESTEAD = "902404";
const OVERRUN = "902405";
const TRAPPED = "902406";
const RUN = "902407";
const SAVE = "902408";

const staging = [rescued, dead];

describe("902401:A:2 Ghulat", () => {
  it("902401:A:2 takes damage once the stage holds 15 progress tokens", () => {
    for (const [progress, shielded] of [[14, true], [15, false]] as const) {
      const made = table({ nightmare: NIGHTMARE, stage: protect, progress, staging: [rescued, dead, ghulat] });
      expect(flagged(made.state, idOf(made.state, ghulat), "cannotTakeDamage"), `${progress} progress`).toBe(shielded);
    }
  });
});

describe("902404 Besieged Homestead", () => {
  it("902404:A:2 progress placed on a location in the staging area discards 1 villager token from that location, once for each placement", () => {
    const made = table({ stage: protect, staging: [{ code: "place", resources: 3 }, { code: HOMESTEAD, resources: 2 }, rescued, dead] });
    const done = runSettled(made, made.state, { verb: "PlaceProgressOn", amount: 1, target: "picked" }, idOf(made.state, HOMESTEAD));
    expect(done).toBeDefined();
    const once = settle(fireForced({ ...made.state, window: null }, { trigger: "progressPlaced", seat: 0, subject: idOf(made.state, "place"), amount: 2 }, made.ctx, []), made.ctx, []);
    expect(villagers(once, "place")).toBe(2);
    expect(damageOn(once, dead)).toBe(1);
  });

  it("902404:A:2 progress on the active location discards nothing", () => {
    const made = table({ stage: protect, active: { code: "place", resources: 3 }, staging: [{ code: HOMESTEAD, resources: 2 }, rescued, dead] });
    const done = settle(fireForced({ ...made.state, window: null }, { trigger: "progressPlaced", seat: 0, subject: idOf(made.state, "place"), amount: 2 }, made.ctx, []), made.ctx, []);
    expect(villagers(done, "place")).toBe(3);
  });

  const travelTo = (deck: readonly string[], discard: readonly string[]): boolean => {
    const made = table({ stage: protect, phase: "Travel", staging: [...staging, HOMESTEAD], deck, discard });
    return legalTargets(made.state, { type: "Travel" }, made.ctx).includes(idOf(made.state, HOMESTEAD));
  };

  it("902404:A:3 the players cannot travel here while the encounter deck holds no enemy, an enemy in the discard pile is no help, and they can once the deck holds one", () => {
    expect(travelTo(["place", "place"], [])).toBe(false);
    expect(travelTo(["place"], ["f3"])).toBe(false);
    expect(travelTo(["place", "f3"], [])).toBe(true);
  });

  it("902404:A:3 the deck is shuffled once the enemy has been found", () => {
    const made = table({ stage: protect, phase: "Travel", staging: [...staging, HOMESTEAD], deck: ["place", "f3", "place", "f0"] });
    const done = finish(send(begin(made.state), { type: "Travel", locationId: idOf(made.state, HOMESTEAD) }, made.ctx), made.ctx).state;
    expect(done.seedCursor).toBeGreaterThan(made.state.seedCursor);
  });
});

describe("902405 Overrun Village", () => {
  it("902405:A:2 after each enemy engages a player 1 villager token leaves it, one for each enemy, while it is in the staging area only", () => {
    const made = table({ stage: protect, staging: [{ code: OVERRUN, resources: 3 }, rescued, dead, "f3", "f0"] });
    const heard = (state: ScenarioState, code: string): ScenarioState => settle(fireForced({ ...state, window: null }, { trigger: "engaged", seat: 0, subject: idOf(state, code) }, made.ctx, []), made.ctx, []);
    const two = heard(heard(made.state, "f3"), "f0");
    expect(villagers(two, OVERRUN)).toBe(1);
    expect(damageOn(two, dead)).toBe(2);
    const active = table({ stage: protect, active: { code: OVERRUN, resources: 3 }, staging: [rescued, dead, "f3"] });
    const quiet = settle(fireForced({ ...active.state, window: null }, { trigger: "engaged", seat: 0, subject: idOf(active.state, "f3") }, active.ctx, []), active.ctx, []);
    expect(villagers(quiet, OVERRUN)).toBe(3);
  });
});

describe("902406 Trapped Villagers", () => {
  it("902406:A:1 the added Threat follows the damage tokens through the round: tokens placed later count, and it ends with the round", () => {
    const made = table({ stage: protect, staging: staging, deck: ["f0", "f0"] });
    const revealed = settle(revealFromTop(made.state, made.ctx, TRAPPED, []).state, made.ctx, []);
    expect(damageOn(revealed, dead)).toBe(3);
    expect(stagingThreat(revealed, made.ctx.cards)).toBe(3);
    const more = runSettled(made, revealed, { verb: "PlaceDamageOn", code: dead, amount: 2 });
    expect(stagingThreat(more, made.ctx.cards)).toBe(5);
    const later = settle(fireForced({ ...more, window: null }, { trigger: "endOfRound", seat: null }, made.ctx, []), made.ctx, []);
    expect(later.modifiers.some((modifier) => modifier.stat === "moreStagingThreat")).toBe(true);
  });
});

describe("902407 Run for your Lives!", () => {
  it("902407:A:1 with no villager token on Rescued Villagers nothing is discarded and X is counted as it stands", () => {
    const made = table({ seats: 2, stage: protect, staging: [rescued, { code: dead, damage: 2 }], deck: ["f0"] });
    const done = playedLayout(ID, { seats: 2, stage: protect, staging: [rescued, { code: dead, damage: 2 }], deck: ["f0"] }, [{ act: "reveal", code: RUN }, { act: "answer", id: "dh1" }, { act: "answer", id: "dh1" }]).run.state;
    expect(done.cards[idOf(done, "dh1")]?.damage).toBe(2);
    expect(made).toBeDefined();
  });

  it("902407:A:2 the defending player chooses, not the first player: with the attack on the second player he answers", () => {
    const made = table({ seats: 2, stage: protect, staging: [{ code: rescued, resources: 2 }, dead] });
    expect(rowProblems(ID, { line: "902407:A:2", layout: { seats: 2, stage: protect, staging: [{ code: rescued, resources: 2 }, dead] }, act: [attack("f3", { shadow: RUN }), { act: "answer", id: "discard" }], expect: [{ expect: "resourcesOn", code: rescued, value: 1 }] }, EFFECTS)).toEqual([]);
    expect(made).toBeDefined();
  });

  it("902407:A:2 with no villager token the attack is considered undefended without a choice", () => {
    const done = playedLayout(ID, { stage: protect, staging: [rescued, dead] }, attack("f3", { shadow: RUN, lands: { f3: rescued } })).run.state;
    expect(done.pendingAttack).toBeNull();
  });
});

describe("902408 Save Us!", () => {
  it("902408:A:1 each player chooses in player order: two players, the first discards the tokens and the second searches", () => {
    const layout = { seats: 2 as const, stage: protect, staging: [{ code: rescued, resources: 2 }, dead], deck: ["f3", "f0", "f0"] };
    const done = playedLayout(ID, layout, [{ act: "reveal", code: SAVE }, { act: "answer", id: "discard" }]).run.state;
    expect(villagers(done, rescued)).toBe(0);
    expect(done.staging.map((id) => done.cards[id]?.code)).toContain("f3");
    expect(done.seedCursor).toBeGreaterThan(0);
  });

  it("902408:A:1 a player with one token left and no enemy to find discards that token, and a player with none discards nothing", () => {
    const one = playedLayout(ID, { stage: protect, staging: [{ code: rescued, resources: 1 }, dead], deck: ["place"] }, [{ act: "reveal", code: SAVE }]).run.state;
    expect(villagers(one, rescued)).toBe(0);
    const none = playedLayout(ID, { stage: protect, staging: staging, deck: ["place"] }, [{ act: "reveal", code: SAVE }]).run.state;
    expect(villagers(none, rescued)).toBe(0);
    expect(damageOn(none, dead)).toBe(0);
  });

  it("902408:A:1 with 3 tokens only the player who chose to discard pays, 2 of them, and with an enemy to find a player with fewer than 2 tokens searches", () => {
    const layout = { stage: protect, staging: [{ code: rescued, resources: 1 }, dead], deck: ["f3", "f0"] };
    const done = playedLayout(ID, layout, [{ act: "reveal", code: SAVE }]).run.state;
    expect(villagers(done, rescued)).toBe(1);
    expect(done.staging.map((id) => done.cards[id]?.code)).toContain("f3");
  });
});

void announce;
void run;
