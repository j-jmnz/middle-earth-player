import { describe, expect, it } from "vitest";

import { fightEnemy, idOf, run, tableFromLayout } from "../../../../test/harness/scene-kit.ts";
import { distinctHeroesReason, SINGLE_HERO_REASON } from "../../player/cost-rules.ts";
import { distinctRule } from "../costs/pay.ts";
import { requiredDefenderReason } from "../armies/defender.ts";
import { askCurrentQuest } from "../wilderland/night.ts";
import { reduce, startScenario } from "../../engine/reduce.ts";
import { expectOk } from "../../core/test-fixture.ts";
import { shadowCards } from "../../core/zones.ts";
import { updateCard } from "../../core/state.ts";
import type { ScenarioState } from "../../core/state.ts";

// Rules: rr.shadow-effects, rr.forced, rr.limits, rr.cost, rr.resource-match, rr.attacks-outside-the-combat-phase, rr.defending-player (data/rules/entries.json); ledger lines 301020:A:1, 301031:A:1, 301034:A:1, 301034:A:2.
// The engine The Aldburg Plot adds to the eorl family beside the Clue objectives: the shadow card with no shadow effect (blank-shadow.ts), the ally paid from one pool (single-pool.ts) and the enemy of the discard pile that engages and attacks (discard-attack.ts).
const table = (layout: Record<string, unknown> = {}) => tableFromLayout("the-aldburg-plot", { stage: "301035", ...layout } as never);
const HEROES = ["300001", "300002", "300003"];

describe("The Spy Master (301020:A:1, blankShadowRevealed)", () => {
  const fight = (shadow: string) => fightEnemy((layout) => table(layout), shadow, "301020", {});

  it("301020:A:1: a shadow card with no shadow effect deals 1 damage to the defender and another shadow card, a second time again for the card it deals, and no third time in one attack", () => {
    // False Lead (301033) and the filler cards of the deck have no shadow effect: the first shadow card and the two it is dealt after are blank, and the limit stops a third.
    const done = fight("301033");
    const before = done.made.state.cards[done.made.hero]?.damage ?? 0;
    const hurt = done.run.state.cards[done.made.hero]?.damage ?? 0;
    // Two Forced uses of 1 damage each, plus the combat damage of the attack itself (its Attack less the hero's Defense).
    expect(hurt - before).toBeGreaterThanOrEqual(2);
    expect(done.run.state.uses.filter((use) => use.effectId === "301020:forced:2")).toHaveLength(2);
  });

  it("a shadow card with a shadow effect does not trigger it", () => {
    const done = fight("301032");
    expect(done.run.state.uses.filter((use) => use.effectId === "301020:forced:2")).toHaveLength(0);
  });
});

describe("Decrepit Hovel (301031:A:1, allyOneHero)", () => {
  const made = (hovel: boolean) => tableFromLayout("the-aldburg-plot", { stage: "301035", heroes: HEROES.slice(0, 2).map((code) => ({ code, seat: 0, resources: 2 })), hand: ["300009"], staging: hovel ? ["301031"] : [], phase: "Planning" } as never, { extra: [...HEROES, "300009"] });

  it("an ally card is paid from one hero's pool while Decrepit Hovel is in play", () => {
    const t = made(true);
    const card = idOf(t.state, "300009");
    const payments = [{ heroId: idOf(t.state, "300001"), amount: 1 }, { heroId: idOf(t.state, "300002"), amount: 1 }];
    expect(distinctHeroesReason(t.state, card, payments, t.ctx)).toBe(SINGLE_HERO_REASON);
    expect(distinctHeroesReason(t.state, card, [{ heroId: idOf(t.state, "300002"), amount: 2 }], t.ctx)).toBeNull();
    expect(distinctRule(t.state, card, t.ctx)).toEqual({ max: 1 });
  });

  it("any number of pools pay without it", () => {
    const t = made(false);
    const card = idOf(t.state, "300009");
    expect(distinctHeroesReason(t.state, card, [{ heroId: idOf(t.state, "300001"), amount: 1 }, { heroId: idOf(t.state, "300002"), amount: 1 }], t.ctx)).toBeNull();
    expect(distinctRule(t.state, card, t.ctx)).toBeUndefined();
  });
});

describe("Sudden Ambush (301034:A:1, EngageDiscardedAndAttack)", () => {
  const instruction = { verb: "EngageDiscardedAndAttack", defender: "highestWillpower" } as const;

  it("the topmost enemy of the discard pile engages the actor and attacks at once, the defender being the ready character with the highest Willpower", () => {
    const t = tableFromLayout("the-aldburg-plot", { stage: "301035", phase: "Encounter", heroes: HEROES.slice(0, 2).map((code) => ({ code, seat: 0, resources: 2 })), discard: ["300039", "301028", "301033"] } as never, { extra: HEROES });
    const done = run(t, t.state, instruction);
    const enemy = done.cards[idOf(done, "301028")];
    expect(enemy).toMatchObject({ zone: "engaged", controller: 0 });
    expect(done.pendingAttack).toMatchObject({ enemyId: enemy?.id, mustDefend: "willpower" });
    expect(requiredDefenderReason(done, idOf(done, "300001"), t.ctx.cards)).toBeNull();
    expect(requiredDefenderReason(done, idOf(done, "300002"), t.ctx.cards)).not.toBeNull();
    // An exhausted Ingold is not ready: Celador, the next highest, is the one to declare.
    const tired = updateCard(done, idOf(done, "300001"), { exhausted: true });
    expect(requiredDefenderReason(tired, idOf(done, "300002"), t.ctx.cards)).toBeNull();
  });

  it("rr.defending-player: the refusals name the highest Willpower, not the most damage, for a defender that may not be declared and for an attack left undefended", () => {
    const t = tableFromLayout("the-aldburg-plot", { stage: "301035", phase: "Encounter", heroes: HEROES.slice(0, 2).map((code) => ({ code, seat: 0, resources: 2 })), discard: ["300039", "301028", "301033"] } as never, { extra: HEROES });
    const done = run(t, t.state, instruction);
    const wrong = reduce(done, { type: "DeclareDefender", defenderId: idOf(done, "300002") }, t.ctx);
    const none = reduce(done, { type: "Undefended" }, t.ctx);
    expect(wrong.ok ? "" : wrong.reason).toMatch(/highest Willpower/);
    expect(none.ok ? "" : none.reason).toMatch(/highest Willpower/);
  });

  it("does nothing with no enemy in the discard pile", () => {
    const t = table({ phase: "Encounter", discard: ["301033"] });
    const done: ScenarioState = run(t, t.state, instruction);
    expect(done.pendingAttack).toBeFalsy();
    expect(done.cards[idOf(done, "301033")]?.zone).toBe("encounterDiscard");
  });

  it("as a Shadow effect the enemy engages at once and its attack follows the attack in progress", () => {
    const t = tableFromLayout("the-aldburg-plot", { stage: "301035", phase: "Encounter", engaged: [{ code: "300040", seat: 0 }], discard: ["301028"] } as never);
    const attacking = idOf(t.state, "300040");
    const during: ScenarioState = { ...t.state, pendingAttack: { enemyId: attacking, seat: 0 } as never };
    const done = run(t, during, instruction, { sourceId: attacking });
    expect(done.cards[idOf(done, "301028")]?.zone).toBe("engaged");
    expect(done.pendingAttack?.enemyId).toBe(attacking);
    expect(done.pendingAttack?.after).toEqual([{ ...instruction, enemy: idOf(done, "301028") }]);
    expect(shadowCards(done.cards[attacking])).toHaveLength(0);
  });
});

describe("The Aldburg Plot's set-aside side quests (301035:A:1)", () => {
  it("the Setup notes the side quests it sets aside, so the first player is asked the current quest once one is staged", async () => {
    const { plotStart, plotWorld } = await import("../../../../test/scenarios/the-aldburg-plot/game.ts");
    const { ctx } = await plotWorld("strong");
    let dealt = startScenario(plotStart(1, 1, "Normal"), ctx);
    while (dealt.window?.kind === "mulligan") dealt = expectOk(reduce(dealt, { type: "Keep" }, ctx)).state;
    expect(Object.values(dealt.cards).some((card) => card.code === "301014" && card.zone === "setAside")).toBe(true);
    expect(dealt.sideQuests).toBe(true);
    const made = table({ staging: ["301014"] });
    const asked = askCurrentQuest({ ...made.state, sideQuests: true, sideAsked: undefined, window: null, mode: "stopped" } as ScenarioState, made.ctx, []);
    expect(asked?.stack.length).toBeGreaterThan(0);
  });
});
