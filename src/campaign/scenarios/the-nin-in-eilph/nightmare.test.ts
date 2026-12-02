// Rules: rm.time-x, rm.parallel-stages, rr.forced, rr.cannot, rr.effects, rr.cancel, rr.shadow-effects, rr.victory, rr.in-play-and-out-of-play, faq.victory-display, faq.reveal-and-add, faq.lasting-effects, faq.cancel-encounter-effect, faq.cancel-encounter-card (data/rules/entries.json).
import { describe, expect, it } from "vitest";

import { expireModifiers, flagged, updateCard, type ScenarioState } from "../../../rules/core/state.ts";
import { modifiedStat } from "../../../rules/core/keywords.ts";
import { settle } from "../../../rules/engine/machine.ts";
import { queueEvent } from "../../../rules/windows/queue.ts";
import { legalIntents } from "../../../rules/engine/legal.ts";
import { moveCard } from "../../../rules/core/zones.ts";
import { announce, answer, attack, cardSpecs, committed, damageOn, defend, flag, handCount, resolve, resourcesOn, reveal, stat, threat, zone, type Row } from "../../../../test/harness/card-spec.ts";
import { lineSpec } from "../../../../test/harness/line-spec.ts";
import { fightEnemy, finish, idOf, resolveRecords, revealFromTop, run, tableFromLayout, type Layout } from "../../../../test/harness/scene-kit.ts";

// Card specs for The Nîn-in-Eilph Nightmare deck (9034): one row for each record whose behaviour needs a game moment (a line id, the table by zone, one action, what must hold afterwards). `cardSpecs` runs each row again with the records of its
// line removed and fails a row that still passes. What a row cannot say is a test below whose title starts with the line id: the time counters that come off the current quest alone (903404:A:1), the Forced effects that wait in the victory display
// (903403:A:2), the lasting Threat of 903407:A:1 that is read live, the bar on canceling the effects of a treachery (903409:B:3) and the choice of 903406:A:1. The stand-in heroes have 28 threat, 6 hit points and 2 Defense.
const SETUP = "903401";
const ADDER = "903402";
const MOSQUITOES = "903403";
const MEADOW = "903404";
const PEAT_BOG = "903405";
const QUICKSAND = "903406";
const STENCH = "903407";
const STAGE_TWO = "903408";
const STAGE_THREE = "903409";
const MARSH_DWELLER = "08103";
const FINGER = "08107";
const EYOT = "08108";
const BOG = "08109";
const STAGE = "08098";

const ROWS: readonly Row[] = [
  { line: "903403:A:1", name: "it cannot have attachments", layout: { staging: [MOSQUITOES] }, act: [], expect: flag(MOSQUITOES, "cannotHaveAttachments") },
  { line: "903408:A:1", name: "When Revealed: each player raises his threat by 1", layout: { stage: STAGE_TWO, side: "A", seats: 2, threat: [28, 30] }, act: resolve(STAGE_TWO, "whenRevealed"), expect: [threat(29), threat(31, 1)] },
  { line: "903402:A:1", name: "Forced: after it engages you, you discard a damaged character you control", layout: { engaged: [ADDER], play: [{ code: "ally", seat: 0, damage: 1 }, { code: "ally", seat: 0 }] }, act: announce("engaged", ADDER), expect: zone("ally", "discard") },
  { line: "903402:A:2", name: "Forced: after the players advance to a quest stage it returns from the engagement to the staging area", layout: { engaged: [ADDER] }, act: announce("afterStageRevealed"), expect: zone(ADDER, "staging") },
  { line: "903404:A:1", name: "Forced: in the staging area, after time counters come off the current quest, 2 damage is healed from each Creature enemy in play", layout: { stage: STAGE, staging: [MEADOW], engaged: [{ code: ADDER, seat: 0, damage: 4 }] }, act: announce("timeCountersRemoved"), expect: damageOn(ADDER, 2) },
  { line: "903405:A:1", name: "Forced: in the staging area, after the players advance to a quest stage each player discards 1 card at random from his hand", layout: { staging: [PEAT_BOG], seats: 2, hand: ["filler"] }, act: announce("afterStageRevealed"), expect: [handCount(0, 0), handCount(0, 1)] },
  { line: "903406:A:1", name: "When Revealed: with no committed character of 3 Willpower the only option removes 1 time counter from the current quest", layout: { stage: STAGE, timeCounters: 2, deck: ["f0"] }, act: reveal(QUICKSAND), expect: resourcesOn(STAGE, 1) },
  { line: "903406:A:1", name: "When Revealed: the second option removes each committed character with 3 or more Willpower now (dh1 holds +1), and no other", layout: { stage: STAGE, timeCounters: 2, committed: ["dh1", "dh2"], modified: [{ code: "dh1", from: "dh2", stats: [["willpower", 1]] }], deck: ["f0"] }, act: [reveal(QUICKSAND), answer("remove")], expect: [committed("dh1", false), committed("dh2", true), resourcesOn(STAGE, 2)] },
  { line: "903406:A:2", name: "Shadow: the defending character cannot ready until the end of the round", layout: {}, act: [attack("f3", { shadow: QUICKSAND }), defend("dh1")], expect: flag("dh1", "cannotReady") },
  { line: "903407:A:2", name: "Shadow: the defending character takes 1 damage", layout: {}, act: [attack("f3", { shadow: STENCH }), defend("dh1")], expect: damageOn("dh1", 1) },
  { line: "903407:A:1", name: "When Revealed: the topmost location of the encounter discard pile returns to the staging area, and each staged location gets +1 Threat", layout: { staging: [BOG], discard: [EYOT], deck: ["f0"] }, act: reveal(STENCH), expect: [zone(EYOT, "staging"), stat(EYOT, "threat", 4), stat(BOG, "threat", 2)] },
];

cardSpecs("the-nin-in-eilph", ROWS);

const at = (layout: Layout) => tableFromLayout("the-nin-in-eilph", layout);
const advance = (t: ReturnType<typeof at>): ScenarioState => finish({ state: run(t, t.state, { verb: "AdvanceStage" }, { sourceId: t.state.questStage ?? "" }), steps: [] }, t.ctx).state;
const zoneOf = (state: ScenarioState, code: string): string | undefined => state.cards[idOf(state, code)]?.zone;

describe("903401:A:2 the Ancient Marsh-dweller joins the staging area when the players reach a stage 2A", () => {
  lineSpec("903401:A:2", "the advance from stage 1 brings it from out of play, and one engaged keeps its damage when it returns", (effects) => {
    const fromSetAside = tableFromLayout("the-nin-in-eilph", { nightmare: SETUP, stage: "08094", side: "A", setAside: [MARSH_DWELLER] }, { effects });
    expect(zoneOf(advance(fromSetAside), MARSH_DWELLER)).toBe("staging");
    const engaged = tableFromLayout("the-nin-in-eilph", { nightmare: SETUP, stage: "08094", side: "A", engaged: [{ code: MARSH_DWELLER, seat: 0, damage: 4 }] }, { effects });
    const done = advance(engaged);
    expect(zoneOf(done, MARSH_DWELLER)).toBe("staging");
    expect(done.cards[idOf(done, MARSH_DWELLER)]?.damage).toBe(4);
  });

  it("903401:A:2 the reach of a stage 3 is no stage 2A: the stageRevealed of a Lost in the Swanfleet leaves it where it lies", () => {
    const t = tableFromLayout("the-nin-in-eilph", { nightmare: SETUP, stage: "08098", setAside: [MARSH_DWELLER] });
    const done = settle(queueEvent(t.state, { trigger: "stageRevealed", seat: null, subject: t.state.questStage ?? "" }), t.ctx, []);
    expect(zoneOf(done, MARSH_DWELLER)).toBe("setAside");
  });
});

describe("903403:A:2 Swarms of Mosquitoes in the victory display", () => {
  lineSpec("903403:A:2", "it returns to the staging area after the next advance to a quest stage, and not while it lies elsewhere", (effects) => {
    const home = tableFromLayout("the-nin-in-eilph", { stage: "08095", victory: [MOSQUITOES] }, { effects });
    expect(zoneOf(advance(home), MOSQUITOES)).toBe("staging");
    const staged = tableFromLayout("the-nin-in-eilph", { stage: "08095", staging: [MOSQUITOES] }, { effects });
    expect(zoneOf(advance(staged), MOSQUITOES)).toBe("staging");
    const engaged = tableFromLayout("the-nin-in-eilph", { stage: "08095", engaged: [{ code: MOSQUITOES, seat: 0 }] }, { effects });
    expect(zoneOf(advance(engaged), MOSQUITOES)).toBe("engaged");
  });
});

describe("903404 Desolate Meadow", () => {
  lineSpec("903404:A:1", "time counters that come off the current quest heal 2 from each Creature, a damaged enemy that is no Creature keeps its damage, and counters off a location heal nothing", (effects) => {
    const layout: Layout = { stage: STAGE, timeCounters: 3, staging: [MEADOW, { code: "f3", damage: 3 }], engaged: [{ code: ADDER, seat: 0, damage: 4 }] };
    const quest = tableFromLayout("the-nin-in-eilph", layout, { effects });
    const healed = run(quest, quest.state, { verb: "RemoveTimeFromQuest", amount: 1 });
    expect(healed.cards[idOf(healed, ADDER)]?.damage).toBe(2);
    expect(healed.cards[idOf(healed, "f3")]?.damage).toBe(3);
    const place = tableFromLayout("the-nin-in-eilph", { ...layout, active: { code: EYOT, resources: 2 } }, { effects });
    const untouched = run(place, place.state, { verb: "RemoveTimeCounters", target: "locations", amount: 1, distribute: "firstPlayer" });
    expect(untouched.cards[idOf(untouched, ADDER)]?.damage).toBe(4);
  });

  it("903404:A:1 it heals only while it is in the staging area", () => {
    const t = tableFromLayout("the-nin-in-eilph", { stage: STAGE, timeCounters: 3, active: MEADOW, engaged: [{ code: ADDER, seat: 0, damage: 4 }] });
    const done = run(t, t.state, { verb: "RemoveTimeFromQuest", amount: 1 });
    expect(done.cards[idOf(done, ADDER)]?.damage).toBe(4);
  });

  lineSpec("903404:A:2", "Shadow: an attack that destroys a character takes all progress off the current quest, one that destroys none leaves it", (effects) => {
    const progressAfter = (damage: number): number => {
      const fight = fightEnemy((layout: Layout) => tableFromLayout("the-nin-in-eilph", layout, { effects }), MEADOW, "f0", { stage: STAGE, hand: ["filler"], progress: 4 }, { undefended: true, tweak: (state, made) => updateCard(state, made.hero, { damage }) });
      return fight.run.state.cards[fight.run.state.questStage ?? ""]?.progress ?? -1;
    };
    expect(progressAfter(5)).toBe(0);
    expect(progressAfter(0)).toBe(4);
  });
});

describe("903407:A:1 Rotten Stench is a lasting effect of an encounter card", () => {
  const stenchThreat = (state: ScenarioState, t: ReturnType<typeof at>, code: string): number => modifiedStat(state, state.cards[idOf(state, code)]!, "threat", t.cards);

  lineSpec("903407:A:1", "the +1 Threat is read live until the end of the phase: a location that arrives later has it, one that leaves loses it, and it ends with the phase", (effects) => {
    const t = tableFromLayout("the-nin-in-eilph", { staging: [BOG, FINGER], discard: [EYOT], setAside: ["place"], phase: "Quest", deck: ["f0"] }, { effects });
    const done = resolveRecords(t.state, t.ctx, STENCH, "whenRevealed", undefined).state;
    expect(stenchThreat(done, t, BOG)).toBe(2);
    expect(stenchThreat(done, t, FINGER)).toBe(4);
    expect(stenchThreat(done, t, EYOT)).toBe(4);
    const arrived = moveCard(done, idOf(done, "place"), { zone: "staging" });
    expect(stenchThreat(arrived, t, "place")).toBe(3);
    const left = moveCard(done, idOf(done, FINGER), { zone: "encounterDiscard" });
    expect(stenchThreat(left, t, FINGER)).toBe(3);
    const ended = expireModifiers(arrived, ["endOfPhase"]);
    expect(stenchThreat(ended, t, BOG)).toBe(1);
    expect(stenchThreat(ended, t, "place")).toBe(2);
  });
});

describe("903406:A:2 Quicksand's Shadow lasts until the end of the round", () => {
  it("903406:A:2 the defending character cannot ready until the end of the round, and the flag ends with the round", () => {
    const fight = fightEnemy((layout: Layout) => tableFromLayout("the-nin-in-eilph", layout), QUICKSAND, "f0", { stage: STAGE }, {});
    const state = fight.run.state;
    const hero = state.seats[0]?.heroes[0] ?? "";
    expect(flagged(state, hero, "cannotReady")).toBe(true);
    expect(flagged(expireModifiers(state, ["endOfRound"]), hero, "cannotReady")).toBe(false);
  });
});

describe("903409:B:3 no When Revealed or Shadow effect of a treachery card can be canceled", () => {
  // The first player holds A Test of Will and Éowyn: the cancel Response is offered against the When Revealed effect of Rotten Stench unless the stage bars it.
  const canceled = (stage: string, effects?: Parameters<typeof tableFromLayout>[2]): boolean => {
    const t = tableFromLayout("the-nin-in-eilph", { stage, heroes: [{ code: "01007", seat: 0, resources: 3 }], hand: [{ code: "01050", seat: 0 }], deck: [STENCH, "f0", "f0"], discard: [EYOT], phase: "Quest" }, { ...effects, extra: ["01050", "01007"] });
    const revealed = revealFromTop(t.state, t.ctx, STENCH, []);
    return legalIntents(revealed.state, t.ctx).some((intent) => intent.type === "Trigger" && intent.effectId === "01050:response:1");
  };

  lineSpec("903409:B:3", "while Lost in the Swanfleet (the Nightmare stage 3) is current no Response cancels the When Revealed effect of a treachery, and on another stage 3 it is offered", (effects) => {
    expect(canceled("08098", { effects })).toBe(true);
    expect(canceled(STAGE_THREE, { effects })).toBe(false);
  });
});

describe("903407:A:1 and the end of the phase", () => {
  it("903407:A:1 the +1 Threat ends at the end of the phase: the staged location is back to its printed Threat", () => {
    const t = tableFromLayout("the-nin-in-eilph", { staging: [BOG], discard: [EYOT], deck: ["f0"], phase: "Quest" });
    const done = resolveRecords(t.state, t.ctx, STENCH, "whenRevealed", undefined).state;
    expect(modifiedStat(done, done.cards[idOf(done, BOG)]!, "threat", t.cards)).toBe(2);
    const ended = expireModifiers(done, ["endOfPhase"]);
    expect(modifiedStat(ended, ended.cards[idOf(ended, BOG)]!, "threat", t.cards)).toBe(1);
  });
});
