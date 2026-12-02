// Rules: rr.forced, rr.first-player, rr.defending-player, rr.then, rr.travel, rr.cancel, rr.lasting-effects, rr.step-6-4-1, rr.step-6-4-2, rr.step-6-4-3, rr.shadow-effects, rr.reveal, rr.damage, mec108.side-quests-in-play, dcce.corsair-deck, dcce.sailing-tests,
// faq.additional-attacks (data/rules/entries.json).
import { describe, expect } from "vitest";

import type { Effect } from "../../../catalog/boundary.ts";
import { ruleCause } from "../../../rules/core/cause.ts";
import type { EngineStep } from "../../../rules/core/intents.ts";
import { modifiedStat } from "../../../rules/core/keywords.ts";
import { definePrinted } from "../../../rules/core/printed.ts";
import { expireModifiers, updateCard, type GameEvent, type ScenarioState } from "../../../rules/core/state.ts";
import { attachTo, shadowCards, spawn } from "../../../rules/core/zones.ts";
import { settle } from "../../../rules/engine/machine.ts";
import { excessDamageAfter } from "../../../rules/families/defense/excess.ts";
import { syncConstants } from "../../../rules/interpret/constants.ts";
import { placeQuestProgress, putOnStage } from "../../../rules/quest/quest.ts";
import { fireForced } from "../../../rules/windows/triggers.ts";
import { lineSpec } from "../../../../test/harness/line-spec.ts";
import { enemyCard, fightEnemy, finish, idOf, resolveRecords, revealFromTop, tableFromLayout, type Layout, type LayoutTable, type Run } from "../../../../test/harness/scene-kit.ts";

// The City of Corsairs Nightmare deck (9054): a test for each record whose behaviour needs a game moment, on a table built from a layout, each run again without the records of its line, where it must fail (`lineSpec`). Each title starts with its line id. The
// sea family's own tests (families/sea/nightmare-cards.test.ts, nightmare.test.ts) read the setup card's carried cards and Sword, the Sailing test's starred Forced effects, the Loyalist's undefended attacks and Umbar Bridge's cancel.
const ID = "the-city-of-corsairs";
const LOYALIST = "905403"; // a Raider (Corsair Loyalist)
const PATROL = "905408";
const SAHIR = "11076";
const EXTRA = ["905401", "905403", "905405", "905406", "905407", "905408", "905409", "905410", "11076", "11080"];

const table = (effects: readonly Effect[], layout: Layout = {}): LayoutTable => tableFromLayout(ID, layout, { effects, extra: EXTRA });
const prefer = (id: string) => (state: ScenarioState): string => (state.window?.kind === "choose" ? (state.window.options.includes(id) ? id : (state.window.options[0] ?? "")) : "");
const reveal = (made: LayoutTable, code: string, pick?: (state: ScenarioState) => string): Run & { id: string } => {
  const steps: EngineStep[] = [];
  const shown = revealFromTop(made.state, made.ctx, code, steps);
  return { ...finish({ state: shown.state, steps }, made.ctx, pick), id: shown.id };
};
const announce = (made: LayoutTable, event: GameEvent, pick?: (state: ScenarioState) => string): ScenarioState => {
  const steps: EngineStep[] = [];
  return finish({ state: settle({ ...fireForced({ ...made.state, window: null }, event, made.ctx, steps), mode: "stopped" }, made.ctx, steps), steps }, made.ctx, pick).state;
};
const of = (state: ScenarioState, code: string, zone?: string) => Object.values(state.cards).find((card) => card.code === code && (zone == null || card.zone === zone));
const resourcesOf = (state: ScenarioState, code: string, zone?: string): number => of(state, code, zone)?.resources ?? 0;

// 905403 Corsair Loyalist: the Raider attacker gets 2 resources, or the defending player lets it attack again.
lineSpec("905403:A:2", "Shadow: a Raider attacker gets 2 resources, or the defending player lets it make an additional attack after this one", (effects) => {
  const attack = (answer: string) => fightEnemy((layout: Layout) => table(effects, layout), "905403", LOYALIST, { deck: ["905403", "f0", "f0", "f0", "f0"] }, { undefended: true, pick: prefer(answer) });
  // The shadow card is a second Loyalist; the attacker is the first.
  const resources = attack("resources");
  expect(resourcesOf(resources.run.state, LOYALIST, "engaged")).toBe(2);
  const again = attack("attack");
  const hits = (fight: ReturnType<typeof attack>): number => fight.run.steps.filter((step) => step.kind === "damage").length;
  expect(hits(again)).toBeGreaterThan(hits(resources));
  // A non-Raider attacker gets nothing.
  const plain = fightEnemy((layout: Layout) => table(effects, layout), "905403", "f0", { deck: ["905403", "f0", "f0", "f0"] }, { undefended: true });
  expect(resourcesOf(plain.run.state, "f0", "engaged")).toBe(0);
});

// 905405 Umbar Bridge.
describe("905405:A:2 the engagement cost of each Corsair enemy is 0 until the end of the round", () => {
  lineSpec("905405:A:2", "Travel: reduce the engagement cost of each Corsair enemy to 0 until the end of the round", (effects) => {
    const made = table(effects, { phase: "Travel", staging: ["905405", LOYALIST, "f3"] });
    const done = resolveRecords(made.state, made.ctx, "905405", "travel", idOf(made.state, "905405"), undefined, true).state;
    const cost = (state: ScenarioState, code: string): number => modifiedStat(state, of(state, code)!, "engagementCost", made.ctx.cards);
    expect(cost(done, LOYALIST)).toBe(0);
    expect(cost(done, "f3")).toBe(cost(made.state, "f3"));
    expect(cost(expireModifiers(done, ["endOfRound"]), LOYALIST)).toBe(cost(made.state, LOYALIST));
  });
});

lineSpec("905405:A:1", "X is read live: resources added later in the round raise it, and the tally of the round carries on", (effects) => {
  const made = table(effects, { staging: ["905405", { code: LOYALIST, resources: 2 }] });
  const stage = made.state.questStage!;
  const place = (state: ScenarioState, amount: number): ScenarioState => putOnStage(state, stage, amount, 30, made.ctx.cards, [], () => false, ruleCause("rr.step-3-4"), { counted: false });
  const first = place(made.state, 3);
  expect(first.cards[stage]!.progress).toBe(1);
  const richer = syncConstants(updateCard(first, idOf(first, LOYALIST), { resources: 4 }), made.ctx);
  const second = place(richer, 3);
  // X is 4 now and 2 were canceled already: 2 more are canceled, 1 is placed.
  expect(second.cards[stage]!.progress).toBe(2);
});

lineSpec("905405:A:1", "a side quest that is the current quest is held to the cancel as well", (effects) => {
  const made = table(effects, { staging: ["905405", { code: LOYALIST, resources: 2 }] });
  made.cards.set("sq", definePrinted({ code: "sq", name: "sq", type: "encounter-side-quest", questPoints: 20 }));
  const spawned = spawn({ ...made.state, sideQuests: true }, "sq", { zone: "staging" });
  const current = syncConstants({ ...spawned.state, modifiers: [...spawned.state.modifiers, { instanceId: spawned.id, sourceId: spawned.id, stat: "currentQuest", amount: 1, until: "endOfGame" }] }, made.ctx);
  const done = placeQuestProgress(current, 3, made.cards, [], () => false);
  expect(done.cards[spawned.id]!.progress).toBe(1);
});

// 905406 Inspiring Fury.
lineSpec("905406:A:2", "When Revealed: the first player picks an enemy with the highest Attack in play and it is dealt Inspiring Fury as a facedown shadow card", (effects) => {
  const made = table(effects, { staging: [LOYALIST, PATROL, "f0"], deck: ["f0", "f0"] });
  const loyalist = idOf(made.state, LOYALIST);
  const { state, id } = reveal(made, "905406", prefer(loyalist));
  expect(shadowCards(state.cards[loyalist])).toContain(id);
  expect(shadowCards(state.cards[idOf(state, PATROL)])).not.toContain(id);
  expect(state.cards[id]?.zone).toBe("shadow");
});

lineSpec("905406:A:3", "Shadow: the discard pile is shuffled into the deck, the attacker is dealt 3 more shadow cards, each flipped and resolved in this attack", (effects) => {
  const fight = fightEnemy((layout: Layout) => table(effects, layout), "905406", LOYALIST, { discard: [PATROL, PATROL, PATROL], deck: ["905406"] }, { undefended: true });
  // Each of the 3 Umbar Patrol shadows adds 1 resource to each Raider engaged with the defending player: the attacker itself.
  expect(resourcesOf(fight.run.state, LOYALIST, "engaged")).toBe(3);
});

// 905407 The Cursed Sword: once each round, and once the attack ends.
describe("905407:A:2 the Limit once each round: a second excess in the same round gives nothing, and the next round again", () => {
  lineSpec("905407:A:2", "once each round the excess becomes resources on Captain Sahír once the attack ends: not during it, and not twice in a round", (effects) => {
    const build = (layout: Layout) => table(effects, { staging: layout.engaged ? [] : [SAHIR], ...layout, attached: [{ code: "905407", to: SAHIR, encounter: true }] });
    const fight = fightEnemy(build, "f0", SAHIR, {}, { undefended: true, tweak: (state) => ({ ...state, modifiers: [...state.modifiers, { instanceId: idOf(state, SAHIR), sourceId: idOf(state, SAHIR), stat: "attack", amount: 3, until: "endOfRound" }] }) });
    expect(resourcesOf(fight.during, SAHIR)).toBe(0);
    expect(resourcesOf(fight.run.state, SAHIR)).toBeGreaterThan(0);
    const made = build({});
    const sahir = idOf(made.state, SAHIR);
    const attack = { enemyId: sahir, seat: 0, defense: { excess: 2 } } as NonNullable<ScenarioState["pendingAttack"]>;
    expect(excessDamageAfter(made.state, attack, made.ctx)).not.toBeNull();
    const used = { ...made.state, modifiers: [...made.state.modifiers, { instanceId: sahir, sourceId: sahir, stat: "excessResourcesGiven" as const, amount: 1, until: "endOfRound" as const }] };
    expect(excessDamageAfter(used, attack, made.ctx)).toBeNull();
    expect(excessDamageAfter(expireModifiers(used, ["endOfRound"]), attack, made.ctx)).not.toBeNull();
  });
});

// 905408 Umbar Patrol.
lineSpec("905408:A:1", "at the end of the encounter phase each copy in the staging area adds 2 resources to the Raider enemy with the most, the first player choosing among those tied", (effects) => {
  const end: GameEvent = { trigger: "endOfPhase", seat: null, phase: "Encounter" };
  const made = table(effects, { phase: "Encounter", staging: [PATROL, { code: LOYALIST, resources: 3 }, { code: LOYALIST, resources: 3 }, { code: LOYALIST, resources: 1 }] });
  const ids = Object.values(made.state.cards).filter((card) => card.code === LOYALIST).map((card) => card.id);
  const done = announce(made, end, prefer(ids[1]!));
  expect(ids.map((id) => done.cards[id]!.resources)).toEqual([3, 5, 1]);
  // Engaged, it does nothing; two copies in the staging area add 2 each.
  const engaged = table(effects, { phase: "Encounter", engaged: [PATROL], staging: [{ code: LOYALIST, resources: 3 }] });
  expect(resourcesOf(announce(engaged, end), LOYALIST)).toBe(3);
  const two = table(effects, { phase: "Encounter", staging: [PATROL, PATROL, { code: LOYALIST, resources: 0 }] });
  expect(resourcesOf(announce(two, end), LOYALIST)).toBe(4);
});

lineSpec("905408:A:2", "Shadow: 1 resource on each Raider enemy engaged with the defending player", (effects) => {
  const fight = fightEnemy((layout: Layout) => table(effects, layout), PATROL, LOYALIST, { engaged: [LOYALIST, LOYALIST], deck: ["905408", "f0", "f0", "f0"] }, { undefended: true });
  const raiders = Object.values(fight.run.state.cards).filter((card) => card.code === LOYALIST && card.zone === "engaged");
  expect(raiders.length).toBeGreaterThan(1);
  for (const raider of raiders) expect(raider.resources).toBe(1);
  // A Raider in the staging area gets none.
  const staged = fightEnemy((layout: Layout) => {
    const made = table(effects, layout);
    made.cards.set("raider", enemyCard("raider", { traits: ["Corsair", "Raider"], threat: 1, engagementCost: 99, attack: 2, defense: 1, health: 3 }));
    return made;
  }, PATROL, LOYALIST, { staging: ["raider"], deck: ["905408", "f0", "f0", "f0"] }, { undefended: true });
  expect(of(staged.run.state, "raider", "staging")?.resources).toBe(0);
});

// 905409 Raise the Alarm!.
lineSpec("905409:A:1", "When Revealed: cards are discarded from the top of the encounter deck until a Raider enemy is discarded, which is added to the staging area with 3 resources", (effects) => {
  const made = table(effects, { deck: ["place", "f0", LOYALIST, "f3"] });
  const { state, id } = reveal(made, "905409");
  expect(state.cards[id]?.zone).not.toBe("staging");
  expect(of(state, "place")?.zone).toBe("encounterDiscard");
  expect(of(state, "f0")?.zone).toBe("encounterDiscard");
  expect(of(state, LOYALIST)).toMatchObject({ zone: "staging", resources: 3 });
  expect(of(state, "f3")?.zone).toBe("encounterDeck");
  // With no Raider in the deck none is added.
  const none = reveal(table(effects, { deck: ["place", "f0"] }), "905409").state;
  expect(none.staging.filter((one) => none.cards[one]?.resources === 3)).toHaveLength(0);
});

lineSpec("905409:A:2", "Shadow: a Raider attacker gets 1 resource for each damage its attack dealt, once the attack ends", (effects) => {
  const fight = fightEnemy((layout: Layout) => table(effects, layout), "905409", LOYALIST, { deck: ["905409", "f0", "f0", "f0"] }, { undefended: true });
  const printed = fight.made.ctx.cards.get(LOYALIST)!;
  const dealt = [fight.made.hero, fight.made.hero2].reduce((sum, id) => sum + fight.run.state.cards[id]!.damage, 0);
  expect(dealt).toBe(printed.attack);
  expect(resourcesOf(fight.run.state, LOYALIST, "engaged")).toBe(dealt);
  expect(resourcesOf(fight.during, LOYALIST, "engaged")).toBe(0);
  // A non-Raider attacker gets none.
  const plain = fightEnemy((layout: Layout) => table(effects, layout), "905409", "f0", { deck: ["905409", "f0", "f0", "f0"] }, { undefended: true });
  expect(resourcesOf(plain.run.state, "f0", "engaged")).toBe(0);
});

// 905410 Slave Trade.
const allyCard = (cost: number, health: number) => definePrinted({ code: `ally${cost}`, name: "ally", type: "ally", sphere: "neutral", cost, willpower: 1, attack: 1, defense: 1, health });
lineSpec("905410:A:1", "When Revealed: each player deals 2 damage to an ally they control, and for each ally destroyed the first player puts resources equal to its cost on a Raider enemy", (effects) => {
  const run = (layout: Layout): ScenarioState => {
    const made = table(effects, layout);
    made.cards.set("ally3", allyCard(3, 2));
    made.cards.set("ally2", allyCard(2, 5));
    return reveal(made, "905410", prefer(idOf(made.state, LOYALIST))).state;
  };
  // The first player's ally is destroyed: its cost goes on the Raider.
  const one = run({ play: ["ally3"], staging: [LOYALIST], deck: ["f0", "f0"] });
  expect(of(one, "ally3")?.zone).not.toBe("play");
  expect(resourcesOf(one, LOYALIST)).toBe(3);
  // A player whose ally is not destroyed must not reuse an earlier player's card: the second player's ally survives.
  const two = run({ seats: 2, play: ["ally3", { code: "ally2", seat: 1 }], staging: [LOYALIST], deck: ["f0", "f0"] });
  expect(resourcesOf(two, LOYALIST)).toBe(3);
  expect(of(two, "ally2")?.damage).toBe(2);
  // A player with no ally at all does the same.
  const noAlly = run({ seats: 2, play: ["ally3"], staging: [LOYALIST], deck: ["f0", "f0"] });
  expect(resourcesOf(noAlly, LOYALIST)).toBe(3);
  // Nobody has an ally that dies: nothing is placed.
  const survive = run({ play: ["ally2"], staging: [LOYALIST], deck: ["f0", "f0"] });
  expect(resourcesOf(survive, LOYALIST)).toBe(0);
});

lineSpec("905410:A:2", "Shadow: the defending player discards an attachment they control, and a Raider attacker gets resources equal to its printed cost", (effects) => {
  const attack = (enemy: string) => fightEnemy((layout: Layout) => {
    const made = table(effects, layout);
    made.cards.set("att3", definePrinted({ code: "att3", name: "att3", type: "attachment", sphere: "neutral", cost: 3 }));
    return made;
  }, "905410", enemy, { deck: ["905410", "f0", "f0", "f0"] }, {
    undefended: true,
    tweak: (state, made) => {
      const spawned = spawn(state, "att3", { zone: "play", seat: 0 });
      return attachTo(spawned.state, spawned.id, made.hero);
    },
  });
  const raider = attack(LOYALIST);
  expect(of(raider.run.state, "att3")?.zone).toBe("discard");
  expect(resourcesOf(raider.run.state, LOYALIST, "engaged")).toBe(3);
  const plain = attack("f0");
  expect(of(plain.run.state, "att3")?.zone).toBe("discard");
  expect(resourcesOf(plain.run.state, "f0", "engaged")).toBe(0);
});
