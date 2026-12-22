import { describe, expect, it } from "vitest";

import type { Instruction } from "../../../../catalog/boundary.ts";
import { codesIn, idOf, statOf, zoneOf } from "../../../../../test/harness/scene-kit.ts";
import { tableFromLayout, type Layout } from "../../../../../test/harness/layout.ts";
import type { EngineStep } from "../../../core/intents.ts";
import type { ScenarioState } from "../../../core/state.ts";
import { updateCard } from "../../../core/state.ts";
import { moveCard } from "../../../core/zones.ts";
import { damageGoesTo } from "../../defense/damage.ts";
import { settle } from "../../../engine/machine.ts";
import { pushEffectFrame } from "../../../interpret/effect-frames.ts";
import { syncConstants } from "../../../interpret/constants.ts";
import type { ReduceContext } from "../../../interpret/interpret.ts";
import { questPointsOf } from "../../../quest/quest.ts";
import { applyChoice } from "../../../windows/choices.ts";
import { startReveal } from "../../../windows/frames.ts";
import { fireForced } from "../../../windows/triggers.ts";
import { sundownDefense } from "./damage.ts";
import { timeOfSundown } from "./time.ts";

// Rules: alep.wolf-deck, alep.errata.307101, rr.restricted, rr.defending-player (data/rules/entries.json); the cards of Sundown on the Shire from data/.

const table = (layout: Layout) => tableFromLayout("sundown-on-the-shire", layout);
type Table = ReturnType<typeof table>;

const run = (state: ScenarioState, ctx: ReduceContext, instructions: Instruction[], seat = 0): ScenarioState => {
  const steps: EngineStep[] = [];
  return settle(pushEffectFrame({ ...state, window: null }, { frame: "forced", sourceId: null, actor: seat, peril: false, effectId: "test", instructions, cancel: null, blockCancel: null }, steps), ctx, steps);
};
const choose = (state: ScenarioState, ctx: ReduceContext, code: string): ScenarioState => {
  if (state.window?.kind !== "choose") throw new Error("no choice is open");
  const option = state.window.options.find((id) => id === code || state.cards[id]?.code === code);
  if (!option) throw new Error(`no option ${code} among ${state.window.options.map((id) => state.cards[id]?.code ?? id).join()}`);
  return settle(applyChoice(state, option), ctx, []);
};
const endOfRound = (state: ScenarioState, ctx: ReduceContext): ScenarioState => {
  const steps: EngineStep[] = [];
  return settle(fireForced(syncConstants({ ...state, window: null }, ctx), { trigger: "endOfRound", seat: null }, ctx, steps), ctx, steps);
};
// Chickens in play are claimed objectives in the play area (chickens.ts give).
const owned = (state: ScenarioState, code: string, seat = 0): ScenarioState => {
  const id = idOf(state, code);
  return updateCard(moveCard(state, id, { zone: "play", seat }), id, { claimed: true, controller: seat });
};
const WOLVES = ["307035", "307036"];
const withDeck = (layout: Layout): Table => table({ ...layout, piles: { wolfDeck: WOLVES, ...layout.piles } });

describe("the Wolf deck (alep.wolf-deck)", () => {
  it("is made of the set aside non-unique Wolves, not Packleader", () => {
    const made = table({ setAside: ["307035", "307073", "307063", "307064"] });
    const state = run(made.state, made.ctx, [{ verb: "SundownBuildWolfDeck" }]);
    expect(codesIn(state, "wolfDeck").sort()).toEqual(["307035", "307073"]);
    expect(zoneOf(state, "307063")).toBe("setAside");
  });

  it("reveals its top card to the staging area, or engaged, without the encounter deck", () => {
    const made = withDeck({ deck: ["307034"] });
    const staged = run(made.state, made.ctx, [{ verb: "SundownRevealWolf" }]);
    expect(zoneOf(staged, "307035")).toBe("staging");
    expect(staged.encounterDeck).toHaveLength(1);
    const engaged = run(made.state, made.ctx, [{ verb: "SundownRevealWolf", engage: true }]);
    expect(zoneOf(engaged, "307035")).toBe("engaged");
  });

  it("takes the place of the encounter deck while the table holds the flag", () => {
    const made = withDeck({ deck: ["307034"] });
    const flagged: ScenarioState = { ...made.state, modifiers: [...made.state.modifiers, { instanceId: "table", sourceId: "table", stat: "sundownWolfReveals", amount: 1, until: "endOfPhase" }] };
    const steps: EngineStep[] = [];
    const revealed = settle(startReveal({ ...flagged, window: null }, 0, made.ctx, steps), made.ctx, steps);
    expect(zoneOf(revealed, "307035")).toBe("staging");
    expect(zoneOf(revealed, "307034")).toBe("encounterDeck");
  });

  it("replaces reveals until the end of the phase only (307075:A:1)", () => {
    const made = withDeck({ staging: ["307075"], deck: ["307034"] });
    const steps: EngineStep[] = [];
    const state = settle(startReveal({ ...made.state, window: null }, 0, made.ctx, steps, idOf(made.state, "307075")), made.ctx, steps);
    expect(state.modifiers.filter((one) => one.stat === "sundownWolfReveals").map((one) => one.until)).toEqual(["endOfPhase"]);
    expect(zoneOf(state, "307034")).toBe("encounterDeck");
  });

  it("makes the players discard a character when the deck and its discard pile are empty", () => {
    const made = table({ allies: [] } as Layout);
    const state = run(made.state, made.ctx, [{ verb: "SundownRevealWolf" }]);
    const after = choose(state, made.ctx, "dh2");
    expect(zoneOf(after, "dh2")).toBe("discard");
  });

  it("engages a Savage Pup discarded from its top, and discards any other", () => {
    const made = table({ piles: { wolfDeck: ["307035"] } });
    expect(zoneOf(run(made.state, made.ctx, [{ verb: "SundownDiscardWolfTop", engage: "Savage Pup" }]), "307035")).toBe("engaged");
    const other = table({ piles: { wolfDeck: ["307036", "307039"] } });
    expect(zoneOf(run(other.state, other.ctx, [{ verb: "SundownDiscardWolfTop", engage: "Savage Pup" }]), "307036")).toBe("wolfDiscard");
  });
});

describe("the Chickens (307099:A:1)", () => {
  it("gives each player a random one, Duchess on a hero", () => {
    const made = table({ setAside: ["307071"] });
    const state = run(made.state, made.ctx, [{ verb: "SundownTakeChicken" }]);
    const hero = choose(state, made.ctx, "dh1");
    const duchess = hero.cards[idOf(hero, "307071")];
    expect(duchess).toMatchObject({ zone: "attached", host: idOf(hero, "dh1"), controller: 0, claimed: true });
    const pig = table({ setAside: ["307067"] });
    expect(run(pig.state, pig.ctx, [{ verb: "SundownTakeChicken" }]).cards[idOf(pig.state, "307067")]).toMatchObject({ zone: "play", controller: 0, claimed: true });
  });

  it("lets It Ate What? discard Duchess as an attachment (rr.attachment-cards)", () => {
    const made = table({ stage: "307099", staging: ["307065", "307076"], setAside: ["307071"], deck: ["307034"] });
    const hero = choose(run(made.state, made.ctx, [{ verb: "SundownTakeChicken" }]), made.ctx, "dh1");
    const steps: EngineStep[] = [];
    const revealed = settle(startReveal({ ...syncConstants(hero, made.ctx), window: null }, 0, made.ctx, steps, idOf(hero, "307076")), made.ctx, steps);
    const after = choose(revealed, made.ctx, "costliest");
    expect(zoneOf(after, "307071")).not.toBe("attached");
    expect(after.lost).toBeTruthy();
  });

  it("loses when Duchess's hero leaves play on stage 1", () => {
    const made = table({ stage: "307099", staging: ["307065"], setAside: ["307071"] });
    const held = choose(run(made.state, made.ctx, [{ verb: "SundownTakeChicken" }]), made.ctx, "dh1");
    const after = run(syncConstants(held, made.ctx), made.ctx, [{ verb: "Pick", pick: { type: "hero", control: "you" } }, { verb: "Discard", target: { kind: "picked" } }]);
    const done = after.window?.kind === "choose" ? choose(after, made.ctx, "dh1") : after;
    expect(done.lost).toBeTruthy();
  });

  it("trades one for a set aside one without any leaving play", () => {
    const made = table({ stage: "307099", staging: ["307065"], setAside: ["307067", "307068"] });
    const held = syncConstants(owned(made.state, "307067"), made.ctx);
    const after = choose(run(held, made.ctx, [{ verb: "SundownTradeChicken" }]), made.ctx, "307068");
    expect(after.cards[idOf(after, "307068")]).toMatchObject({ zone: "play", controller: 0 });
    expect(zoneOf(after, "307067")).toBe("setAside");
    expect(after.lost).toBeFalsy();
  });

  it("loses the game when a Chicken leaves play on stage 1", () => {
    const made = table({ stage: "307099", staging: ["307065"], setAside: ["307067"] });
    const held = syncConstants(owned(made.state, "307067"), made.ctx);
    const after = run(held, made.ctx, [{ verb: "Pick", pick: { type: "objective", control: "you", trait: "Chicken" } }, { verb: "Discard", target: { kind: "picked" } }]);
    expect(after.lost).toBeTruthy();
  });
});

describe("a Chicken that leaves play on stage 3 or 4", () => {
  // Every Chicken is a plain objective, no player card: it is removed from the game all the same.
  it.each([["307101", 3], ["307102", 0]] as const)("removes Duchess from the game on %s", (stage, raised) => {
    const made = table({ stage, setAside: ["307071"] });
    const held = syncConstants(choose(run(made.state, made.ctx, [{ verb: "SundownTakeChicken" }]), made.ctx, "dh1"), made.ctx);
    const after = run(held, made.ctx, [{ verb: "Pick", pick: { type: "objective", control: "you", trait: "Chicken" } }, { verb: "Discard", target: { kind: "picked" } }]);
    expect(zoneOf(after, "307071")).toBe("removed");
    expect((after.seats[0]?.threat ?? 0) - (held.seats[0]?.threat ?? 0)).toBe(raised);
    expect(after.lost).toBeFalsy();
  });
});

describe("the Time objective (307065, 307066)", () => {
  it("flips Morning to Midday, then makes Sunset after 3 tokens, and Sunset waits for the next round", () => {
    const made = table({ staging: ["307065"], setAside: ["307066"] });
    let state = endOfRound(made.state, made.ctx);
    expect(timeOfSundown(state)).toBe("midday");
    state = endOfRound(endOfRound(endOfRound(state, made.ctx), made.ctx), made.ctx);
    expect(timeOfSundown(state)).toBe("sunset");
    expect(zoneOf(state, "307065")).toBe("removed");
    expect(state.cards[idOf(state, "307066")]?.resources).toBe(0);
  });

  it("triggers the side's Forced effect for 'Short' Conversation", () => {
    const made = table({ staging: ["307065"] });
    const state = run(syncConstants(made.state, made.ctx), made.ctx, [{ verb: "SundownTriggerTime" }]);
    expect(timeOfSundown(state)).toBe("midday");
  });

  it("resolves the Fowl effects of the Chickens in play", () => {
    const made = table({ staging: ["307065"], setAside: ["307070"] });
    const state = endOfRound(owned(made.state, "307070"), made.ctx);
    expect(state.seats[0]?.threat).toBe((made.state.seats[0]?.threat ?? 0) - 1);
  });
});

describe("Packleader and the stages (307063, 307101, 307102)", () => {
  const packed = (arrived: boolean) => {
    const made = table({ stage: "307101", staging: ["307063"] });
    const state = syncConstants(made.state, made.ctx);
    const marked: ScenarioState = arrived ? { ...state, modifiers: [...state.modifiers, { instanceId: idOf(state, "307063"), sourceId: idOf(state, "307063"), stat: "sundownPackArrived", amount: 1, until: "endOfRound" }] } : state;
    const steps: EngineStep[] = [];
    return { made, after: settle(fireForced({ ...marked, window: null, phase: "Quest" }, { trigger: "endOfPhase", seat: null }, made.ctx, steps), made.ctx, steps) };
  };

  it("hunts at the end of a quest phase with little progress, but not in the phase he arrived", () => {
    expect(packed(false).after.pendingAttack?.enemyId).toBeDefined();
    expect(packed(true).after.pendingAttack).toBeFalsy();
  });

  it("gives every other Wolf enemy +1 attack, staged or engaged (307063:A:2)", () => {
    const made = table({ staging: ["307063", "307035"], engaged: ["307036"] });
    const state = syncConstants(made.state, made.ctx);
    expect(statOf(state, made.ctx.cards, "307035", "attack")).toBe(3);
    expect(statOf(state, made.ctx.cards, "307036", "attack")).toBe(4);
    expect(statOf(state, made.ctx.cards, "307063", "attack")).toBe(6);
  });

  it("raises 3 threat and removes a Chicken lost on stage 3", () => {
    const made = table({ stage: "307101", staging: ["307063"], setAside: ["307067"] });
    const held = syncConstants(owned(made.state, "307067"), made.ctx);
    const after = run(held, made.ctx, [{ verb: "Pick", pick: { type: "objective", control: "you", trait: "Chicken" } }, { verb: "Discard", target: { kind: "picked" } }]);
    expect(after.lost).toBeFalsy();
    expect(zoneOf(after, "307067")).toBe("removed");
    expect(after.seats[0]?.threat).toBe((held.seats[0]?.threat ?? 0) + 3);
  });

  it("gives Flight to Woodhall 15 quest points for each player", () => {
    const made = table({ stage: "307102", seats: 2 });
    const state = syncConstants(made.state, made.ctx);
    expect(questPointsOf(state, state.cards[state.questStage ?? ""]!, made.ctx.cards)).toBe(30);
  });
});

describe("Hungry Wolf and Bloodfeather (307072, 307073)", () => {
  it("sends Hungry Wolf's attack damage to the defending player's Chicken", () => {
    const made = table({ engaged: ["307073"], setAside: ["307067"] });
    const held = syncConstants(owned(made.state, "307067"), made.ctx);
    const attacked: ScenarioState = { ...held, pendingAttack: { enemyId: idOf(held, "307073"), seat: 0 } };
    expect(damageGoesTo(attacked, idOf(attacked, "dh1"), "combat")).toBe(idOf(attacked, "307067"));
    expect(damageGoesTo(attacked, idOf(attacked, "dh1"), "framework")).toBe(idOf(attacked, "dh1"));
  });

  it("lets only a Chicken defend against Bloodfeather", () => {
    const made = table({ staging: ["307072"] });
    const state = syncConstants(made.state, made.ctx);
    const attacked: ScenarioState = { ...state, pendingAttack: { enemyId: idOf(state, "307072"), seat: 0 } };
    expect(sundownDefense(attacked, made.cards.get("dh1")!)).toMatch(/Chicken/);
    expect(sundownDefense(attacked, made.cards.get("307067") ?? { ...made.cards.get("dh1")!, traits: ["Chicken"] })).toBeNull();
  });
});
