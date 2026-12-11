// Rules: rr.objective-cards, rr.reveal, rr.when, rr.then, rr.quest-advancement, rr.sentinel, rr.immune, rr.first-player, rr.cannot (data/rules/entries.json); ledger lines 305165:B:1 to 305165:B:5, 305166:B:1 to 305166:B:3, 305167:B:1, 305180:B:2
import { describe, expect, it } from "vitest";

import type { Effect } from "../../../catalog/boundary.ts";
import { EFFECTS } from "../../../effects/index.ts";
import { lineSpec } from "../../../../test/harness/line-spec.ts";
import { IntentRefused } from "../../../../test/harness/scene.ts";
import { drive, finish, idOf, legalIntents, legalTargets, opened, opening, run, send, tableFromLayout, where, type Layout, type ScenePhase } from "../../../../test/harness/scene-kit.ts";
import { heroPaysFor } from "../../../rules/player/cost-rules.ts";
import { modifiedStat } from "../../../rules/core/modified-stat.ts";
import type { EngineStep } from "../../../rules/core/intents.ts";
import { flagged, type ScenarioState } from "../../../rules/core/state.ts";
import { settle } from "../../../rules/engine/machine.ts";
import { syncConstants } from "../../../rules/interpret/constants.ts";
import { defeatSideQuest } from "../../../rules/families/sidequests/quest.ts";
import { stagedSideQuests } from "../../../rules/families/wilderland/night-quest.ts";

// The three Mustering side quests defeated and flipped by stage 2B (Forced: flip it over and reveal it), then played as the objective they became. The round is held in the Planning phase, so Actions are offered; `defeated` is the engine's own defeat of a side quest.
const table = (layout: Layout, effects: Parameters<typeof tableFromLayout>[2]) => {
  const made = tableFromLayout("mustering-of-the-rohirrim", { stage: "305180", phase: "Planning", ...layout } as Layout, { round: 1, ...effects });
  return { ...made, phase: (layout.phase ?? "Planning") as ScenePhase, state: syncConstants(made.state, made.ctx) };
};
type Made = ReturnType<typeof table>;
/** The side quest defeated with the round held where it is, the choices its Forced effect opens answered, and the phase's window open again for the players. */
const defeated = (made: Made, code: string, pick?: (state: ScenarioState) => string): ScenarioState => {
  const steps: EngineStep[] = [];
  const done = defeatSideQuest({ ...made.state, window: null, mode: "stopped" }, idOf(made.state, code), made.ctx, steps);
  return { ...syncConstants(finish({ state: settle(done, made.ctx, steps), steps }, made.ctx, pick).state, made.ctx), ...opening(made.phase) };
};
const effects = { effects: EFFECTS };
const action = (state: ScenarioState, made: Made, effectId: string) => legalIntents(state, made.ctx).find((intent) => intent.type === "Trigger" && intent.effectId === effectId);
/** The Action a record gives, used now: an Action the engine does not offer is a refused intent. */
const trigger = (state: ScenarioState, made: Made, effectId: string) => {
  const intent = action(state, made, effectId);
  if (!intent) throw new IntentRefused({ type: "Pass" }, `${effectId} is not offered`);
  return send(opened(made, state), intent as never, made.ctx);
};

describe("a Mustering side quest defeated by its own progress", () => {
  lineSpec("305180:B:2", "a side quest that holds its quest points in progress is defeated by the settle sweep, and the defeat flips it into its objective", (effects) => {
    const made = table({ staging: [{ code: "305167", progress: 1 }], victory: ["305164"], setAside: ["305166"] }, { effects });
    const card = idOf(made.state, "305167");
    const swept = settle({ ...made.state, window: null, mode: "stopped" }, made.ctx, []);
    const done = finish({ state: swept, steps: [] }, made.ctx).state;
    expect(done.cards[card]?.face).toBe("B");
    expect(done.cards[card]?.zone).not.toBe("victory");
  });
});

describe("Host of Rohan, Assassin at Edoras flipped", () => {
  lineSpec("305165:B:2", "Host of Rohan is immune to player card effects once it shows side B, and Assassin at Edoras is not on side A", (effects) => {
    const made = table({ staging: [{ code: "305165", progress: 5 }], setAside: ["305166"] }, { effects });
    expect(flagged(made.state, idOf(made.state, "305165"), "immuneToPlayerCards")).toBe(false);
    const next = defeated(made, "305165");
    expect(flagged(next, idOf(next, "305165"), "immuneToPlayerCards")).toBe(true);
  });

  lineSpec("305165:B:3", "the first player gains control of Host of Rohan as it flips", (effects) => {
    const made = table({ seats: 2, firstPlayer: 1, staging: [{ code: "305165", progress: 5 }], setAside: ["305166"] }, { effects });
    const next = defeated(made, "305165");
    expect(next.cards[idOf(next, "305165")]).toMatchObject({ zone: "play", controller: 1 });
    expect(next.seats[1]?.play).toContain(idOf(next, "305165"));
  });

  lineSpec("305165:B:5", "if Host of Rohan leaves play it is removed from the game, and a side A card is not removed when it leaves play", (effects) => {
    const made = table({ staging: [{ code: "305165", progress: 5 }], setAside: ["305166"] }, { effects });
    expect(flagged(made.state, idOf(made.state, "305165"), "removedWhenLeavesPlay")).toBe(false);
    const next = defeated(made, "305165");
    const host = idOf(next, "305165");
    expect(flagged(next, host, "removedWhenLeavesPlay")).toBe(true);
    const hurt = run(made, next, { verb: "DamageCard", amount: 5, target: "self" }, { sourceId: host });
    expect(where(hurt, "305165")).toBe("removed");
  });

  it("305165:B:1 Sentinel: Host of Rohan can defend against an enemy engaged with another player", () => {
    const made = table({ phase: "Combat", seats: 2, staging: [{ code: "305165", progress: 5 }], engaged: [{ code: "f3", seat: 1 }], setAside: ["305166"] }, effects);
    const next = defeated(made, "305165");
    const asked = drive(made, opened(made, next), (state) => state.window?.kind === "defense");
    expect(asked.state.window?.kind).toBe("defense");
    expect(legalTargets(asked.state, { type: "DeclareDefender" }, made.ctx)).toContain(idOf(asked.state, "305165"));
  });

  lineSpec("305165:B:4", "Action: the first player chooses which heroes pay the 2 resources, one resource at a time, from the pools of every player's heroes", (effects) => {
    const made = table({ seats: 2, firstPlayer: 1, heroResources: 1, staging: [{ code: "305165", progress: 5 }], setAside: ["305166"] }, { effects });
    const flipped = defeated(made, "305165");
    const host = idOf(flipped, "305165");
    const exhausted = run(made, flipped, { verb: "Exhaust", target: "self" } as never, { sourceId: host });
    const pools = (state: ScenarioState): number[] => ["dh1", "dh2", "dh3"].map((code) => state.cards[idOf(state, code)]?.resources ?? 0);
    expect(pools(exhausted)).toEqual([1, 1, 1]);
    const first = action(exhausted, made, "305165:action:1");
    expect(first).toBeDefined();
    const asked = send(opened(made, exhausted), first as never, made.ctx).state;
    // The first player (seat 1) is asked, though seat 0 triggered the Action; they name a hero of their own and one of the other seat.
    expect(asked.window).toMatchObject({ kind: "choose", seat: 1 });
    const picks = [idOf(exhausted, "dh3"), idOf(exhausted, "dh1")];
    let at = 0;
    const done = finish({ state: asked, steps: [] }, made.ctx, () => picks[at++] ?? "").state;
    expect(pools(done)).toEqual([0, 1, 0]);
    expect(done.cards[host]?.exhausted).toBe(false);
  });

  describe("305165:B:4 Limit once per phase: a second use is refused until the end of the phase", () => {
    lineSpec("305165:B:4", "Action: the players as a group spend 2 resources to ready Host of Rohan, once each phase: a second use in the same phase is not offered, and it is again after the end of the phase", (effects) => {
      const made = table({ seats: 2, heroResources: 2, staging: [{ code: "305165", progress: 5 }], setAside: ["305166"] }, { effects });
      const flipped = defeated(made, "305165");
      const host = idOf(flipped, "305165");
      const spent = (state: ScenarioState): number => Object.values(state.cards).filter((card) => card.zone === "heroes").reduce((sum, card) => sum + card.resources, 0);
      const exhaust = (state: ScenarioState): ScenarioState => run(made, state, { verb: "Exhaust", target: "self" } as never, { sourceId: host });
      let current = opened(made, exhaust(flipped));
      expect(current.state.cards[host]?.exhausted).toBe(true);
      const first = action(current.state, made, "305165:action:1");
      expect(first).toBeDefined();
      current = finish(send(current, first as never, made.ctx), made.ctx);
      expect(current.state.cards[host]?.exhausted).toBe(false);
      expect(spent(current.state)).toBe(6 - 2);
      // A second use in this phase: the Host is exhausted again, and the Action is not offered.
      current = { ...current, state: exhaust(current.state) };
      expect(current.state.cards[host]?.exhausted).toBe(true);
      expect(action(current.state, made, "305165:action:1")).toBeUndefined();
      // Once the Planning phase has ended the limit is spent no more.
      // The Quest phase opens with the choice of the current quest (the side quest, not the main stage); its commit window offers the Action again.
      const sideQuest = (state: ScenarioState): string => (state.window?.kind === "choose" ? (state.window.options.find((option) => option !== "main") ?? "main") : "");
      const next = drive(made, opened(made, current.state), (state) => state.phase !== "Planning" && state.window?.kind === "pass", sideQuest);
      expect(next.state.phase).not.toBe("Planning");
      expect(next.state.cards[host]?.exhausted).toBe(true);
      expect(action(next.state, made, "305165:action:1")).toBeDefined();
    });
  });
});

describe("Folcwine, Road to Ruin flipped", () => {
  const seatOne = (state: ScenarioState): string => (state.window?.kind === "choose" ? (state.window.options.find((option) => option.endsWith("1")) ?? state.window.options[0] ?? "") : "");
  const seatZero = (state: ScenarioState): string => (state.window?.kind === "choose" ? (state.window.options.find((option) => option.endsWith("0")) ?? state.window.options[0] ?? "") : "");
  const flippedFolcwine = (effects: readonly Effect[], pick: (state: ScenarioState) => string = seatOne) => {
    const made = table({ seats: 2, staging: [{ code: "305166", progress: 5 }], victory: ["305160"], setAside: ["305167"] }, { effects });
    return { made, state: defeated(made, "305166", pick) };
  };

  lineSpec("305166:B:1", "When Revealed: the first player chooses a player, who takes control of Folcwine and attaches it to a hero they control", (effects) => {
    const { state } = flippedFolcwine(effects);
    const card = state.cards[idOf(state, "305166")];
    expect(card).toMatchObject({ zone: "attached", controller: 1 });
    expect(state.cards[card?.host ?? ""]?.controller).toBe(1);
  });

  // A false case: the line's records are not under test here, so the check runs once on every record.
  it("305166:B:1 Road to Ruin on its side A, revealed by stage 2, does not run the When Revealed of Folcwine: nobody takes it and it is attached to no hero", () => {
    const made = table({ seats: 2, stage: "305180", side: "A", setAside: ["305166", "305160"] }, effects);
    const done = finish({ state: settle({ ...made.state, window: null, mode: "stopped" }, made.ctx, []), steps: [] }, made.ctx);
    const revealed = run(made, done.state, { verb: "RevealMustering" }, { sourceId: idOf(made.state, "305180") });
    const choosing = finish({ state: revealed, steps: [] }, made.ctx, (state) => (state.window?.kind === "choose" ? (state.window.options.find((option) => option === idOf(state, "305166")) ?? state.window.options[0] ?? "") : "")).state;
    expect(choosing.cards[idOf(choosing, "305166")]).toMatchObject({ zone: "staging", face: "up" });
    expect(choosing.cards[idOf(choosing, "305166")]?.host ?? null).toBeNull();
  });

  lineSpec("305166:B:2", "Action: exhaust Folcwine to ready the attached hero, or give it +1 Willpower, +1 Attack and +1 Defense until the end of the phase, and the boost is gone after the phase", (effects) => {
    const { made, state } = flippedFolcwine(effects, seatZero);
    const folcwine = idOf(state, "305166");
    const hero = state.cards[folcwine]?.host ?? "";
    const exhaustHero = run(made, state, { verb: "Exhaust", target: "self" } as never, { sourceId: hero });
    const taken = (from: ScenarioState, option: string) => finish(trigger(from, made, "305166:action:1"), made.ctx, () => option);
    expect(exhaustHero.cards[hero]?.exhausted).toBe(true);
    const readied = taken(exhaustHero, "ready");
    expect(readied.state.cards[hero]?.exhausted).toBe(false);
    expect(readied.state.cards[folcwine]?.exhausted).toBe(true);
    const boosted = taken(state, "boost");
    const stats = (s: ScenarioState) => (["willpower", "attack", "defense"] as const).map((stat) => modifiedStat(s, s.cards[hero]!, stat, made.ctx.cards));
    const before = (["willpower", "attack", "defense"] as const).map((stat) => modifiedStat(state, state.cards[hero]!, stat, made.ctx.cards));
    expect(stats(boosted.state)).toEqual(before.map((value) => value + 1));
    // Just after the end of the phase the heroes have their own values again.
    const sideQuest = (s: ScenarioState): string => (s.window?.kind === "choose" ? (s.window.options.find((option) => option !== "main") ?? "main") : "");
    const later = drive(made, boosted, (s) => s.phase !== "Planning", sideQuest);
    expect(later.state.phase).not.toBe("Planning");
    expect(stats(later.state)).toEqual(before);
  });

  lineSpec("305166:B:3", "if Folcwine leaves play it is removed from the game, and the card is not removed when it leaves play on side A", (effects) => {
    const { made, state } = flippedFolcwine(effects);
    const folcwine = idOf(state, "305166");
    expect(flagged(made.state, idOf(made.state, "305166"), "removedWhenLeavesPlay")).toBe(false);
    expect(flagged(state, folcwine, "removedWhenLeavesPlay")).toBe(true);
    const gone = run(made, state, { verb: "Discard", target: { kind: "self" } }, { sourceId: folcwine });
    expect(where(gone, "305166")).toBe("removed");
  });
});

describe("Devoted Determination, Winter in Westemnet flipped", () => {
  lineSpec("305167:B:1", "the first ally each player plays each round needs no resource match, a second one of that player still needs it, and the first of the next round needs none again", (effects) => {
    const made = table({ seats: 2, heroResources: 2, staging: [{ code: "305167", progress: 5 }], victory: ["305164"], hand: ["01016", "01016", { code: "01016", seat: 1 }] }, { effects, extra: ["01016"] });
    const flipped = defeated(made, "305167");
    const scouts = (state: ScenarioState, seat: number) => Object.values(state.cards).filter((card) => card.zone === "hand" && card.code === "01016" && state.seats[seat]?.hand.includes(card.id)).map((card) => card.id);
    const [mine, again] = scouts(flipped, 0);
    const [theirs] = scouts(flipped, 1);
    const hero = (state: ScenarioState, seat: number) => state.seats[seat]?.heroes[0] ?? "";
    // The Snowbourn Scouts need a Leadership resource that no stand-in hero (Tactics) holds.
    expect(heroPaysFor(flipped, hero(flipped, 0), mine ?? "", made.ctx)).toBe(true);
    const played = send(opened(made, flipped), { type: "PlayCard", cardId: mine ?? "", payments: [{ heroId: hero(flipped, 0), amount: 1 }] }, made.ctx).state;
    expect(played.cards[mine ?? ""]?.zone).toBe("play");
    expect(heroPaysFor(played, hero(played, 0), again ?? "", made.ctx)).toBe(false);
    // Each player counts their own plays.
    expect(heroPaysFor(played, hero(played, 1), theirs ?? "", made.ctx)).toBe(true);
    // The next round: the first ally played in it needs no match again.
    expect(heroPaysFor({ ...played, round: played.round + 1 }, hero(played, 0), again ?? "", made.ctx)).toBe(true);
  });

  it("305180:B:2 a flipped Devoted Determination lies in the staging area as an objective, so it is no side quest the first player may choose as the current quest", () => {
    const made = table({ staging: [{ code: "305167", progress: 5 }, "305166"], victory: ["305164"] }, effects);
    expect(stagedSideQuests(made.state, made.ctx)).toEqual([idOf(made.state, "305167"), idOf(made.state, "305166")]);
    const next = defeated(made, "305167");
    expect(where(next, "305167")).toBe("staging");
    expect(stagedSideQuests(next, made.ctx)).toEqual([idOf(next, "305166")]);
  });
});
