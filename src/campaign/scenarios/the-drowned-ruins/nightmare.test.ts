// Rules: dcce.grotto-deck, rr.cancel, rr.forced, rr.then, rr.travel, rr.first-player, rr.defending-player, rr.effects, rr.resources, rr.reveal, rr.shadow-effects, rr.step-6-4-2, rr.step-6-4-3, rr.lasting-effects, faq.lasting-effects (data/rules/entries.json).
import { beforeAll, describe, expect } from "vitest";

import type { Effect } from "../../../catalog/boundary.ts";
import { loadPrinted } from "../../../../test/harness/catalog.ts";
import { lineSpec } from "../../../../test/harness/line-spec.ts";
import { addStandIns, fightEnemy, revealFromTop } from "../../../../test/harness/scene-kit.ts";
import { CODES, finish, idOf, legalIntents, loadRuinsWorld, resolveRecords, ruinsTable, send, type RuinsLayout, type RuinsWorld } from "../../../../test/scenarios/the-drowned-ruins/scene.ts";
import { EFFECTS } from "../../../effects/index.ts";
import type { EngineStep } from "../../../rules/core/intents.ts";
import { modifiedStat } from "../../../rules/core/keywords.ts";
import { expireModifiers, flagged, updateCard, type CardInstance, type ScenarioState } from "../../../rules/core/state.ts";
import { shadowCards, spawn } from "../../../rules/core/zones.ts";
import { settle } from "../../../rules/engine/machine.ts";
import { syncConstants } from "../../../rules/interpret/constants.ts";
import { fireForced } from "../../../rules/windows/triggers.ts";
import { travelTax } from "../../../rules/families/sea/streets.ts";

// The Drowned Ruins Nightmare deck (9052): a test for each record whose behaviour needs a game moment, on the scenario's table (test/scenarios/the-drowned-ruins/scene.ts), each run again without the records of its line, where it must fail
// (`lineSpec`). Each title starts with its line id. The excess damage of Undersea Cave Troll (905208:A:1), Sulfur Cloud (905211:A:1), Jagged Cavern's first treachery (905204:A:1), Flooded Caverns' victory display (905209:A:2) and the setup
// card's attack (905201:A:3) are also read in families/uncharted/nightmare.test.ts.
const SETUP = "905201";
// An Underwater location of the scenario (Drowned Cave) and a Grotto one (Undersea Grotto) with its Underwater side (Dark Abyss).
const UNDERWATER = "12104";
const GROTTO = "12098";
const GROTTO_BACK = "12101";

let world: RuinsWorld;
beforeAll(async () => {
  world = await loadRuinsWorld();
  addStandIns(world.cards, ["undead", "raider"]);
  for (const [code, card] of await loadPrinted(["905201", "905202", "905203", "905204", "905205", "905206", "905207", "905208", "905209", "905210", "905211"])) world.cards.set(code, card);
});

// The scenario's table on the records given, so a check can run without the records of a line.
const make = (effects: readonly Effect[], layout: RuinsLayout = {}) => {
  const base = ruinsTable(world, { phase: "Quest", ...layout });
  const ctx = { ...base.ctx, effects: [...effects, ...base.ctx.effects.filter((effect) => !EFFECTS.includes(effect))] };
  return { ...base, ctx, state: syncConstants(base.state, ctx) };
};
type Made = ReturnType<typeof make>;
const sided = (code: string, back: string, zone: "staging" | "activeLocation") => ({ code, back, zone });
const idsAt = (state: ScenarioState, code: string): string[] => Object.values(state.cards).filter((card) => card.code === code).map((card) => card.id);
// The instance of the code that lies in the zone (a stand-in code is also in the deck).
const inZone = (state: ScenarioState, code: string, zone: string): CardInstance | undefined => Object.values(state.cards).find((card) => card.code === code && card.zone === zone);
const zoneOf = (state: ScenarioState, code: string): string | undefined => state.cards[idsAt(state, code)[0]!]?.zone;
// The Forced effects of the card, resolved now.
const forced = (made: Made, state: ScenarioState, code: string, pick?: (state: ScenarioState) => string) => resolveRecords(state, made.ctx, code, "forced", idsAt(state, code)[0], pick, true).state;
// The engine announces an event to the Forced effects, the way a step of the game does.
const announced = (made: Made, state: ScenarioState, event: Parameters<typeof fireForced>[1]): ScenarioState => {
  const steps: EngineStep[] = [];
  return finish({ state: settle(fireForced({ ...state, window: null, mode: "stopped" }, event, made.ctx, steps), made.ctx, steps), steps }, made.ctx).state;
};
// The answer of a window: the option named when it is offered, else the first one (a search among several cards).
const prefer = (id: string) => (state: ScenarioState): string => (state.window?.kind === "choose" ? (state.window.options.includes(id) ? id : (state.window.options[0] ?? "")) : "");
// What the players must pay to travel to the location (null: to decline), as the number of threat raises.
const travelCost = (made: Made, to: string | null): number => {
  const tax = travelTax(made.state, made.ctx, to == null ? null : idsAt(made.state, to)[0]!);
  return tax == null ? 0 : tax.instructions.length;
};
const fightWith = (effects: readonly Effect[], shadow: string, layout: RuinsLayout, undefended = false) => fightEnemy((made: RuinsLayout) => make(effects, made), shadow, "f0", layout, { undefended });
const willpowerOf = (made: Made, state: ScenarioState): number => modifiedStat(state, state.cards[idsAt(state, "ally")[0]!]!, "willpower", made.ctx.cards);

// 905201 (the setup card): only the reveal of stage 2A makes Captain Sahír attack each player.
lineSpec("905201:A:3", "only the reveal of stage 2A sets the flag: another stage revealed does not", (effects) => {
  const made = make(effects, { seats: 2 });
  const withSetup = (stage: string): boolean => {
    const synced = syncConstants(spawn(made.state, SETUP, { zone: "nightmare" }).state, made.ctx);
    return flagged(announced(made, synced, { trigger: "stageRevealed", seat: null, subject: idOf(synced, stage) }), "table", "attacksEachPlayer");
  };
  expect(withSetup(CODES.stage2)).toBe(true);
  expect(withSetup(CODES.stage1)).toBe(false);
});

// 905202 Overgrown Passage (Underwater side: Jagged Cavern 905204).
lineSpec("905202:A:1", "while it is the active location no hero collects resources and none gains them from a card effect", (effects) => {
  const active = make(effects, { sided: [sided("905202", "905204", "activeLocation")] });
  expect(flagged(active.state, "table", "noCollect")).toBe(true);
  expect(flagged(active.state, active.hero, "noCardResources")).toBe(true);
  const staged = make(effects, { sided: [sided("905202", "905204", "staging")] });
  expect(flagged(staged.state, "table", "noCollect")).toBe(false);
  expect(flagged(staged.state, staged.hero, "noCardResources")).toBe(false);
});

lineSpec("905202:A:2", "after the players travel to it they may flip it to its Underwater side", (effects) => {
  const made = make(effects, { phase: "Travel", sided: [sided("905202", "905204", "staging")] });
  const traveled = send({ state: made.state, steps: [] }, { type: "Travel", locationId: idsAt(made.state, "905202")[0]! }, made.ctx);
  const done = finish(traveled, made.ctx);
  const offer = legalIntents(done.state, made.ctx).find((intent) => intent.type === "Trigger");
  expect(offer).toBeDefined();
  const flipped = finish(send(done, offer!, made.ctx), made.ctx).state;
  expect(zoneOf(flipped, "905204")).toBe("activeLocation");
});

// 905203 Sharp Precipice (Underwater side: Submerged Crawlway 905205).
lineSpec("905203:A:1", "declining to travel or traveling elsewhere raises each player's threat by 3, traveling to a Sharp Precipice costs nothing", (effects) => {
  const made = make(effects, { phase: "Travel", seats: 2, sided: [sided("905203", "905205", "staging")], staging: [UNDERWATER] });
  expect(travelCost(made, "905203")).toBe(0);
  expect(travelCost(made, UNDERWATER)).toBe(1);
  expect(travelCost(made, null)).toBe(1);
});

lineSpec("905203:A:1", "each copy in the staging area resolves its own Forced effect: two copies raise each player's threat by 3 twice", (effects) => {
  const made = make(effects, { phase: "Travel", sided: [sided("905203", "905205", "staging"), sided("905203", "905205", "staging")], staging: [UNDERWATER] });
  expect(travelCost(made, UNDERWATER)).toBe(2);
  expect(travelCost(made, null)).toBe(2);
  expect(travelCost(made, "905203")).toBe(0);
});

lineSpec("905203:A:2", "after the players travel to it it flips to its Underwater side", (effects) => {
  const made = make(effects, { phase: "Travel", sided: [sided("905203", "905205", "staging")] });
  const traveled = send({ state: made.state, steps: [] }, { type: "Travel", locationId: idsAt(made.state, "905203")[0]! }, made.ctx);
  const done = finish(traveled, made.ctx).state;
  expect(zoneOf(done, "905205")).toBe("activeLocation");
  expect(idsAt(done, "905203")).toEqual([]);
});

// 905204 Jagged Cavern (Grotto side: Overgrown Passage 905202).
lineSpec("905204:A:2", "at the end of the quest phase each player discards their hand, then the first player may flip it to its Grotto side", (effects) => {
  const layout: RuinsLayout = { seats: 2, sided: [sided("905204", "905202", "activeLocation")], hand: ["filler", "filler"] };
  const stays = make(effects, layout);
  const kept = forced(stays, stays.state, "905204", prefer("stay"));
  expect(kept.seats[0]!.hand).toHaveLength(0);
  expect(kept.seats[1]!.hand).toHaveLength(0);
  expect(zoneOf(kept, "905204")).toBe("activeLocation");
  const flips = forced(stays, stays.state, "905204", prefer("flip"));
  expect(zoneOf(flips, "905202")).toBe("activeLocation");
  // Not in the quest phase, or not the active location, it does nothing.
  const other = make(effects, { ...layout, phase: "Combat" });
  expect(forced(other, other.state, "905204", prefer("flip")).seats[0]!.hand).toHaveLength(2);
  const staged = make(effects, { ...layout, sided: [sided("905204", "905202", "staging")] });
  expect(forced(staged, staged.state, "905204", prefer("flip")).seats[0]!.hand).toHaveLength(2);
});

// 905205 Submerged Crawlway (Grotto side: Sharp Precipice 905203).
lineSpec("905205:A:1", "at the beginning of the combat phase each engaged enemy is dealt 1 additional shadow card", (effects) => {
  const made = make(effects, { phase: "Combat", sided: [sided("905205", "905203", "activeLocation")], engaged: ["f0", "f3"], deck: ["f0", "f0", "f0", "f0"] });
  const done = forced(made, made.state, "905205");
  for (const code of ["f0", "f3"]) expect(shadowCards(inZone(done, code, "engaged"))).toHaveLength(1);
  // Not while another location is the active location.
  const other = make(effects, { phase: "Combat", active: UNDERWATER, engaged: ["f0"], deck: ["f0", "f0"] });
  expect(shadowCards(inZone(forced(other, other.state, "905205"), "f0", "engaged"))).toHaveLength(0);
});

lineSpec("905205:A:2", "at the end of the quest phase each player searches for an enemy and adds it to the staging area, then the first player may flip it", (effects) => {
  const layout: RuinsLayout = { seats: 2, sided: [sided("905205", "905203", "activeLocation")], deck: ["undead", "f0"], discard: ["f3"] };
  const made = make(effects, layout);
  const flips = forced(made, made.state, "905205", prefer("flip"));
  expect(flips.staging).toHaveLength(2);
  expect(flips.staging.map((id) => flips.cards[id]?.code)).toContain("undead");
  expect(zoneOf(flips, "905203")).toBe("activeLocation");
  expect(zoneOf(forced(made, made.state, "905205", prefer("stay")), "905205")).toBe("activeLocation");
});

lineSpec("905205:A:2", "the flip is offered only when the search added an enemy (rr.then)", (effects) => {
  const offered = (deck: string[]): string[] => {
    const made = make(effects, { sided: [sided("905205", "905203", "activeLocation")], deck });
    const asked: string[] = [];
    forced(made, made.state, "905205", (state) => {
      if (state.window?.kind === "choose") asked.push(...state.window.options);
      return prefer("stay")(state);
    });
    return asked;
  };
  expect(offered(["undead", "place"])).toContain("flip");
  expect(offered(["place"])).not.toContain("flip");
});

// 905206 Submerged Dead.
lineSpec("905206:A:1", "When Revealed with an Underwater active location each other Submerged Dead in the encounter discard pile is added to the staging area", (effects) => {
  const made = make(effects, { active: UNDERWATER, discard: ["905206", "905206", "place"], deck: ["f0"] });
  const revealed = finish({ state: revealFromTop(made.state, made.ctx, "905206", []).state, steps: [] }, made.ctx).state;
  expect(revealed.staging.filter((id) => revealed.cards[id]?.code === "905206")).toHaveLength(3);
  expect(zoneOf(revealed, "place")).toBe("encounterDiscard");
  const dry = make(effects, { active: GROTTO, discard: ["905206"], deck: ["f0"] });
  const dryRevealed = finish({ state: revealFromTop(dry.state, dry.ctx, "905206", []).state, steps: [] }, dry.ctx).state;
  expect(dryRevealed.staging.filter((id) => dryRevealed.cards[id]?.code === "905206")).toHaveLength(1);
});

lineSpec("905206:A:2", "Shadow: with an Underwater active location it goes into play in the staging area and stays there", (effects) => {
  const under = fightWith(effects, "905206", { active: UNDERWATER }, true);
  expect(under.run.state.cards[idsAt(under.run.state, "905206")[0]!]?.zone).toBe("staging");
  const dry = fightWith(effects, "905206", { active: GROTTO }, true);
  expect(dry.run.state.cards[idsAt(dry.run.state, "905206")[0]!]?.zone).not.toBe("staging");
});

// 905207 Great Shark.
lineSpec("905207:A:1", "+1 Threat, +1 Attack and +1 Defense for each Underwater location in the victory display", (effects) => {
  const made = make(effects, { staging: ["905207"], victory: [UNDERWATER, GROTTO_BACK, GROTTO] });
  const shark = made.state.cards[idsAt(made.state, "905207")[0]!]!;
  const printed = world.cards.get("905207")!;
  expect(modifiedStat(made.state, shark, "threat", made.ctx.cards)).toBe((printed.threat ?? 0) + 2);
  expect(modifiedStat(made.state, shark, "attack", made.ctx.cards)).toBe((printed.attack ?? 0) + 2);
  expect(modifiedStat(made.state, shark, "defense", made.ctx.cards)).toBe((printed.defense ?? 0) + 2);
});

lineSpec("905207:A:2", "it cannot be engaged or damaged unless the active location is Underwater", (effects) => {
  const held = (layout: RuinsLayout) => {
    const made = make(effects, { staging: ["905207"], ...layout });
    const id = idsAt(made.state, "905207")[0]!;
    return [flagged(made.state, id, "cannotBeEngaged"), flagged(made.state, id, "cannotTakeDamage")];
  };
  expect(held({ active: GROTTO })).toEqual([true, true]);
  expect(held({})).toEqual([true, true]);
  expect(held({ active: UNDERWATER })).toEqual([false, false]);
});

lineSpec("905207:A:3", "at the beginning of the encounter phase an engaged Great Shark returns to the staging area unless the active location is Underwater", (effects) => {
  const dry = make(effects, { phase: "Encounter", engaged: ["905207"], active: GROTTO });
  expect(zoneOf(forced(dry, dry.state, "905207"), "905207")).toBe("staging");
  const wet = make(effects, { phase: "Encounter", engaged: ["905207"], active: UNDERWATER });
  expect(zoneOf(forced(wet, wet.state, "905207"), "905207")).toBe("engaged");
});

// 905208 Undersea Cave Troll: the defending player chooses the source of each point, objective-ally and hero pool both offered.
lineSpec("905208:A:1", "the defending player chooses the source of each point: an objective-ally or a hero's pool, both offered", (effects) => {
  const offered: string[][] = [];
  const fight = fightEnemy((layout: RuinsLayout) => make(effects, layout), "f0", "905208", { play: [CODES.captainSahir] }, {
    undefended: true,
    tweak: (state, made) => updateCard(updateCard(updateCard(state, made.hero, { resources: 2 }), made.hero2, { resources: 2 }), idsAt(state, CODES.captainSahir)[0]!, { resources: 2 }),
    pick: (state) => {
      if (state.window?.kind !== "choose") return "";
      offered.push([...state.window.options]);
      return state.window.options.includes("ally") ? "ally" : (state.window.options[0] ?? "");
    },
  });
  expect(offered.flat()).toEqual(expect.arrayContaining(["hero", "ally"]));
  const sahir = fight.run.state.cards[idsAt(fight.run.state, CODES.captainSahir)[0]!]!;
  expect(sahir.resources).toBeLessThan(2);
});

// 905209 Flooded Caverns.
lineSpec("905209:A:1", "in the staging area with an Underwater active location it adds that location's Threat to its own", (effects) => {
  const wet = make(effects, { staging: ["905209"], active: UNDERWATER });
  const caverns = wet.state.cards[idsAt(wet.state, "905209")[0]!]!;
  expect(modifiedStat(wet.state, caverns, "threat", wet.ctx.cards)).toBe((world.cards.get("905209")?.threat ?? 0) + (world.cards.get(UNDERWATER)?.threat ?? 0));
  const dry = make(effects, { staging: ["905209"], active: GROTTO });
  expect(modifiedStat(dry.state, dry.state.cards[idsAt(dry.state, "905209")[0]!]!, "threat", dry.ctx.cards)).toBe(world.cards.get("905209")?.threat);
});

// 905210 Pit Into the Depths.
const reveal210 = (made: Made) => finish({ state: revealFromTop(made.state, made.ctx, "905210", []).state, steps: [] }, made.ctx).state;
describe("905210:A:1 the -1 Willpower lasts until the end of the quest phase, and to the end of the next one when it is revealed outside it", () => {
  lineSpec("905210:A:1", "each ally gets -1 Willpower until the end of the quest phase, one that enters play later too, and an active Grotto location flips to its Underwater side", (effects) => {
    const made = make(effects, { sided: [{ ...sided(GROTTO, GROTTO_BACK, "activeLocation"), progress: 2 }], play: ["ally"], deck: ["f0"] });
    const done = reveal210(made);
    const base = world.cards.get("ally")?.willpower ?? 0;
    expect(willpowerOf(made, done)).toBe(base - 1);
    const later = spawn(done, "ally", { zone: "play", seat: 0 });
    expect(modifiedStat(later.state, later.state.cards[later.id]!, "willpower", made.ctx.cards)).toBe(base - 1);
    expect(zoneOf(done, GROTTO_BACK)).toBe("activeLocation");
    expect(done.cards[idsAt(done, GROTTO_BACK)[0]!]?.progress).toBe(0);
  });

  lineSpec("905210:A:1", "revealed outside the quest phase the -1 Willpower lasts to the end of the next quest phase", (effects) => {
    const made = make(effects, { phase: "Planning", play: ["ally"], deck: ["f0"] });
    const done = reveal210(made);
    const base = world.cards.get("ally")?.willpower ?? 0;
    expect(willpowerOf(made, done)).toBe(base - 1);
    // The planning phase ending does not end it; the quest phase does.
    expect(willpowerOf(made, expireModifiers(done, ["endOfPhase"]))).toBe(base - 1);
    expect(willpowerOf(made, expireModifiers(done, ["endOfPhase", "endOfQuestPhase"]))).toBe(base);
  });
});

lineSpec("905210:A:2", "Shadow: with an Underwater active location the attack is treated as undefended", (effects) => {
  const damage = (layout: RuinsLayout): number => {
    const fight = fightWith(effects, "905210", layout);
    return [fight.made.hero, fight.made.hero2].reduce((sum, id) => sum + fight.run.state.cards[id]!.damage, 0);
  };
  expect(damage({ active: UNDERWATER })).toBeGreaterThan(damage({ active: GROTTO }));
});
