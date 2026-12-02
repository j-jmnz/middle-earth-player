// Rules: mec108.safe, mec108.objective-locations, mec108.side-quests-in-play, rr.guarded, rr.travel, rr.search, rr.cannot, rr.when, rr.damage, rr.effects, rr.printed, faq.enemy-attacks-outside-combat (data/rules/entries.json); ledger lines 904201:A:2, 904202:A:1, 904202:B:1, 904203:A:2, 904205:A:2, 904206:A:1, 904206:A:2, 904206:A:3, 904207:A:2, 904207:A:3, 904208:A:1, 904208:A:2, 904210:A:3, 904211:A:1, 904211:A:2.
// Card specs and tests of the Across the Ettenmoors Nightmare deck (9042) that need a game moment. Each test title starts with the line it proves; `cardSpecs` runs each row again without the records of its line and fails a row that still passes.
import { describe, expect, it } from "vitest";

import { announce, answer, attack, cardSpecs, damageOn, defend, exhausted, flag, offers, progressOn, reveal, resolve, stat, zone, type Row } from "../../../../test/harness/card-spec.ts";
import { canAttack, canDefend } from "../../../rules/combat/combat.ts";
import { settle } from "../../../rules/engine/machine.ts";
import { expireModifiers, flagged, updateCard, type ScenarioState } from "../../../rules/core/state.ts";
import { spawn } from "../../../rules/core/zones.ts";
import { runInstruction } from "../../../rules/interpret/interpret.ts";
import { pushCardEffects } from "../../../rules/interpret/effect-frames.ts";
import { syncConstants } from "../../../rules/interpret/constants.ts";
import { announceStageRevealed } from "../../../rules/families/nightmare/setup.ts";
import { defeatSideQuest, placeOnSideQuest } from "../../../rules/families/sidequests/quest.ts";
import { defeatingRecords } from "../../../rules/families/sidequests/defeating.ts";
import { noteProgressPlaced } from "../../../rules/families/angmar/progress.ts";
import { finish, idOf, tableFromLayout, type Layout } from "../../../../test/harness/scene-kit.ts";

const ID = "across-the-ettenmoors";
const at = (layout: Layout = {}, extra: readonly string[] = []) => tableFromLayout(ID, { stage: "10064", phase: "Quest", ...layout }, { extra });
const SERPENT = "904203";
const BEETLE = "904205";
const FOOTHILLS = "904206";
const TROLL_FELLS = "904207";
const THUNDER = "904208";
const ISOLATED = "904210";
const RESCUE = "904211";
const STAGE_1 = "904202";
const SAFE = "10069";
const DECK = ["f0", "f0", "f0", "f0"];

const ROWS: readonly Row[] = [
  { line: "904202:B:1", name: "Forced at the beginning of the quest phase with no encounter side quest in play: a side quest is discarded for and revealed into the staging area", layout: { stage: STAGE_1, phase: "Quest", deck: ["f3", "10081", "f0"] }, act: announce("beginningOfPhase", undefined, { phase: "Quest" }), expect: zone("10081", "staging") },
  { line: "904203:A:2", name: "Forced: after it engages you it deals 1 damage to each damaged character you control", layout: { engaged: [SERPENT], play: [{ code: "ally", damage: 1 }] }, act: announce("engaged", SERPENT), expect: [damageOn("ally", 2), damageOn("dh1", 0)] },
  { line: "904206:A:1", name: "With no active location the players must travel to it, so they cannot decline the travel", layout: { phase: "Travel", staging: [FOOTHILLS] }, act: [], expect: offers("DeclineTravel", undefined, false) },
  { line: "904206:A:2", name: "It gets 2 quest points for each quest card in play: the main quest adds 2 to the printed 2", layout: { staging: [FOOTHILLS] }, act: [], expect: stat(FOOTHILLS, "questPoints", 4) },
  { line: "904206:A:2", name: "It gets 2 quest points for each quest card in play: an encounter side quest adds 2 more", layout: { staging: [FOOTHILLS, "10081"] }, act: [], expect: stat(FOOTHILLS, "questPoints", 6) },
  { line: "904206:A:3", name: "Shadow: +1 Attack for each damage on the defending character", layout: { play: [{ code: "ally", damage: 1 }] }, act: [attack("f3", { shadow: FOOTHILLS }), defend("ally")], expect: zone("ally", "discard") },
  { line: "904207:A:2", name: "While it is in play no hero gains resources by a card effect", layout: { staging: [TROLL_FELLS] }, act: [], expect: flag("table", "noCardResources") },
  { line: "904207:A:3", name: "Shadow: +4 Attack when no progress was placed on a side quest this round", layout: {}, act: attack("f3", { shadow: TROLL_FELLS, undefended: true }), expect: damageOn("dh1", 5) },
  { line: "904208:A:1", name: "When Revealed: the player assigns the damage (1 for the main quest) and every damaged character is exhausted", layout: { deck: DECK }, act: [reveal(THUNDER), answer("dh1")], expect: [damageOn("dh1", 1), exhausted("dh1")] },
  { line: "904211:A:1", name: "When Revealed: the hero with the lowest threat cost as it stands now (not the printed one) goes facedown under it", layout: { staging: ["f3"], modified: [{ code: "dh2", from: "f3", stats: [["threat", -3]] }], deck: DECK }, act: reveal(RESCUE), expect: [zone("dh2", "captured"), zone("dh1", "heroes")] },
  { line: "904211:A:2", name: "Response: after a Troll enemy is destroyed 3 progress is placed on it", layout: { staging: [RESCUE] }, act: resolve(RESCUE, "response"), expect: progressOn(RESCUE, 3) },
];
cardSpecs(ID, ROWS);

describe("The setup card's safe location, as the stage reveals its side quest", () => {
  // The stage's own When Revealed (it reveals a side quest) and the setup card's Forced effect that answers `afterStageRevealed`, as the quest advance pushes them.
  function reveals(layout: Layout) {
    const t = at({ stage: "10065", side: "A", nightmare: "904201", ...layout });
    const stage = t.state.questStage ?? "";
    const steps: Parameters<typeof announceStageRevealed>[3] = [];
    const announced = announceStageRevealed(t.state, stage, t.ctx, steps, "afterStageRevealed");
    const own = t.ctx.effects.filter((effect) => effect.cardCode === "10065" && effect.timing === "whenRevealed");
    const pushed = pushCardEffects(announced, "whenRevealed", stage, announced.firstPlayer, false, own, t.ctx, steps);
    return finish({ state: settle({ ...pushed, window: null, mode: "stopped" }, t.ctx, steps), steps }, t.ctx).state;
  }

  it("904201:A:2 the safe location is guarded by the side quest the stage just revealed, not by an older side quest in the staging area", () => {
    const run = reveals({ staging: ["10081"], deck: ["f3", "10082", "f0", SAFE, "f0"] });
    const safe = idOf(run, SAFE);
    expect(run.cards[idOf(run, "10082")]?.zone).toBe("staging");
    expect(run.cards[safe]?.zone).toBe("staging");
    expect(run.cards[safe]?.attachments).toEqual([idOf(run, "10082")]);
    expect(run.cards[idOf(run, "10082")]?.guard).toBe(true);
    // The cards above the safe location were discarded, the card below it was not.
    expect(run.encounterDiscard.map((id) => run.cards[id]?.code)).toContain("f0");
  });

  it("904201:A:2 a safe location found when the side quest was not revealed by this stage stays unguarded, though a side quest lies in the staging area", () => {
    const t = at({ staging: ["10081"], deck: ["f3", SAFE, "f0"] });
    const run = runInstruction(t.state, { verb: "DiscardUntilSafeGuard" }, { seat: 0, sourceId: null }, t.ctx, []);
    expect(run.cards[idOf(run, SAFE)]?.zone).toBe("staging");
    expect(run.cards[idOf(run, SAFE)]?.attachments).toHaveLength(0);
    expect(run.cards[idOf(run, "10081")]?.guard).not.toBe(true);
  });
});

describe("Into the Ettenmoors sets aside every side quest, the Nightmare ones included", () => {
  it("904202:A:1 Isolated and Rescue from the Trolls can be the random side quest that joins the staging area", () => {
    const joined = new Set<string>();
    for (let seed = 1; seed <= 60 && !(joined.has(ISOLATED) && joined.has(RESCUE)); seed += 1) {
      const t = at({ stage: STAGE_1, seed, deck: [ISOLATED, RESCUE, "f3", "f3", "f0", "f0"], setAside: ["10081", "10082", "10083", "10068", "10069", "10070", "10071"], seats: 1 });
      const run = runInstruction(t.state, { verb: "SetAsideFromDeck", code: ISOLATED }, { seat: 0, sourceId: null }, t.ctx, []);
      const aside = runInstruction(run, { verb: "SetAsideFromDeck", code: RESCUE }, { seat: 0, sourceId: null }, t.ctx, []);
      expect([ISOLATED, RESCUE].every((code) => aside.setAside.some((id) => aside.cards[id]?.code === code))).toBe(true);
      const steps: Parameters<typeof announceStageRevealed>[3] = [];
      const begun = runInstruction(aside, { verb: "StageRandomGuardedPair" }, { seat: 0, sourceId: null }, t.ctx, steps);
      const staged = finish({ state: settle({ ...begun, window: null, mode: "stopped" }, t.ctx, steps), steps }, t.ctx).state;
      for (const card of Object.values(staged.cards)) if (card.zone === "staging" || card.zone === "attached") joined.add(card.code);
    }
    expect(joined.has(ISOLATED)).toBe(true);
    expect(joined.has(RESCUE)).toBe(true);
  });
});

describe("Across the Ettenmoors Nightmare cards that need a game moment", () => {
  it("904205:A:2 a damaged character cannot be declared as an attacker against Giant Beetle nor as a defender against its attack", () => {
    const t = at({ phase: "Combat", engaged: [BEETLE] });
    const enemy = idOf(t.state, BEETLE);
    const wounded = syncConstants(updateCard(t.state, t.hero, { damage: 1 }), t.ctx);
    expect(canAttack(wounded, 0, t.hero, enemy, t.cards)).toBe(false);
    expect(canAttack(wounded, 0, t.hero2, enemy, t.cards)).toBe(true);
    const attacked: ScenarioState = { ...wounded, mode: "enemyAttacks", pendingAttack: { enemyId: enemy, seat: 0, shadowOffered: true, shadowResolved: true, heroId: t.hero, undefended: false } };
    expect(canDefend(attacked, 0, t.hero, t.cards)).toBe(false);
    expect(canDefend(attacked, 0, t.hero2, t.cards)).toBe(true);
  });

  it("904207:A:3 progress placed on a side quest, a player side quest too, is noted for the round and forgotten at its end", () => {
    const t = at({ staging: ["10081"] }, ["09014"]);
    const player = spawn(t.state, "09014", { zone: "staging" });
    const noted = placeOnSideQuest({ ...player.state, progressNoted: true }, player.id, 1, { kind: "rule", id: "rr.travel" } as never, t.ctx, []);
    expect(flagged(noted, "table", "sideQuestProgressPlaced")).toBe(true);
    expect(flagged(expireModifiers(noted, ["endOfRound"]), "table", "sideQuestProgressPlaced")).toBe(false);
    const encounter = noteProgressPlaced({ ...t.state, progressNoted: true }, idOf(t.state, "10081"), 1);
    expect(flagged(encounter, "table", "sideQuestProgressPlaced")).toBe(true);
  });

  it("904208:A:2 each Weather card of the encounter discard pile is shuffled into the encounter deck", () => {
    const t = at({ discard: ["f0"], deck: DECK }, ["12029"]);
    const weather = spawn(t.state, "12029", { zone: "encounterDiscard" });
    const run = runInstruction(weather.state, { verb: "ShuffleEncounterDiscard", trait: "Weather" }, { seat: 0, sourceId: null }, t.ctx, []);
    expect(run.encounterDeck).toContain(weather.id);
    expect(run.encounterDiscard).not.toContain(weather.id);
    expect(run.encounterDiscard).toHaveLength(1);
  });

  it("904210:A:3 the reward draw is stopped by the card's own ban: it resolves while Isolated is still in play, and nobody draws", () => {
    const t = at({ staging: [ISOLATED], deckOf: ["filler", "filler"], heroResources: 0 });
    const quest = idOf(t.state, ISOLATED);
    const full = syncConstants(updateCard(t.state, quest, { progress: 99 }), t.ctx);
    expect(flagged(full, "seat:0", "noCardDraw")).toBe(true);
    const run = defeatSideQuest(full, quest, t.ctx, []);
    expect(run.cards[quest]?.zone).toBe("victory");
    expect(run.seats[0].hand).toHaveLength(0);
  });

  it("904210:A:3 a questDefeating record runs only when its condition holds and needs no answer", () => {
    const t = at({ staging: [ISOLATED] });
    const quest = idOf(t.state, ISOLATED);
    expect(defeatingRecords(t.state, quest, t.ctx).map((effect) => effect.id)).toEqual(["904210:forced:1"]);
    const base = t.ctx.effects.find((effect) => effect.id === "904210:forced:1");
    expect(base).toBeDefined();
    if (!base) return;
    const variant = (id: string, change: object) => ({ ...base, id, ...change }) as typeof base;
    const closed = variant("closed", { condition: { kind: "phase", is: "Combat" } });
    const asking = variant("asking", { instructions: [{ verb: "Pick", pick: { type: "hero", control: "you" } }, { verb: "Draw", amount: 1 }] });
    const ctx = { ...t.ctx, effects: [...t.ctx.effects, closed, asking] };
    expect(defeatingRecords(t.state, quest, ctx).map((effect) => effect.id)).toEqual(["904210:forced:1"]);
  });

  it("904211:A:1 a player with one hero puts it under the card and stays in the game", () => {
    const t = at({ deck: DECK });
    const solo = { ...t.state, seats: t.state.seats.map((seat) => ({ ...seat, heroes: seat.heroes.slice(0, 1) })) as unknown as ScenarioState["seats"] };
    const host = spawn(solo, RESCUE, { zone: "staging" });
    const run = runInstruction(host.state, { verb: "CaptureLowestThreatHero" }, { seat: 0, sourceId: host.id }, t.ctx, []);
    expect(run.cards[t.hero]?.zone).toBe("captured");
    expect(run.seats[0].eliminated).toBeFalsy();
  });
});
