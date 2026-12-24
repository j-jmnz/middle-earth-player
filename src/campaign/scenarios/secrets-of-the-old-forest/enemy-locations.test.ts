// Rules: rr.engaged, rr.damage, rr.explored, rr.destroy, rr.travel, rr.player-elimination, rr.threat-elimination-level, alep.faq-secrets-of-the-old-forest.
import { describe, expect, it } from "vitest";

import type { Effect, Instruction } from "../../../catalog/boundary.ts";
import { derivedEffects } from "../../../catalog/effect-index.ts";
import { EFFECTS } from "../../../effects/index.ts";
import { consideredEngagedSeats } from "../../../rules/core/engaged.ts";
import { hitPointsLeft, modifiedStat } from "../../../rules/core/modified-stat.ts";
import { printedOf } from "../../../rules/core/printed.ts";
import type { EngineStep } from "../../../rules/core/intents.ts";
import type { ScenarioState } from "../../../rules/core/state.ts";
import { settle } from "../../../rules/engine/machine.ts";
import { pushEffectFrame } from "../../../rules/interpret/effect-frames.ts";
import { tableFromLayout, type Layout, type LayoutTable } from "../../../../test/harness/layout.ts";
import { fight, finish, idOf, legalIntents, opened, resolveRecords, revealedTop, send, type Run } from "../../../../test/harness/scene-kit.ts";

// Each location is also an enemy (The Living Woods), one test for each way the two types are read; then the two ways to lose the rules give, and the shared Drawing Attention cards on this scenario's locations.
const SCENARIO = "secrets-of-the-old-forest";
const [POPLAR, WOODS, WILLOW, VALLEY, SEA, PINES, OAKS, BRAMBLES, NAMELESS] = ["307080", "307081", "307083", "307084", "307085", "307086", "307087", "307088", "307089"];
const [TOM, CLAW, SONG, ROAD] = ["307091", "307092", "307094", "307025"];
const [SIGN, HEART, FOREST_HEART] = ["307103", "307104", "307105"];
const [THALIN, LEGOLAS, SWORD] = ["01006", "01005", "10142"];
const FEINT = "01034";
const PLAYER = [THALIN!, LEGOLAS!, SWORD!, FEINT];

type Made = LayoutTable;
const table = (layout: Layout): { made: Made; run: Run } => {
  const made = tableFromLayout(SCENARIO, layout, { extra: PLAYER });
  return { made, run: opened(made) };
};
const card = (state: ScenarioState, code: string) => state.cards[idOf(state, code)]!;
/** The instructions resolved for the first player with the round stopped; choices take their first option. */
const resolve = (made: Made, state: ScenarioState, instructions: Instruction[]): { state: ScenarioState; steps: EngineStep[] } => {
  const steps: EngineStep[] = [];
  const pushed = pushEffectFrame({ ...state, window: null, mode: "stopped" }, { frame: "forced", sourceId: null, actor: 0, peril: false, effectId: "test", instructions, cancel: null, blockCancel: null }, steps);
  return finish({ state: settle(pushed, made.ctx, steps), steps }, made.ctx);
};
const offered = (made: Made, state: ScenarioState, type: string) => legalIntents(state, made.ctx).filter((intent) => intent.type === type);
const attackWith = (made: Made, run: Run, enemy: string, attackers: string[]): Run => finish(send(run, { type: "DeclareAttackers", enemyId: idOf(run.state, enemy), attackerIds: attackers }, made.ctx), made.ctx);

describe("an engaged location is an enemy (307081:A:1)", () => {
  it("307081:A:1 a player engages it from the staging area, and it then adds no Threat and is no travel target", () => {
    const { made, run } = table({ phase: "Encounter", staging: [WOODS!, SEA!] });
    const engaged = send(run, { type: "Engage", enemyId: idOf(run.state, SEA!) }, made.ctx).state;
    expect(card(engaged, SEA!).zone).toBe("engaged");
    const travel = table({ phase: "Travel", staging: [WOODS!], engaged: [SEA!] });
    expect(offered(travel.made, travel.run.state, "Travel")).toEqual([]);
  });

  it("307081:A:1 is attacked, and the damage is progress, not damage", () => {
    const { made, run } = table({ phase: "PlayerAttacks", staging: [WOODS!], engaged: [NAMELESS!] });
    // Two heroes of 2 Attack against Defense 0.
    const after = attackWith(made, run, NAMELESS!, [made.hero, made.hero2]).state;
    expect(card(after, NAMELESS!)).toMatchObject({ damage: 0, progress: 4, zone: "engaged" });
    expect(hitPointsLeft(after, card(after, NAMELESS!), made.ctx.cards)).toBe(modifiedStat(after, card(after, NAMELESS!), "questPoints", made.ctx.cards) - 4);
  });

  it("307081:A:1 explored by an attack it is a destroyed enemy and an explored location", () => {
    const { made, run } = table({ phase: "PlayerAttacks", staging: [WOODS!], engaged: [{ code: SEA!, progress: 4 }] });
    const after = attackWith(made, run, SEA!, [made.hero]);
    expect(card(after.state, SEA!).zone).toBe("encounterDiscard");
    expect(after.steps.some((step) => step.kind === "destroy")).toBe(true);
  });

  it("307081:A:1 Legolas answers an explored location as a destroyed enemy", () => {
    const { made, run } = table({ phase: "PlayerAttacks", stage: SIGN, staging: [WOODS!], engaged: [{ code: SEA!, progress: 4 }], heroes: [LEGOLAS!] });
    const after = send(run, { type: "DeclareAttackers", enemyId: idOf(run.state, SEA!), attackerIds: [idOf(run.state, LEGOLAS!)] }, made.ctx);
    expect(offered(made, after.state, "Trigger").map((intent) => (intent as { cardId: string }).cardId)).toContain(idOf(after.state, LEGOLAS!));
  });

  it("307081:A:1 attacks the player it is engaged with, is dealt a shadow card and can be defended", () => {
    const { made, run } = table({ phase: "Combat", staging: [WOODS!], engaged: [NAMELESS!], deck: ["f0", "f0"] });
    const done = fight(made, run, (now) => now.cards[made.hero]!.damage > 0, { defender: "dh1" });
    // Nameless Tree's Attack is its Threat, against the hero's 2 Defense; the Forced finds no event in hand.
    expect(done.state.cards[made.hero]!.damage).toBe((printedOf(made.ctx.cards, NAMELESS!).threat ?? 0) - 2);
    expect(done.steps.some((step) => step.kind === "strike")).toBe(true);
  });

  it("307081:A:1 has no printed hit points, so Sword of Númenor does not answer it", () => {
    const { made, run } = table({ phase: "PlayerAttacks", staging: [WOODS!], engaged: [{ code: NAMELESS!, progress: 7 }], attached: [{ code: SWORD!, to: "dh1" }] });
    expect(printedOf(made.ctx.cards, NAMELESS!).health).toBeNull();
    expect(modifiedStat(run.state, card(run.state, NAMELESS!), "questPoints", made.ctx.cards)).toBeGreaterThanOrEqual(5);
    const after = send(run, { type: "DeclareAttackers", enemyId: idOf(run.state, NAMELESS!), attackerIds: [made.hero, made.hero2] }, made.ctx);
    expect(card(after.state, NAMELESS!).zone).toBe("encounterDiscard");
    expect(offered(made, after.state, "Trigger")).toEqual([]);
  });

  it("307081:A:1 a return of an engaged enemy (A Light in the Dark) takes it to the staging area with its progress", () => {
    const { made, run } = table({ phase: "Planning", staging: [WOODS!], engaged: [{ code: SEA!, progress: 2 }] });
    const after = resolve(made, run.state, [{ verb: "Pick", pick: { type: "enemy", control: "any", engaged: "you" } }, { verb: "ReturnToStaging", target: { kind: "picked" } }]).state;
    expect(card(after, SEA!)).toMatchObject({ zone: "staging", progress: 2 });
  });

  it("307081:A:1 Thalin's 1 damage to a revealed enemy is 1 progress on a location", () => {
    const { made, run } = table({ staging: [WOODS!], heroes: [THALIN!], deck: ["f0"] });
    const committed = { ...run.state, cards: { ...run.state.cards, [idOf(run.state, THALIN!)]: { ...card(run.state, THALIN!), committed: true } } };
    const after = revealedTop({ state: committed, ctx: made.ctx }, SEA!);
    expect(card(after, SEA!)).toMatchObject({ zone: "staging", progress: 1, damage: 0 });
  });

  it("307081:A:1 a non-unique enemy pick takes a staged location and leaves out Old Man Willow", () => {
    const { made, run } = table({ staging: [WOODS!, WILLOW!, SEA!] });
    const after = resolve(made, run.state, [{ verb: "Each", pick: { type: "enemy", control: "any", staging: true, nonUnique: true }, instructions: [{ verb: "DamageCard", amount: 1, target: "picked" }] }]).state;
    expect(card(after, SEA!).progress).toBe(1);
    expect(card(after, WILLOW!).progress).toBe(0);
  });
});

describe("a location that is also an enemy stays a location (307081:A:1)", () => {
  it("307081:A:1 is traveled to, and takes the quest's progress as the active location", () => {
    const { made, run } = table({ phase: "Travel", staging: [WOODS!, SEA!] });
    const traveled = send(run, { type: "Travel", locationId: idOf(run.state, SEA!) }, made.ctx);
    expect(traveled.state.activeLocation).toBe(idOf(traveled.state, SEA!));
    const quest = table({ phase: "Quest", staging: [WOODS!], active: SEA });
    const sent = send(quest.run, { type: "Commit", cardIds: [quest.made.hero, quest.made.hero2] }, quest.made.ctx);
    const after = fight(quest.made, sent, (now) => now.cards[idOf(now, SEA!)]!.progress > 0).state;
    // 4 Willpower against no Threat.
    expect(card(after, SEA!)).toMatchObject({ zone: "activeLocation", progress: 4 });
  });

  it("307081:A:1 explored by progress it is not a destroyed enemy, and by damage it is", () => {
    // A probe record that answers a destroyed enemy, so that the event can be read.
    const probe: Effect = { id: "307081:forced:9", cardCode: WOODS!, lines: ["307081:A:9"], timing: "forced", trigger: "enemyDestroyed", subject: { type: "card", control: "any" }, instructions: [{ verb: "RaiseThreat", amount: 7 }] };
    const effects = derivedEffects(EFFECTS, () => true, [probe]);
    for (const [instructions, raised] of [[[{ verb: "PlaceProgressOn", amount: 1, target: "activeLocation" }], 0], [[{ verb: "DamageEach", amount: 1, pick: { type: "enemy", control: "any" } }], 7]] as const) {
      const made = tableFromLayout(SCENARIO, { staging: [WOODS!], active: { code: SEA!, progress: 4 } }, { effects });
      const after = resolve(made, opened(made).state, [...instructions] as Instruction[]).state;
      expect(card(after, SEA!).zone, instructions[0].verb).not.toBe("activeLocation");
      expect(after.seats[0]!.threat - 28, instructions[0].verb).toBe(raised);
    }
  });

  it("307081:A:1 progress on each staging location (Northern Tracker) passes an engaged one", () => {
    const { made, run } = table({ staging: [WOODS!, SEA!], engaged: [PINES!] });
    const after = resolve(made, run.state, [{ verb: "PlaceProgressOn", amount: 1, target: "eachStagingLocation" }]).state;
    expect(card(after, SEA!).progress).toBe(1);
    expect(card(after, PINES!).progress).toBe(0);
  });
});

describe("the active location that is considered engaged (307104:B:1, 307105:B:1)", () => {
  it("307104:B:1 attacks the first player in the combat phase and can be attacked by him, and stays active", () => {
    const { made, run } = table({ phase: "Combat", stage: HEART, staging: [WOODS!], active: VALLEY, deck: ["f0", "f0"] });
    const struck = fight(made, run, (now) => now.cards[made.hero]!.damage > 0, { defender: "dh1" });
    expect(struck.state.cards[made.hero]!.damage).toBeGreaterThan(0);
    const attacking = table({ phase: "PlayerAttacks", stage: HEART, staging: [WOODS!], active: VALLEY });
    const after = attackWith(attacking.made, attacking.run, VALLEY!, [attacking.made.hero, attacking.made.hero2]).state;
    expect(after.activeLocation).toBe(idOf(after, VALLEY!));
    expect(card(after, VALLEY!).progress).toBe(4);
  });

  it("307105:B:1 Grey Lady Poplar attacks each player, and each may attack her", () => {
    const { made, run } = table({ seats: 2, phase: "Combat", stage: FOREST_HEART, staging: [WOODS!], active: POPLAR, deck: ["f0", "f0", "f0", "f0"] });
    const done = fight(made, run, (now) => now.window?.kind === "playerAttack");
    expect(done.steps.filter((step) => step.kind === "attack")).toHaveLength(2);
    expect(consideredEngagedSeats(done.state, idOf(done.state, POPLAR!), [0, 1])).toEqual([0, 1]);
  });
});

describe("Feint on the active location that is considered engaged (01034:A:1)", () => {
  const feint = (made: Made, run: Run): Run => send(run, { type: "PlayCard", cardId: idOf(run.state, FEINT), payments: [{ heroId: made.hero, amount: 1 }] }, made.ctx);
  const attacks = (run: Run) => run.steps.filter((step) => step.kind === "attack");

  it("01034:A:1 stops the attack of the active location against the first player (307104:B:1)", () => {
    const { made, run } = table({ phase: "Combat", stage: HEART, staging: [WOODS!], active: VALLEY, hand: [FEINT], heroResources: 3, deck: ["f0", "f0"] });
    const after = fight(made, feint(made, run), (now) => now.phase !== "Combat");
    expect(after.state.seats[0]!.hand).toEqual([]);
    expect(attacks(after)).toEqual([]);
  });

  it("01034:A:1 cannot choose Grey Lady Poplar, who is immune to player card effects (307080:A:1, 307105:B:1)", () => {
    const { made, run } = table({ seats: 2, phase: "Combat", stage: FOREST_HEART, staging: [WOODS!], active: POPLAR, hand: [{ code: FEINT, seat: 0 }], heroResources: 3, deck: ["f0", "f0", "f0", "f0"] });
    expect(consideredEngagedSeats(run.state, idOf(run.state, POPLAR!), [0, 1])).toEqual([0, 1]);
    expect(offered(made, run.state, "PlayCard")).toEqual([]);
  });
});

describe("Grey Lady Poplar with attached Forest cards (307080:A:2)", () => {
  const attached = (code: string) => ({ code, to: POPLAR!, encounter: true as const });

  it("307080:A:2 her attack runs the Forced of each attached copy", () => {
    const { made, run } = table({ phase: "Combat", stage: FOREST_HEART, staging: [WOODS!], active: POPLAR, attached: [attached(VALLEY!), attached(VALLEY!)], deck: ["f0", "f0"] });
    const after = fight(made, run, (now) => now.seats[0]!.threat >= 30).state;
    expect(after.seats[0]!.threat).toBe(30);
  });

  it("307080:A:2 an attached card is no location in play: Ill Will and a location pick leave it out", () => {
    const { made, run } = table({ stage: FOREST_HEART, staging: [WOODS!, "307096", PINES!], active: POPLAR, attached: [attached(SEA!)] });
    expect(modifiedStat(run.state, card(run.state, SEA!), "threat", made.ctx.cards)).toBe(printedOf(made.ctx.cards, SEA!).threat);
    const after = resolve(made, run.state, [{ verb: "Each", pick: { type: "location", control: "any" }, instructions: [{ verb: "PlaceProgressOn", amount: 1, target: "picked" }] }]).state;
    expect(card(after, SEA!).progress).toBe(0);
    expect(card(after, PINES!).progress).toBe(1);
  });
});

describe("the end-of-round Forced effects are for the staging area (307084:A:1, 307088:A:1)", () => {
  it("307088:A:1 an engaged Choking Brambles damages no hero at the end of the round", () => {
    const { made, run } = table({ phase: "Planning", staging: [WOODS!], engaged: [BRAMBLES!] });
    const after = fight(made, run, (now) => now.round > run.state.round, { defender: "dh2" });
    // Its attack and its declared-defender Forced reach dh2 only.
    expect(after.state.cards[made.hero]!.damage).toBe(0);
  });
});

describe("the losses (rr.player-elimination, rr.threat-elimination-level)", () => {
  it("307084:A:2 loses when the Forced raises the last player's threat to 50", () => {
    const { made, run } = table({ phase: "Combat", staging: [WOODS!], engaged: [VALLEY!], threat: [49, 0], deck: ["f0", "f0"] });
    expect(fight(made, run, (now) => now.lost).state.lost).toBe(true);
  });

  it("307087:A:1 and 307088:A:1 lose when the last hero dies of them", () => {
    const { made, run } = table({ phase: "Planning", staging: [WOODS!, BRAMBLES!], active: OAKS });
    const hurt = { ...run.state, cards: { ...run.state.cards, [made.hero]: { ...run.state.cards[made.hero]!, damage: 5 }, [made.hero2]: { ...run.state.cards[made.hero2]!, damage: 6, zone: "discard" as const } }, seats: run.state.seats.map((seat) => ({ ...seat, heroes: [made.hero] })) as unknown as ScenarioState["seats"] };
    expect(fight(made, { state: hurt, steps: [] }, (now) => now.round > run.state.round).state.lost).toBe(true);
  });
});

describe("the Drawing Attention cards with the locations (307025:A:2)", () => {
  it("307025:A:2 counts the engaged location and the active one that is considered engaged", () => {
    const { made, run } = table({ stage: HEART, staging: [WOODS!], engaged: [SEA!], active: VALLEY });
    const after = resolveRecords(run.state, made.ctx, ROAD!, "shadow").state;
    expect(after.cards[made.hero]!.damage + after.cards[made.hero2]!.damage).toBe(2);
  });

  it("307092:A:3 Claw Marks takes an engaged location, never the active one", () => {
    const { made, run } = table({ staging: [WOODS!, PINES!], engaged: [SEA!], active: VALLEY });
    const after = revealedTop({ state: run.state, ctx: made.ctx }, CLAW!);
    expect(card(after, CLAW!).host).toBe(idOf(after, SEA!));
  });

  it("307094:A:2 with two players only a hero of the first player takes Song of Sleep", () => {
    const { made, run } = table({ seats: 2, firstPlayer: 1, staging: [WOODS!] });
    const state = { ...run.state, firstPlayer: 1 };
    const after = revealedTop({ state, ctx: made.ctx }, SONG!);
    expect(after.seats[1]!.heroes).toContain(card(after, SONG!).host);
  });

  it("307091:A:2 a side quest of the shared sets is a choice of Old Tom Bombadil", () => {
    const { made, run } = table({ staging: [WOODS!, "307027"], deck: ["f0", "f0"] });
    const after = revealedTop({ state: run.state, ctx: made.ctx }, TOM!);
    expect(card(after, TOM!).zone).toBe("victory");
  });

  it("307025:A:1 the When Revealed of Get Off the Road! damages characters, not the locations", () => {
    const { made, run } = table({ staging: [WOODS!], engaged: [SEA!] });
    const after = revealedTop({ state: run.state, ctx: made.ctx }, ROAD!);
    expect(card(after, SEA!).progress).toBe(0);
    expect(after.cards[made.hero]!.damage + after.cards[made.hero2]!.damage).toBe(2);
  });
});
