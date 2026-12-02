// Rules: rr.setup, rr.guarded, rr.forced, rr.engagement-check, rr.optional-engagement, rr.cancel, rr.step-6-4-2, rr.first-player, faq.enemy-attacks-outside-combat, faq.lasting-effects, mec108.orc-deck (data/rules/entries.json).
import { describe, expect, it } from "vitest";

import { settle } from "../../../rules/engine/machine.ts";
import { modifiedStat } from "../../../rules/core/keywords.ts";
import { expireModifiers } from "../../../rules/core/state.ts";
import { dealOneShadow } from "../../../rules/interpret/interpret.ts";
import { restricted } from "../../../rules/interpret/restrictions.ts";
import { syncConstants } from "../../../rules/interpret/constants.ts";
import { EFFECTS } from "../../../effects/index.ts";
import { rowProblems, type Row } from "../../../../test/harness/card-spec.ts";
import { codesIn, fightEnemy, idOf, resolveRecords, send, tableFromLayout, type Layout } from "../../../../test/harness/scene-kit.ts";

// The lines of The Weather Hills Nightmare deck that a card-spec row cannot show (nightmare.test.ts holds the rest): a bar that holds on one stage only, the setup move, a lasting control, and an attack that keeps the shadow card the enemy holds.
const SCENARIO = "the-weather-hills";
const NIGHTMARE = "903811";
const VILLAGER = "903812";
const RAIDER = "903814";
const AMBUSHER = "903813";
const STAGE_1 = "09069";
const STAGE_2 = "09070";
const ANGMAR_ORC = "09043";

const built = (layout: Layout = {}) => tableFromLayout(SCENARIO, layout);
function holds(row: Row): void {
  expect(rowProblems(SCENARIO, row, EFFECTS)).toEqual([]);
}
// A guarded Captive Villager: the Orc deck's top card is attached to it as its guard.
const GUARDED: Layout["attached"] = [{ code: ANGMAR_ORC, to: VILLAGER, guard: true }];

describe("903811 The Weather Hills Nightmare", () => {
  it("903811:A:2 shuffles each Captive Villager and Rearguard Ambusher of the encounter deck into the Orc deck", () => {
    const t = built({ deck: [VILLAGER, AMBUSHER, AMBUSHER, "f0"], piles: { angmarOrcDeck: [ANGMAR_ORC] } });
    const done = resolveRecords(t.state, t.ctx, NIGHTMARE, "setup");
    expect((done.state.piles?.angmarOrcDeck ?? []).map((id) => done.state.cards[id]?.code).sort()).toEqual([ANGMAR_ORC, AMBUSHER, AMBUSHER, VILLAGER].sort());
    expect(codesIn(done.state, "encounterDeck")).toEqual(["f0"]);
  });

  it("903811:A:3 bars the defeat of the last stage (2B) while a Captive Villager is guarded: the players cannot win", () => {
    const t = built({ nightmare: NIGHTMARE, stage: STAGE_2, staging: [VILLAGER], attached: GUARDED });
    expect(restricted(syncConstants(t.state, t.ctx), t.ctx, "advance")).not.toHaveLength(0);
  });

  it("903811:A:3 does not bar stage 1B: a guarded Villager can be in play during stage 1 and the stage advances", () => {
    const t = built({ nightmare: NIGHTMARE, stage: STAGE_1, staging: [VILLAGER], attached: GUARDED });
    expect(restricted(syncConstants(t.state, t.ctx), t.ctx, "advance")).toHaveLength(0);
  });

  it("903811:A:3 does not bar the last stage once no encounter card guards the Villager", () => {
    const t = built({ nightmare: NIGHTMARE, stage: STAGE_2, staging: [VILLAGER] });
    expect(restricted(syncConstants(t.state, t.ctx), t.ctx, "advance")).toHaveLength(0);
  });
});

describe("903812 Captive Villager", () => {
  it("903812:A:1 attaches the top card of the Orc deck to the Villager as its guard", () => {
    const t = built({ deck: [VILLAGER, "f0"], piles: { angmarOrcDeck: [ANGMAR_ORC] } });
    const villager = idOf(t.state, VILLAGER);
    const done = resolveRecords(t.state, t.ctx, VILLAGER, "forced", villager);
    const orc = idOf(done.state, ANGMAR_ORC);
    expect(done.state.cards[orc]?.host).toBe(villager);
    expect(done.state.cards[orc]?.zone).toBe("staging");
  });

  it("903812:A:1 guards nothing when the Orc deck is empty", () => {
    const t = built({ deck: [VILLAGER, "f0"], piles: { angmarOrcDeck: [] } });
    const villager = idOf(t.state, VILLAGER);
    const done = resolveRecords(t.state, t.ctx, VILLAGER, "forced", villager);
    expect(done.state.cards[villager]?.attachments).toHaveLength(0);
  });

  it("903812:A:2 is controlled by the first player while it is free of encounters: control follows the first player token", () => {
    const t = built({ seats: 2, firstPlayer: 0, staging: [VILLAGER] });
    const villager = idOf(t.state, VILLAGER);
    const swept = (state: typeof t.state) => settle({ ...syncConstants(state, t.ctx), window: null, mode: "stopped" }, t.ctx, []);
    expect(swept(t.state).cards[villager]?.controller).toBe(0);
    const passed = swept({ ...t.state, firstPlayer: 1 });
    expect(passed.cards[villager]?.controller).toBe(1);
  });

  it("903812:A:2 counts 5 more Threat in the engagement checks: a threat of 20 engages Angmar Orc (25) with a free Villager and not without one", () => {
    const check = (staging: string[]) => {
      const t = built({ phase: "Encounter", staging, threat: [20, 20] });
      const run = send({ state: syncConstants(t.state, t.ctx), steps: [] }, { type: "DeclineEngage" }, t.ctx);
      return codesIn(run.state, "engaged");
    };
    expect(check([VILLAGER, ANGMAR_ORC])).toContain(ANGMAR_ORC);
    expect(check([ANGMAR_ORC])).not.toContain(ANGMAR_ORC);
  });
});

describe("903814 Angmar Raider", () => {
  it("903814:A:1 makes no attack when the healed character belongs to a player the Raider is not engaged with", () => {
    holds({ line: "903814:A:1", layout: { seats: 2, engaged: [{ code: RAIDER, seat: 1 }], deck: ["f0", "f0"] }, act: { act: "announce", trigger: "healed", code: "dh1" }, expect: { expect: "window", kind: "defense", value: false } });
  });

  it("903814:A:2 (shadow) the +2 Defense lasts until the end of the phase: it holds after the attack and is gone again at the end of the phase", () => {
    const fight = fightEnemy((made: Layout) => built(made), RAIDER, "f3", {});
    const enemy = idOf(fight.run.state, "f3");
    expect(modifiedStat(fight.run.state, fight.run.state.cards[enemy]!, "defense", fight.ctx.cards)).toBe(3);
    expect(modifiedStat(expireModifiers(fight.run.state, ["endOfPhase"]), fight.run.state.cards[enemy]!, "defense", fight.ctx.cards)).toBe(1);
  });

  it("903814:A:1 keeps the shadow card the Raider holds for its normal attack and deals the immediate attack a card of its own, discarded after it", () => {
    const t = built({ phase: "Combat", engaged: [{ code: RAIDER, seat: 0 }], deck: ["f0", "f3", "f0"] });
    const raider = idOf(t.state, RAIDER);
    const held = dealOneShadow(t.state, raider, [], t.ctx);
    const heldId = held.cards[raider]?.shadowId;
    expect(heldId).toBeDefined();
    const begun = resolveRecords(held, t.ctx, RAIDER, "forced", raider);
    expect(begun.state.pendingAttack?.enemyId).toBe(raider);
    expect(begun.state.cards[raider]?.shadowId).not.toBe(heldId);
    const ended = send(begun, { type: "Undefended", heroId: idOf(held, "dh1") }, t.ctx);
    expect(ended.state.pendingAttack).toBeNull();
    expect(ended.state.cards[raider]?.shadowId).toBe(heldId);
    expect(ended.state.cards[heldId ?? ""]?.zone).toBe("shadow");
    expect(ended.state.encounterDiscard).toHaveLength(1);
  });
});

describe("903813 Rearguard Ambusher", () => {
  it("903813:A:1 is not engaged by an optional engagement but is by the engagement check", () => {
    const t = built({ phase: "Encounter", staging: [AMBUSHER], threat: [30, 30] });
    const run = send({ state: syncConstants(t.state, t.ctx), steps: [] }, { type: "DeclineEngage" }, t.ctx);
    expect(codesIn(run.state, "engaged")).toContain(AMBUSHER);
  });
});
