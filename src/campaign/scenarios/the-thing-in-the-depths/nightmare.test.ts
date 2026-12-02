// Rules: dcce.grapple, dcce.ship-objectives, dcce.ship-enemies, rr.replacement-effects, rr.step-6-4-3, rr.shadow-effects, rr.cannot, rr.effects, rr.in-play-and-out-of-play, rr.travel, faq.additional-attacks (data/rules/entries.json).
// The Thing in the Depths Nightmare deck (9050) on the scenario's scene of plain-number heroes (test/scenarios/the-thing-in-the-depths/scene.ts): a test for each record, titled with its printed line, run again without the
// records of the line (it must fail). Lines: 905001:A:3, 905001:A:4, 905002:A:2, 905003:A:2, 905004:A:1, 905004:A:2, 905005:A:2, 905005:A:3, 905006:A:2, 905006:A:3, 905007:A:2, 905007:A:3, 905008:A:1, 905008:A:2.
import { beforeAll, describe, expect } from "vitest";

import type { Effect } from "../../../catalog/boundary.ts";
import type { EngineStep } from "../../../rules/core/intents.ts";
import { modifiedStat } from "../../../rules/core/keywords.ts";
import { updateCard, type ScenarioState } from "../../../rules/core/state.ts";
import { settle } from "../../../rules/engine/machine.ts";
import { EFFECTS } from "../../../effects/index.ts";
import { opening, revealFromTop } from "../../../../test/harness/scene-kit.ts";
import { lineSpec } from "../../../../test/harness/line-spec.ts";
import { CODES, depthsDrive, depthsFight, depthsTable, finish, idOf, idsOf, loadDepthsWorld, send, start, type DepthsLayout, type DepthsTable, type DepthsWorld } from "../../../../test/scenarios/the-thing-in-the-depths/scene.ts";

let world: DepthsWorld;

beforeAll(async () => {
  world = await loadDepthsWorld();
});

const N = { setup: "905001", quarters: "905002", aft: "905003", waters: "905004", duelist: "905005", slithering: "905006", crashing: "905007", maelstrom: "905008" } as const;
const STAGE_3 = "12041";
// The lines a check leaves out: those of the records `lineSpec` took away.
const without = (effects: readonly Effect[], line: string): readonly string[] => (effects === EFFECTS ? [] : [line]);
const make = (effects: readonly Effect[], line: string, layout: DepthsLayout = {}) => depthsTable(world, { ...layout, without: without(effects, line) });
const card = (state: ScenarioState, code: string, at = 0) => state.cards[idsOf(state, code)[at] ?? ""];
const shadowsOn = (state: ScenarioState, id: string): number => Object.values(state.cards).filter((held) => held.zone === "shadow" && held.host === id).length;
// The card is revealed from the top and the choices it opens are answered with `pick` (the first option by default).
const revealedPicking = (made: DepthsTable, code: string, pick?: (state: ScenarioState) => string): ScenarioState => {
  const steps: EngineStep[] = [];
  return finish({ state: revealFromTop(made.state, made.ctx, code, steps).state, steps }, made.ctx, pick).state;
};
const choosing = (want: string) => (state: ScenarioState): string => (state.window?.kind === "choose" ? (state.window.options.includes(want) ? want : (state.window.options[0] ?? "")) : "");
// The enemy of the fight struck the first player this many times (an additional attack is one more).
const attacksBy = (fight: ReturnType<typeof depthsFight>, enemy: string): number => {
  const id = idOf(fight.run.state, enemy);
  return fight.run.steps.filter((step) => step.kind === "strike" && step.side === "enemy" && step.enemyId === id).length;
};
// The players pass the Planning phase: the quest phase begins and its Forced effects resolve.
const beginQuest = (made: DepthsTable): ScenarioState => depthsDrive(send(start({ ...made.state, ...opening("Planning") }), { type: "Pass" }, made.ctx), made.ctx, (state) => state.phase !== "Planning").run.state;
// The refresh phase ends and the next round begins (a window the table holds open, a filler event in hand, is passed).
const endRefresh = (made: DepthsTable, state: ScenarioState = made.state): ScenarioState => {
  const settled = finish({ state: settle({ ...state, ...opening("Refresh") }, made.ctx, []), steps: [] }, made.ctx);
  return depthsDrive(settled, made.ctx, (open) => open.round > state.round).run.state;
};

lineSpec("905001:A:3", "stage 3B: at the beginning of the quest phase with fewer locations in play (the staging area and the active location count) than players, cards are discarded until a location is discarded and it is revealed", (effects) => {
  const revealed = (layout: DepthsLayout) => {
    const made = make(effects, "905001:A:3", { stage: STAGE_3, nightmare: N.setup, deck: ["f0", "place", "f3"], ...layout });
    return beginQuest(made);
  };
  const none = revealed({});
  expect(card(none, "f0")?.zone).toBe("encounterDiscard");
  expect(card(none, "place")?.zone).toBe("staging");
  expect(card(none, "f3")?.zone).toBe("encounterDeck");
  // One location in the staging area, or the active location alone, is enough for 1 player.
  expect(card(revealed({ staging: ["ship-place"] }), "place")?.zone).toBe("encounterDeck");
  expect(card(revealed({ active: "ship-place" }), "place")?.zone).toBe("encounterDeck");
  // With 2 players, one location is too few.
  expect(card(revealed({ seats: 2, staging: ["ship-place"] }), "place")?.zone).toBe("staging");
  // Another stage does not hold it.
  expect(card(revealed({ stage: "12040" }), "place")?.zone).toBe("encounterDeck");
});

lineSpec("905001:A:4", "stage 3B: at the end of the refresh phase the Grapple keyword resolves on each Tentacle enemy in play, and not at another stage", (effects) => {
  const refreshed = (stage: DepthsLayout["stage"]) => {
    const made = make(effects, "905001:A:4", { stage, nightmare: N.setup, staging: [CODES.cargoHold], engaged: [CODES.thrashing] });
    return endRefresh(made);
  };
  expect(card(refreshed(STAGE_3), CODES.thrashing)?.zone).toBe("grappled");
  expect(card(refreshed("12040"), CODES.thrashing)?.zone).toBe("engaged");
});

lineSpec("905002:A:2", "Travel: 2 resources on Captain Sahír, in play or out of play in the set-aside cards, the encounter deck, the discard pile and the victory display, and 1 on each other Raider card in play", (effects) => {
  const traveled = (layout: DepthsLayout) => {
    const made = make(effects, "905002:A:2", { phase: "Travel", stage: STAGE_3, hand: ["filler"], staging: [N.quarters], ...layout });
    return finish(send(start(made.state), { type: "Travel", locationId: idOf(made.state, N.quarters) }, made.ctx), made.ctx).state;
  };
  const resources = (state: ScenarioState, code: string) => card(state, code)?.resources;
  const inPlay = traveled({ allies: true, engaged: ["raider"] });
  expect(resources(inPlay, CODES.sahirAlly)).toBe(2);
  expect(resources(inPlay, "raider")).toBe(1);
  expect(resources(traveled({ setAside: [CODES.sahir] }), CODES.sahir)).toBe(2);
  expect(resources(traveled({ deck: [CODES.sahir, "f0"] }), CODES.sahir)).toBe(2);
  expect(resources(traveled({ discard: [CODES.sahir] }), CODES.sahir)).toBe(2);
  expect(resources(traveled({ victory: [CODES.sahir] }), CODES.sahir)).toBe(2);
});

describe("905003:A:2 an enemy detached from Aft Cabin keeps +3 Defense until the end of the round and no longer after it", () => {
  lineSpec("905003:A:2", "Forced: an enemy detached from Aft Cabin gets +3 Defense until the end of the round, and again no more after it; an enemy detached from another location gets nothing", (effects) => {
    const defense = (state: ScenarioState) => modifiedStat(state, card(state, "creature")!, "defense", world.cards);
    const travel = (to: string) => {
      const made = make(effects, "905003:A:2", { phase: "Travel", hand: ["filler"], staging: [N.aft, "ship-place"], grappled: [["creature", to]] });
      return { made, state: finish(send(start(made.state), { type: "Travel", locationId: idOf(made.state, to) }, made.ctx), made.ctx).state };
    };
    const base = modifiedStat(make(effects, "905003:A:2", { engaged: ["creature"] }).state, card(make(effects, "905003:A:2", { engaged: ["creature"] }).state, "creature")!, "defense", world.cards);
    const detached = travel(N.aft);
    expect(defense(detached.state)).toBe(base + 3);
    expect(defense(endRefresh(detached.made, detached.state))).toBe(base);
    expect(defense(travel("ship-place").state)).toBe(base);
  });
});

lineSpec("905004:A:1", "When Revealed: each character with 1 or less Willpower is exhausted, then each hero and objective ally that is still ready loses all its resources", (effects) => {
  const made = make(effects, "905004:A:1", { allies: true, play: ["ally"], deck: ["f0"] });
  const naasiyah = idOf(made.state, CODES.naasiyahAlly);
  const withTokens = [made.hero, made.hero2, made.sahir ?? "", naasiyah].reduce((state, id) => updateCard(state, id, { resources: 3 }), made.state);
  const state = revealedPicking({ ...made, state: updateCard(withTokens, made.hero2, { exhausted: true }) }, N.waters);
  // The ally and Na'asiyah (Willpower 1 or less) are exhausted and keep their tokens; the ready hero (Willpower 2) and Captain Sahir (Willpower 2 with Black Key) are ready and lose theirs; the exhausted hero keeps its tokens.
  expect(card(state, "ally")?.exhausted).toBe(true);
  expect(state.cards[naasiyah]?.exhausted).toBe(true);
  expect(state.cards[naasiyah]?.resources).toBe(3);
  expect(state.cards[made.hero]?.exhausted).toBe(false);
  expect(state.cards[made.hero]?.resources).toBe(0);
  expect(state.cards[made.sahir ?? ""]?.exhausted).toBe(false);
  expect(state.cards[made.sahir ?? ""]?.resources).toBe(0);
  expect(state.cards[made.hero2]?.resources).toBe(3);
});

// The damage both heroes of the first seat took in the fight (an undefended attack lands on a hero).
const heroDamage = (fight: ReturnType<typeof depthsFight>): number => [fight.made.hero, fight.made.hero2].reduce((sum, id) => sum + (fight.run.state.cards[id]?.damage ?? 0), 0);

lineSpec("905004:A:2", "Shadow: a defending character with 1 or less Willpower leaves the attack undefended", (effects) => {
  const fight = (defender: "ally" | "hero") => depthsFight(world, N.waters, "creature", { play: ["ally"], without: without(effects, "905004:A:2") }, { defender: (made) => (defender === "ally" ? idOf(made.state, "ally") : made.hero) });
  const ally = fight("ally");
  expect(card(ally.run.state, "ally")?.damage ?? 0).toBe(0);
  expect(heroDamage(ally)).toBeGreaterThan(0);
  const hero = fight("hero");
  expect(heroDamage(hero)).toBe(0);
});

// The first hero attacks the engaged Corsair Duelist (Defense 1, 3 hit points) in the player attack step, with 2 damage on it: the hero's Attack of 2 deals the last point.
function duelistStruck(effects: readonly Effect[], layout: DepthsLayout) {
  const made = make(effects, "905005:A:2", { phase: "PlayerAttacks", engaged: [{ code: N.duelist, seat: 0, damage: 2, resources: 2 }], ...layout });
  return finish(send(start(made.state), { type: "DeclareAttackers", enemyId: idOf(made.state, N.duelist), attackerIds: [made.hero] }, made.ctx), made.ctx).state;
}

lineSpec("905005:A:2", "a Corsair Duelist with a resource that would be defeated loses 1 resource and all its damage instead, and is destroyed when it is read to have no resource (Captain's Quarters)", (effects) => {
  const saved = card(duelistStruck(effects, {}), N.duelist);
  expect(saved).toMatchObject({ zone: "engaged", damage: 0, resources: 1 });
  const bare = card(duelistStruck(effects, { engaged: [{ code: N.duelist, seat: 0, damage: 2, resources: 0 }] }), N.duelist);
  expect(bare?.zone).toBe("encounterDiscard");
  const quarters = card(duelistStruck(effects, { staging: [N.quarters], grappled: [["creature", N.quarters]] }), N.duelist);
  expect(quarters?.zone).toBe("encounterDiscard");
});

lineSpec("905005:A:3", "Shadow: the attacking enemy gets +1 Attack for each resource on it", (effects) => {
  const damage = (resources: number) => {
    const fight = depthsFight(world, N.duelist, "creature", { engaged: [{ code: "creature", seat: 0, resources }], without: without(effects, "905005:A:3") }, { defender: (made) => made.hero });
    return fight.run.state.cards[fight.made.hero]?.damage ?? 0;
  };
  // The Creature stand-in has Attack 2 against the hero's Defense 2.
  expect(damage(0)).toBe(0);
  expect(damage(2)).toBe(2);
});

lineSpec("905006:A:2", "Forced: after Slithering Arm engages a player it makes an immediate attack against that player", (effects) => {
  const made = make(effects, "905006:A:2", { phase: "Encounter", staging: [N.slithering], deck: ["f0", "f0", "f0"], hand: ["filler"] });
  // Still in the encounter phase: the attack is the Forced effect's, not the combat phase's.
  const run = depthsDrive(start(made.state), made.ctx, (state) => state.pendingAttack != null || state.phase !== "Encounter").run;
  expect(run.state.phase).toBe("Encounter");
  expect(run.state.pendingAttack?.enemyId).toBe(idOf(run.state, N.slithering));
  expect(card(run.state, N.slithering)?.zone).toBe("engaged");
});

lineSpec("905006:A:3", "Shadow: the defending player either resolves Slithering Arm's grapple keyword (attached to a staging location, or added to the staging area with none there) or treats the attack as undefended", (effects) => {
  const fight = (pick: string, layout: DepthsLayout) => depthsFight(world, N.slithering, "creature", { without: without(effects, "905006:A:3"), ...layout }, { defender: (made) => made.hero, pick: choosing(pick) });
  const grappled = fight("grapple", { staging: [CODES.cargoHold] });
  expect(card(grappled.run.state, N.slithering)?.zone).toBe("grappled");
  const none = fight("grapple", {});
  expect(card(none.run.state, N.slithering)?.zone).toBe("staging");
  // Undefended: the hero named as defender does not take the attack, the attack lands on a hero all the same.
  const undefended = fight("undefended", { staging: [CODES.cargoHold] });
  expect(card(undefended.run.state, N.slithering)?.zone).not.toBe("grappled");
});

lineSpec("905007:A:2", "Forced: after Crashing Arm is detached from a location it is dealt 3 shadow cards", (effects) => {
  const made = make(effects, "905007:A:2", { phase: "Travel", hand: ["filler"], staging: ["ship-place"], grappled: [[N.crashing, "ship-place"]], deck: ["f0", "f0", "f0", "f0", "f0"] });
  const state = finish(send(start(made.state), { type: "Travel", locationId: idOf(made.state, "ship-place") }, made.ctx), made.ctx).state;
  expect(shadowsOn(state, idOf(state, N.crashing))).toBe(3);
});

lineSpec("905007:A:3", "Shadow: the attacking enemy makes an additional attack after this one", (effects) => {
  const fight = depthsFight(world, N.crashing, "creature", { without: without(effects, "905007:A:3") }, { undefended: true });
  expect(attacksBy(fight, "creature")).toBe(2);
});

lineSpec("905008:A:1", "When Revealed: one card is revealed for each location in play with no enemy grappled with it, and with none free of grappled enemies it gains Doomed 5", (effects) => {
  const run = (layout: DepthsLayout) => revealedPicking(make(effects, "905008:A:1", { deck: ["f0", "f0", "f0", "f0"], ...layout }), N.maelstrom);
  const free = run({ staging: ["place", "ship-place"] });
  expect(free.encounterDeck).toHaveLength(2);
  expect(free.seats[0]?.threat).toBe(28);
  const one = run({ staging: ["place", "ship-place"], grappled: [["creature", "place"]] });
  expect(one.encounterDeck).toHaveLength(3);
  const all = run({ staging: ["place"], grappled: [["creature", "place"]] });
  expect(all.encounterDeck).toHaveLength(4);
  expect(all.seats[0]?.threat).toBe(33);
});

lineSpec("905008:A:2", "Shadow: the attacking enemy gets +1 Attack for each enemy grappled with a location", (effects) => {
  const damage = (layout: DepthsLayout) => {
    const fight = depthsFight(world, N.maelstrom, "creature", { without: without(effects, "905008:A:2"), ...layout }, { defender: (made) => made.hero });
    return fight.run.state.cards[fight.made.hero]?.damage ?? 0;
  };
  expect(damage({})).toBe(0);
  expect(damage({ staging: ["place"], grappled: [["raider", "place"]] })).toBe(1);
  expect(damage({ staging: ["place", "ship-place"], grappled: [["raider", "place"], ["raider", "ship-place"]] })).toBe(2);
});
