// Rules: rr.engaged, rr.cannot, rr.in-play-and-out-of-play, rr.travel, rr.cost, faq.lasting-effects, rr.surge (data/rules/entries.json); ledger lines 903108:A:1, 903108:A:2, 903202:A:2, 903205:A:2, 903207:A:2, 903208:A:1, 903306:A:1, 903308:A:2.
// The engine the Ring-maker Nightmare decks add to the ring-maker family: the topmost enemy of the discard pile put into play, the enemies a discard engages, the Spirit that finds its Key or its Guardian, the Travel cost that takes every time counter off the enemies, the staging
// Threat of the first player's hand and the characters a Key keeps from attacking or defending.
import { describe, expect, it } from "vitest";

import type { Instruction } from "../../../catalog/boundary.ts";
import { addModifier } from "../../core/modified-stat.ts";
import { printedOf } from "../../core/printed.ts";
import { withStagingThreat } from "../attachments/hold.ts";
import { travelCostUnpayable } from "../../interpret/restrictions.ts";
import { runInstruction } from "../../interpret/interpret.ts";
import { idOf, run, tableFromLayout } from "../../../../test/harness/scene-kit.ts";
import { attackBar, defenseBar } from "./nightmare-bars.ts";

const TRAP = "the-dunland-trap";
const TRIALS = "the-three-trials";
const STALKER = "08017";
const BOAR_CLAN_WARRIOR = "08018";
const WOLF_SPIRIT = "903202";
const WOLVES_GUARDIAN = "08041";
const KEY_OF_THE_WOLF = "08044";
const SACRED_FOREST = "903205";
const RAVEN_GUARDIAN = "08042";

describe("PutTopmostEnemyFromDiscard (903108:A:2)", () => {
  const layout = { discard: [STALKER, "08023", BOAR_CLAN_WARRIOR], deck: ["08021"] } as const;

  it("puts the enemy that lies highest in the discard pile into play engaged with the acting player and deals it a shadow card", () => {
    const t = tableFromLayout(TRAP, layout);
    const done = run(t, t.state, { verb: "PutTopmostEnemyFromDiscard", dealShadow: true });
    const warrior = done.cards[idOf(done, BOAR_CLAN_WARRIOR)];
    expect(warrior?.zone).toBe("engaged");
    expect(warrior?.controller).toBe(0);
    expect(Object.values(done.cards).some((card) => card.zone === "shadow" && card.host === warrior?.id)).toBe(true);
  });

  it("leaves the discard pile alone when no enemy lies in it", () => {
    const t = tableFromLayout(TRAP, { discard: ["08023"] });
    const done = run(t, t.state, { verb: "PutTopmostEnemyFromDiscard" });
    expect(done.cards[idOf(done, "08023")]?.zone).toBe("encounterDiscard");
  });
});

describe("EngageSeatOfKeyOrGuardian (903202:A:2)", () => {
  const instruction: Instruction = { verb: "EngageSeatOfKeyOrGuardian", animal: "Wolf" };

  it("engages the player who is engaged with the Wolf's Guardian", () => {
    const t = tableFromLayout(TRIALS, { staging: [WOLF_SPIRIT], engaged: [WOLVES_GUARDIAN] });
    const spirit = idOf(t.state, WOLF_SPIRIT);
    const done = run(t, t.state, instruction, { sourceId: spirit });
    expect(done.cards[spirit]?.zone).toBe("engaged");
    expect(done.cards[spirit]?.controller).toBe(0);
  });

  it("engages nobody when no player holds the Key or fights the Guardian", () => {
    const t = tableFromLayout(TRIALS, { staging: [WOLF_SPIRIT] });
    const spirit = idOf(t.state, WOLF_SPIRIT);
    expect(run(t, t.state, instruction, { sourceId: spirit }).cards[spirit]?.zone).toBe("staging");
  });

  it("engages the player whose hero holds the Key of the Wolf, not one that holds another animal's", () => {
    const t = tableFromLayout(TRIALS, { seats: 2, staging: [WOLF_SPIRIT], claimed: [{ code: KEY_OF_THE_WOLF, by: "dh1" }] });
    const spirit = idOf(t.state, WOLF_SPIRIT);
    expect(run(t, t.state, instruction, { sourceId: spirit }).cards[spirit]?.controller).toBe(0);
  });
});

describe("RemoveAllEnemyTime (903205:A:2)", () => {
  it("takes every time counter off every enemy in play", () => {
    const t = tableFromLayout(TRIALS, { staging: [{ code: RAVEN_GUARDIAN, resources: 3 }], engaged: [{ code: "08040", resources: 2 }] });
    // Not settled: a Guardian whose last counter goes puts its counters on again (its own Forced effect), which the settle would run.
    const done = runInstruction({ ...t.state, mode: "stopped" }, { verb: "RemoveAllEnemyTime" }, { seat: 0, sourceId: null }, t.ctx, []);
    expect(done.cards[idOf(done, RAVEN_GUARDIAN)]?.resources).toBe(0);
    expect(done.cards[idOf(done, "08040")]?.resources).toBe(0);
    expect((done.pendingEvents ?? []).filter((event) => event.trigger === "lastTimeCounterRemoved")).toHaveLength(2);
  });

  it("cannot be paid while no enemy in play holds a time counter", () => {
    const empty = tableFromLayout(TRIALS, { staging: [SACRED_FOREST, RAVEN_GUARDIAN] });
    expect(travelCostUnpayable(empty.state, empty.ctx, idOf(empty.state, SACRED_FOREST))).toBe(true);
    const held = tableFromLayout(TRIALS, { staging: [SACRED_FOREST, { code: RAVEN_GUARDIAN, resources: 1 }] });
    expect(travelCostUnpayable(held.state, held.ctx, idOf(held.state, SACRED_FOREST))).toBe(false);
  });
});

describe("firstHandThreat (903108:A:1)", () => {
  it("adds the cards in the first player's hand to the staging Threat, read live", () => {
    const t = tableFromLayout(TRAP, { seats: 2, firstPlayer: 1, hand: ["08023", "08023", { code: "08023", seat: 1 }, { code: "08023", seat: 1 }, { code: "08023", seat: 1 }] });
    const raised = { ...t.state, modifiers: [...t.state.modifiers, { instanceId: "table", sourceId: "table", stat: "firstHandThreat" as const, amount: 1, until: "endOfRound" as const }] };
    const first = raised.seats[1]?.hand.length ?? 0;
    expect(first).toBeGreaterThan(0);
    expect(withStagingThreat(raised, 5, t.cards)).toBe(5 + first);
    expect(withStagingThreat(t.state, 5, t.cards)).toBe(5);
  });
});

describe("Cursed Burden and Trial of Ancestors (903207:A:2, 903208:A:1)", () => {
  it("bars a hero from attacking and defending an enemy of the animal of a Key attached to it", () => {
    const t = tableFromLayout(TRIALS, { engaged: [WOLVES_GUARDIAN], claimed: [{ code: KEY_OF_THE_WOLF, by: "dh1" }] });
    const hero = idOf(t.state, "dh1");
    const enemyId = idOf(t.state, WOLVES_GUARDIAN);
    const barred = addModifier(t.state, hero, "burden", "keyTraitBar", 1, "endOfGame");
    const enemy = printedOf(t.cards, WOLVES_GUARDIAN);
    const printedHero = printedOf(t.cards, barred.cards[hero]?.code ?? "");
    expect(attackBar(t.state, enemyId, printedHero, enemy, hero)).toBeNull();
    expect(attackBar(barred, enemyId, printedHero, enemy, hero)).not.toBeNull();
    const defending = { ...barred, pendingAttack: { enemyId, seat: 0 } as unknown as NonNullable<typeof barred.pendingAttack> };
    expect(defenseBar(defending, printedHero, t.cards, hero)).not.toBeNull();
    expect(attackBar(barred, enemyId, printedHero, printedOf(t.cards, RAVEN_GUARDIAN), hero)).toBeNull();
  });

  it("bars a non-unique character from attacking an enemy of the current trial's Key animal; a hero is unique", () => {
    const t = tableFromLayout(TRIALS, { stage: "08036", engaged: [WOLVES_GUARDIAN], staging: [KEY_OF_THE_WOLF], play: ["ally"] });
    const hero = idOf(t.state, "dh1");
    const ally = idOf(t.state, "ally");
    const key = idOf(t.state, KEY_OF_THE_WOLF);
    const marked = addModifier({ ...t.state, modifiers: [...t.state.modifiers, { instanceId: "table", sourceId: "ancestors", stat: "trialKeyBar" as const, amount: 1, until: "endOfGame" as const }] }, key, t.state.questStage ?? "", "trialKey", 1, "endOfGame");
    const enemy = printedOf(t.cards, WOLVES_GUARDIAN);
    expect(attackBar(marked, idOf(marked, WOLVES_GUARDIAN), { ...printedOf(t.cards, "ally"), isUnique: false }, enemy, ally)).not.toBeNull();
    expect(attackBar(marked, idOf(marked, WOLVES_GUARDIAN), { ...printedOf(t.cards, marked.cards[hero]?.code ?? ""), isUnique: true }, enemy, hero)).toBeNull();
  });
});
