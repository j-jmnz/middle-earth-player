// Rules: rr.forced, rr.constant-ability, rr.shadow-effects, rr.the-word-choose, rr.effects, rr.first-player, rm.time-x, rm.searches-x, rm.out-of-play-deck, rr.attacks-outside-the-combat-phase (data/rules/entries.json).
import { describe, expect, it } from "vitest";

import { announce, answer, attack, cardSpecs, count, damageOn, defend, exhausted, flag, handCount, resourcesOn, reveal, stat, window, zone, type Row } from "../../../../test/harness/card-spec.ts";
import { fight, fightEnemy, idOf, opened, resolveRecords, revealFromTop, tableFromLayout, type Layout } from "../../../../test/harness/scene-kit.ts";
import { pileOf } from "../../../rules/core/piles.ts";
import { settle } from "../../../rules/engine/machine.ts";
import type { EngineStep } from "../../../rules/core/intents.ts";

// Card specs for the To Catch an Orc Nightmare deck (9029): one row for each record whose behaviour needs a game moment (a line id, the table by zone, one action, what must hold afterwards). `cardSpecs` runs each row again with the records of its
// line removed and fails a row that still passes (docs/agents/agent-brief.md, Scenario procedure, Tests). The stand-in heroes have 2 Willpower, 2 Attack, 2 Defense and 6 hit points; dh1 and dh2 are the first seat's, dh3 the second's.
const NIGHTMARE = "902901";
const VIGILANT = "902902";
const LOOKOUT = "902903";
const WARG = "902904";
const PEAK = "902905";
const CUNNING = "902907";
const PATROL = "902908";
const RAGE = "902909";
const STAGE_2 = "07063";
const STAGE_3 = "07064";
const STAGE_1 = "07062";
const MUGASH = "07024";
const GUARD = "07025";
const ID = "to-catch-an-orc";
const ATTACKS = { seat: 0, amount: 1 } as const;

const ROWS: readonly Row[] = [
  { line: "902901:A:3", name: "Forced: when the players advance to stage 3A both set-aside copies of Mugash's Rage are shuffled into the encounter deck", layout: { stage: STAGE_3, side: "A", nightmare: NIGHTMARE, setAside: [RAGE, RAGE], deck: ["f0"] }, act: announce("stageRevealed", undefined, { subject: "i2" }), expect: count(RAGE, "encounterDeck", 2) },
  { line: "902902:A:1", name: "Forced: after it is revealed it makes an immediate attack against the first player and stays in the staging area", layout: { deck: [VIGILANT, "f0"] }, act: reveal(VIGILANT), expect: [window("defense"), zone(VIGILANT, "staging")] },
  { line: "902902:A:1", name: "Forced: returned to the staging area it attacks again", layout: { staging: [VIGILANT], deck: ["f0", "f0"] }, act: announce("returnedToStaging", VIGILANT), expect: [window("defense"), zone(VIGILANT, "staging")] },
  { line: "902903:A:2", name: "Shadow: the defending player may exhaust a character he controls", layout: { engaged: ["f0"] }, act: [attack("f0", { shadow: LOOKOUT, undefended: true }), answer("exhaust"), answer("dh2")], expect: exhausted("dh2") },
  { line: "902903:A:2", name: "Shadow: or the attacking enemy returns to the staging area", layout: { engaged: ["f0"] }, act: [attack("f0", { shadow: LOOKOUT, undefended: true }), answer("staging")], expect: zone("f0", "staging") },
  { line: "902904:A:1", name: "Forced: after the engaged player discards cards from his out-of-play deck it makes an immediate attack", layout: { engaged: [WARG], deck: ["f0", "f0"] }, act: announce("outOfPlayDiscarded", WARG, ATTACKS), expect: window("defense") },
  { line: "902904:A:2", name: "Shadow: 1 damage to the defending character", layout: { engaged: ["f0"] }, act: [attack("f0", { shadow: WARG }), defend("dh1")], expect: damageOn("dh1", 1) },
  { line: "902905:A:1", name: "X is the number of characters the first player controls: his two heroes and an ally, not the other player's hero", layout: { seats: 2, staging: [PEAK], play: ["ally"] }, act: [], expect: stat(PEAK, "threat", 3) },
  { line: "902905:A:1", name: "X is read from the first player when the token is on the second seat", layout: { seats: 2, firstPlayer: 1, staging: [PEAK], play: ["ally"] }, act: [], expect: stat(PEAK, "threat", 1) },
  { line: "902905:A:2", name: "Forced: after it leaves play explored each player searches 3 of his out-of-play deck and takes 1 card to his hand", layout: { seats: 2, active: PEAK, piles: { outOfPlay0: ["ally", "event", "filler"], outOfPlay1: ["ally", "event", "filler"] } }, act: [announce("leftPlay", PEAK, { explored: true }), answer("ally"), answer("ally")], expect: [handCount(1, 0), handCount(1, 1)] },
  { line: "902907:A:2", name: "Shadow: the attacking enemy gets +3 Attack until the end of the round", layout: { engaged: ["f0"] }, act: attack("f0", { shadow: CUNNING, undefended: true }), expect: damageOn("dh1", 4) },
  { line: "902907:A:2", name: "Shadow: and +3 Defense until the end of the round", layout: { engaged: ["f3"] }, act: attack("f3", { shadow: CUNNING, undefended: true }), expect: stat("f3", "defense", 4) },
  { line: "902908:A:2", name: "When Revealed: it attaches to the current quest as a Condition", layout: { stage: STAGE_2, deck: ["f0"] }, act: reveal(PATROL), expect: zone(PATROL, "attached") },
  { line: "902908:A:2", name: "Forced: after a player engages an enemy he exhausts a character he controls", layout: { stage: STAGE_2, timeCounters: 2, engaged: ["f0"], attached: [{ code: PATROL, to: STAGE_2, encounter: true }] }, act: [announce("engaged", "f0"), answer("exhaust"), answer("dh2")], expect: [exhausted("dh2"), resourcesOn(STAGE_2, 2)] },
  { line: "902908:A:2", name: "Forced: or removes 1 time counter from the current quest", layout: { stage: STAGE_2, timeCounters: 2, engaged: ["f0"], attached: [{ code: PATROL, to: STAGE_2, encounter: true }] }, act: [announce("engaged", "f0"), answer("time")], expect: [resourcesOn(STAGE_2, 1), exhausted("dh1", false)] },
  { line: "902909:A:2", name: "Shadow: the attacking enemy cannot take damage until the end of the round", layout: { engaged: ["f3"] }, act: attack("f3", { shadow: RAGE, undefended: true }), expect: flag("f3", "cannotTakeDamage") },
];

cardSpecs(ID, ROWS);

// What a row cannot say: the whole Setup order, an attack from the staging area, and a counter taken off by the card itself.
describe("902901:A:2 To Catch an Orc Nightmare Setup", () => {
  const dealt = (seats: 1 | 2) => tableFromLayout(ID, { seats, stage: STAGE_1, side: "A", nightmare: NIGHTMARE, deckOf: Array.from({ length: 30 }, () => "filler"), setAside: [MUGASH, GUARD, GUARD, GUARD], deck: [VIGILANT, VIGILANT, VIGILANT, VIGILANT, RAGE, RAGE, "f0"] });
  const codesAt = (state: ReturnType<typeof dealt>["state"], where: string): string[] => Object.values(state.cards).filter((card) => card.zone === where).map((card) => card.code);

  it("902901:A:2 every remaining copy of Vigilant Orc and both Mugash's Rage leave the encounter deck and lie aside; each player's pile holds one Orc", () => {
    const t = dealt(2);
    const done = resolveRecords(t.state, t.ctx, NIGHTMARE, "setup", idOf(t.state, NIGHTMARE)).state;
    expect(codesAt(done, "encounterDeck")).toEqual(["f0"]);
    expect(codesAt(done, "setAside").filter((code) => code === VIGILANT)).toHaveLength(2);
    expect(codesAt(done, "setAside").filter((code) => code === RAGE)).toHaveLength(2);
    for (const zone of ["outOfPlay0", "outOfPlay1"] as const) expect(pileOf(done, zone).filter((id) => done.cards[id]?.code === VIGILANT)).toHaveLength(1);
  });

  it("902901:A:2 the quest card's own Setup afterwards adds to the pile that holds the Orc and does not replace it", () => {
    const t = dealt(1);
    const first = resolveRecords(t.state, t.ctx, NIGHTMARE, "setup", idOf(t.state, NIGHTMARE)).state;
    const done = resolveRecords(first, t.ctx, STAGE_1, "setup", idOf(first, STAGE_1)).state;
    const codes = pileOf(done, "outOfPlay0").map((id) => done.cards[id]?.code);
    expect(codes).toContain(VIGILANT);
    expect(codes).toContain(MUGASH);
    expect(codes.length).toBeGreaterThan(20);
  });
});

describe("Vigilant Orc attacks from the staging area (902902:A:1, 902903:A:2)", () => {
  const revealed = (layout: Parameters<typeof tableFromLayout>[1], stop: (state: ReturnType<typeof tableFromLayout>["state"]) => boolean, defender?: string) => {
    const t = tableFromLayout(ID, layout);
    const steps: EngineStep[] = [];
    const start = revealFromTop(t.state, t.ctx, VIGILANT, steps).state;
    return { t, run: fight(t, opened(t, start), stop, { ...(defender ? { defender } : {}) }) };
  };

  it("902902:A:1 when its attack destroys a character 1 time counter comes off the current quest, and it stays in the staging area", () => {
    const { t, run } = revealed({ stage: STAGE_2, timeCounters: 2, deck: [LOOKOUT, "f0", "f0"], play: [{ code: "ally", damage: 1 }] }, (state) => state.pendingAttack == null && state.window?.kind !== "defense" && state.window?.kind !== "choose", "ally");
    expect(run.state.cards[idOf(run.state, "ally")]?.zone).toBe("discard");
    expect(run.state.cards[idOf(run.state, STAGE_2)]?.resources).toBe(1);
    expect(run.state.cards[idOf(run.state, VIGILANT)]?.zone).toBe("staging");
    void t;
  });

  it("902903:A:2 an attacker that already is in the staging area cannot return there: only the exhaust option is offered (the rows above show both options for an engaged attacker)", () => {
    const { run } = revealed({ deck: [LOOKOUT, "f0", "f0"] }, (state) => state.window?.kind === "choose");
    const window = run.state.window;
    expect(window?.kind).toBe("choose");
    // With the return option gone the one option left is taken at once: the window already asks which character to exhaust.
    expect(window?.kind === "choose" ? window.options : []).not.toContain("staging");
  });
});

describe("Methedras Lookout takes a counter itself (902903:A:1)", () => {
  // The refresh phase ends on its own: the stage's own Time X removal and the Lookout's Forced effect both hear it.
  const counters = (layout: Parameters<typeof tableFromLayout>[1]): number | undefined => {
    const t = tableFromLayout(ID, { stage: STAGE_2, timeCounters: 4, phase: "Refresh", ...layout });
    const done = settle({ ...t.state, window: null }, t.ctx, []);
    return done.cards[idOf(done, STAGE_2)]?.resources;
  };

  it("902903:A:1 it removes exactly 1 more counter than the same end of the refresh phase does without it", () => {
    expect((counters({}) ?? 0) - (counters({ staging: [LOOKOUT] }) ?? 0)).toBe(1);
  });

  it("902903:A:1 it removes nothing when it is engaged instead of in the staging area", () => {
    expect(counters({ engaged: [LOOKOUT] })).toBe(counters({}));
  });
});

describe("Shadow effects that last until the end of the round (902907:A:2, 902909:A:2)", () => {
  const lasting = (shadow: string, stat: string) => {
    const fought = fightEnemy((layout: Layout) => tableFromLayout(ID, layout), shadow, "f3", { engaged: ["f3"] } as Layout, { undefended: true });
    return fought.run.state.modifiers.filter((modifier) => modifier.stat === stat);
  };

  it("902907:A:2 the +3 Attack and +3 Defense on the attacker last until the end of the round and no longer: each is one modifier that the end of the round clears", () => {
    expect(lasting(CUNNING, "attack").map((modifier) => modifier.until)).toEqual(["endOfRound"]);
    expect(lasting(CUNNING, "defense").map((modifier) => modifier.until)).toEqual(["endOfRound"]);
  });

  it("902909:A:2 the attacker cannot take damage until the end of the round, and the bar is a single modifier read live", () => {
    expect(lasting(RAGE, "cannotTakeDamage").map((modifier) => modifier.until)).toEqual(["endOfRound"]);
  });
});
