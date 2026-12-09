// Rules: rr.replacement-effects, rr.explored, rr.damage, rr.cannot, rr.blank, rr.first-player, rr.guarded, rr.winning-the-game, rr.action, rr.printed, rr.cost, rr.in-play-and-out-of-play (data/rules/entries.json); ledger lines 303085:A:2, 303088:A:1, 303088:A:2, 303100:B:2, 303100:B:3 (docs/scenarios/oaths-of-the-rohirrim/the-gap-of-rohan.md, Gálmód and the Escort, Snowbank).
import { describe, expect, it } from "vitest";

import type { Effect, Instruction } from "../../../catalog/boundary.ts";
import { quest } from "../../../../test/harness/card-spec.ts";
import { playedLayout } from "../../../../test/harness/card-spec-play.ts";
import { lineSpec } from "../../../../test/harness/line-spec.ts";
import { idOf, idsOf, legalIntents, opened, run as runInstruction, send, tableFromLayout, zoneOf, type Layout } from "../../../../test/harness/scene-kit.ts";
import { EFFECTS } from "../../../effects/index.ts";
import { ruleCause } from "../../../rules/core/cause.ts";
import type { EngineStep } from "../../../rules/core/intents.ts";
import type { ScenarioState } from "../../../rules/core/state.ts";
import { settle } from "../../../rules/engine/machine.ts";
import { syncConstants } from "../../../rules/interpret/constants.ts";
import { pushEffectFrame } from "../../../rules/interpret/effect-frames.ts";
import type { ReduceContext } from "../../../rules/interpret/interpret.ts";

// The Escort's damage and the copies of Snowbank, played through real attacks and real effect frames. The stand-in hero dh1 has 2 Attack and the Escort a Defense of 4: `STRONG` gives dh1 +7 Attack, so an attack deals 5 damage (the Escort's 5 hit points).
// A copy of Snowbank has 3 quest points. Each test starts its title with the line id it covers (`lineSpec` runs it on the records and again without those of the line, and fails a test that holds both ways).
const ID = "the-gap-of-rohan";
const GALMOD = { code: "303084", resources: 5 };
const GUARD = [{ code: "303085", to: "303084", guard: true }] as const;
const STRONG = { code: "dh1", from: "303084", stats: [["attack", 7]] } as const;
const make = (effects: readonly Effect[], layout: Layout, extra?: readonly string[]) => tableFromLayout(ID, { stage: "303100", staging: [GALMOD, "303088", "303088"], attached: GUARD, phase: "PlayerAttacks", modified: [STRONG], ...layout } as Layout, { effects, ...(extra ? { extra } : {}) });
type Made = ReturnType<typeof make>;
const progress = (state: ScenarioState, code: string): number[] => idsOf(state, code).map((id) => state.cards[id]?.progress ?? 0);
const live = (state: ScenarioState, code: string): string[] => idsOf(state, code).filter((id) => state.cards[id]?.zone === "staging");
const escortOf = (state: ScenarioState) => state.cards[idOf(state, "303085")];

/** The first hero (or `by`) declares an attack on the Escort. */
const strike = (made: Made, state: ScenarioState = made.state, by: string = made.hero) => send(opened(made, state), { type: "DeclareAttackers", enemyId: idOf(state, "303085"), attackerIds: [by] }, made.ctx);
const choose = (run: ReturnType<typeof strike>, made: Made, id: string) => send(run, { type: "Choose", optionId: id }, made.ctx);

/** The instructions as one effect frame of the first player, settled: the way a card's own record runs them. */
function inFrame(made: { ctx: ReduceContext }, state: ScenarioState, instructions: readonly Instruction[], sourceId: string | null = null): ScenarioState {
  const steps: EngineStep[] = [];
  const pushed = pushEffectFrame({ ...syncConstants(state, made.ctx), window: null, mode: "stopped" }, { frame: "ResolveEffect", sourceId, actor: state.firstPlayer, peril: false, effectId: "test", instructions: [...instructions], picked: [], cancel: null, blockCancel: null, cause: ruleCause("rr.replacement-effects") }, steps);
  return settle(pushed, made.ctx, steps);
}

describe("303085:A:2, the damage to the Escort is dealt as progress to the copies of Snowbank", () => {
  lineSpec("303085:A:2", "an attack on the Escort with 2 copies staged asks at once, and its player splits the damage one point at a time: 5 damage clear one copy and leave 2 on the other", (effects) => {
    const made = make(effects, {});
    let current = strike(made);
    // The question stands before the attack window opens again: the Choose is offered, not only DeclineAttack.
    expect(current.state.window?.kind).toBe("choose");
    expect(legalIntents(current.state, made.ctx).map((intent) => intent.type)).toEqual(["Choose", "Choose"]);
    const [one, two] = idsOf(current.state, "303088");
    for (const copy of [one, two, one, two, one]) current = choose(current, made, copy!);
    expect(current.state.cards[one!]?.zone).not.toBe("staging");
    expect([progress(current.state, "303088")[1], escortOf(current.state)?.damage, current.state.window?.kind]).toEqual([2, 0, "playerAttack"]);
  });

  lineSpec("303085:A:2", "the action window after the damage (6.8.3) opens once the Snowbank question is answered, as it does with one copy: Blade Mastery is offered", (effects) => {
    const hand = { hand: ["01032"], heroResources: 3 } as Layout;
    // Blade Mastery is playable, so a window opens after the declaration too (6.8.1): Pass it, and the damage follows.
    const single = make(effects, { ...hand, staging: [GALMOD, "303088"] }, ["01032"]);
    const one = send(strike(single), { type: "Pass" }, single.ctx);
    expect(one.state.window?.kind).toBe("frameAction");
    const made = make(effects, hand, ["01032"]);
    let current = send(strike(made), { type: "Pass" }, made.ctx);
    expect(current.state.window?.kind).toBe("choose");
    const [first, second] = idsOf(current.state, "303088");
    for (const copy of [first, second, first, second, first]) current = choose(current, made, copy!);
    expect(current.state.window?.kind).toBe("frameAction");
    expect(legalIntents(current.state, made.ctx).some((intent) => intent.type === "PlayCard")).toBe(true);
    const passed = send(current, { type: "Pass" }, made.ctx);
    expect(passed.state.window?.kind).toBe("playerAttack");
  });

  lineSpec("303085:A:2", "with 1 copy staged the damage goes on it at once: 5 damage over its 3 quest points clear it, the rest is lost and the Escort takes none", (effects) => {
    const made = make(effects, { staging: [GALMOD, "303088"] });
    const done = strike(made).state;
    expect([live(done, "303088").length, escortOf(done)?.damage, done.window?.kind]).toEqual([0, 0, "playerAttack"]);
  });

  lineSpec("303085:A:2", "damage that fills every copy needs no choice: 6 damage over 2 copies of 3 clear both", (effects) => {
    const made = make(effects, { modified: [{ ...STRONG, stats: [["attack", 8]] }] });
    const done = strike(made).state;
    expect([live(done, "303088").length, escortOf(done)?.damage, done.window?.kind]).toEqual([0, 0, "playerAttack"]);
  });

  lineSpec("303085:A:2", "the player who deals the damage chooses: a hero of the second seat attacking is the one asked", (effects) => {
    const made = make(effects, { seats: 2, modified: [{ ...STRONG, code: "dh3" }] });
    const hero = made.seat1Hero!;
    const declined = send(opened(made), { type: "DeclineAttack" }, made.ctx);
    const current = send(declined, { type: "DeclareAttackers", enemyId: idOf(declined.state, "303085"), attackerIds: [hero] }, made.ctx);
    expect(current.state.window?.kind).toBe("choose");
    expect(current.state.window?.kind === "choose" ? current.state.window.seat : -1).toBe(1);
  });

  lineSpec("303085:A:2", "a copy is found by its title: with Frozen Lake active the blank copy takes the damage all the same", (effects) => {
    const made = make(effects, { staging: [GALMOD, "303088"], active: "303090" });
    const done = strike(made).state;
    expect([live(done, "303088").length, escortOf(done)?.damage]).toEqual([0, 0]);
  });

  lineSpec("303085:A:2", "an effect that deals the damage inside its own frame asks too: its player chooses the copy, and the frame goes on once the progress is placed", (effects) => {
    const made = make(effects, { phase: "Encounter" });
    const state = inFrame(made, made.state, [{ verb: "DamageCard", amount: 2, target: "self" }], idOf(made.state, "303085"));
    expect(state.window?.kind).toBe("choose");
    const [one, two] = idsOf(state, "303088");
    const picked = settle(syncConstants(state, made.ctx), made.ctx, []);
    expect(picked.window?.kind === "choose" ? picked.window.options : []).toEqual([one, two]);
  });

  // The engine does the same with no record at all (damage dealt to the Escort), so this is the false case of the line, not a test of its records.
  it("303085:A:2 with no copy staged the damage is dealt to the Escort itself, once stage 4B holds 6 progress", () => {
    const made = make(EFFECTS, { staging: [GALMOD], progress: 6 });
    const done = strike(made).state;
    expect(zoneOf(done, "303085")).toBe("victory");
  });
});

describe("303100:B:2 and 303100:B:3, the Escort cannot take damage before 6 progress and its destruction wins", () => {
  lineSpec("303100:B:2", "before 6 progress on the stage an attack with no copy staged wounds the Escort not at all, and with 6 it does", (effects) => {
    const bare = { staging: [GALMOD] };
    const early = strike(make(effects, { ...bare, progress: 5 }), undefined).state;
    expect([escortOf(early)?.damage, early.stageCleared]).toEqual([0, false]);
    const late = strike(make(effects, { ...bare, progress: 6 })).state;
    expect(late.stageCleared).toBe(true);
  });

  lineSpec("303100:B:3", "the Escort destroyed by an attack frees Gálmód and the players win at once, with no window left to pass", (effects) => {
    const made = make(effects, { staging: [GALMOD], progress: 6 });
    const done = strike(made).state;
    expect([done.stageCleared, done.lost, zoneOf(done, "303084")]).toEqual([true, false, "staging"]);
    expect(done.window?.kind).not.toBe("playerAttack");
  });

  lineSpec("303100:B:3", "the stage cannot be defeated while Gálmód is guarded: a quest that brings it past 6 progress leaves it in play and the game goes on", (effects) => {
    const done = playedLayout(ID, { stage: "303100", staging: [GALMOD], attached: GUARD, progress: 5 }, quest("success"), effects, true).run.state;
    expect([done.stageCleared, done.lost, done.cards[idOf(done, "303100")]?.progress]).toEqual([false, false, 6]);
  });
});

describe("303088:A:1, progress on a quest card or the active location goes on a copy of Snowbank", () => {
  const placing: readonly Instruction[] = [{ verb: "PlaceProgressOn", amount: 2, target: "self" }];
  const stage = (state: ScenarioState) => idOf(state, "303098");
  const base = (effects: readonly Effect[], layout: Layout = {}) => make(effects, { stage: "303098", phase: "Encounter", attached: [], modified: [], ...layout });

  lineSpec("303088:A:1", "with 2 copies staged the first player chooses the copy, inside another effect's frame too: the progress goes whole on that copy and the quest gets none", (effects) => {
    const made = base(effects, { seats: 2, firstPlayer: 1 });
    const state = inFrame(made, made.state, placing, stage(made.state));
    expect(state.window?.kind === "choose" ? [state.window.seat, state.window.options.length] : []).toEqual([1, 2]);
    const [, two] = idsOf(state, "303088");
    const done = settle(syncConstants(send({ state, steps: [] }, { type: "Choose", optionId: two! }, made.ctx).state, made.ctx), made.ctx, []);
    expect([progress(done, "303088"), progress(done, "303098")]).toEqual([[0, 2], [0]]);
  });

  lineSpec("303088:A:1", "an active copy of Snowbank takes the progress too: with no copy staged it holds the progress that would go on the quest", (effects) => {
    const made = base(effects, { staging: [GALMOD], active: "303088" });
    const done = runInstruction(made, made.state, placing[0]!, { sourceId: stage(made.state) });
    expect([progress(done, "303088"), progress(done, "303098")]).toEqual([[2], [0]]);
  });

  lineSpec("303088:A:1", "the progress of questing that would go on the active location goes on a copy of Snowbank too, and the location gets none", (effects) => {
    const done = playedLayout(ID, { stage: "303098", active: "place", staging: [GALMOD, "303088", "303088"], attached: [], modified: [], phase: "Quest" }, quest("success"), effects, true).run.state;
    expect([progress(done, "place"), progress(done, "303098"), progress(done, "303088").reduce((sum, one) => sum + one, 0)]).toEqual([[0], [0], 2]);
  });

  // A placement on a copy of Snowbank itself (its own Quest Action) is no placement on a quest card or the active location: the engine places it with no record at all, so this is the false case of the line.
  it("303088:A:1 a placement on a copy of Snowbank itself is not replaced", () => {
    const made = base(EFFECTS, { staging: [GALMOD, "303088", "303088"] });
    const done = runInstruction(made, made.state, placing[0]!, { sourceId: idsOf(made.state, "303088")[1]! });
    expect(progress(done, "303088")).toEqual([0, 2]);
  });
});

describe("303088:A:2, the Quest Action places the hero's printed Attack on Snowbank", () => {
  const quest = (effects: readonly Effect[], layout: Layout = {}) => make(effects, { stage: "303098", phase: "Quest", staging: [GALMOD, "303088"], attached: [], modified: [STRONG], ...layout });
  const action = (made: Made) => legalIntents(opened(made).state, made.ctx).find((intent) => intent.type === "Trigger" && intent.cardId === idOf(made.state, "303088"));

  lineSpec("303088:A:2", "a ready hero exhausts to place progress on Snowbank equal to its printed Attack (2), not the Attack it holds now (9), and the placement is not replaced", (effects) => {
    const made = quest(effects);
    const offered = action(made) as { cardId: string; effectId: string } | undefined;
    expect(offered).toBeDefined();
    let current = send(opened(made), { type: "Trigger", cardId: offered!.cardId, effectId: offered!.effectId }, made.ctx);
    if (current.state.window?.kind === "choose") current = choose(current as never, made, made.hero);
    expect([progress(current.state, "303088"), current.state.cards[made.hero]?.exhausted]).toEqual([[2], true]);
  });

  lineSpec("303088:A:2", "it is not offered while the text is blank (Frozen Lake active)", (effects) => {
    expect(action(quest(effects))).toBeDefined();
    expect(action(quest(effects, { active: "303090" }))).toBeUndefined();
  });

  lineSpec("303088:A:2", "it is not offered when no hero is ready: the cost cannot be paid", (effects) => {
    expect(action(quest(effects))).toBeDefined();
    expect(action(quest(effects, { exhaustedCards: ["dh1", "dh2"] }))).toBeUndefined();
  });
});
