// Rules: rr.cannot, rr.immune, rr.engagement-check, rr.forced, rr.travel, alep.caves-movement, alep.caves-adjacent-connected (data/rules/entries.json); ledger lines 304112:A:1, 304118:A:2, 304124:A:1, 304131:A:1, 304134:A:1, 304136:A:1, 304141:A:1, 304132:A:1, 304140:A:1, 304115:A:1
import { describe, expect } from "vitest";

import { lineSpec } from "../../../../test/harness/line-spec.ts";
import { choose, runRecord } from "../../../../test/harness/caves/caves-kit.ts";
import { atTravel, triggersOf } from "../../../../test/harness/caves/travel-kit.ts";
import { drive, fight, finish, revealFromTop, idOf, legalIntents, legalTargets, opened, run, send, tableFromLayout, where, type Layout, type LayoutTable } from "../../../../test/harness/scene-kit.ts";
import { announce, answer, reveal } from "../../../../test/harness/card-spec.ts";
import { playedLayout } from "../../../../test/harness/card-spec-play.ts";
import { fireForced } from "../../../rules/windows/triggers.ts";
import type { EngineStep } from "../../../rules/core/intents.ts";
import { syncConstants } from "../../../rules/interpret/constants.ts";
import { reduce } from "../../../rules/engine/reduce.ts";
import { settle } from "../../../rules/engine/machine.ts";
import { ruleCause } from "../../../rules/core/cause.ts";
import { pushEffectFrame } from "../../../rules/interpret/effect-frames.ts";
import type { Effect } from "../../../catalog/boundary.ts";
import type { GameEvent, ScenarioState } from "../../../rules/core/state.ts";

// An audit of The Glittering Caves written from the printed lines: each test plays the moment the card prints (a real attack, a real engagement step, a real effect), not the flag the record sets.
const table = (effects: readonly Effect[], layout: Layout): LayoutTable => tableFromLayout("the-glittering-caves", { stage: "304142", ...layout } as Layout, { effects });
const damage = (state: ScenarioState, code: string): number => state.cards[idOf(state, code)]?.damage ?? 0;

describe("Forgotten Shade takes no damage while engaged with a player that has not moved", () => {
  // Both heroes (Attack 2 each) attack the Shade (Defense 3, Health 4): 1 damage when it can take it.
  const hit = (effects: readonly Effect[], moved: readonly number[]): number => {
    const made = table(effects, { phase: "PlayerAttacks", engaged: ["304118"], caves: { at: ["304130"], movedThisRound: moved } });
    const declared = send(opened(made), { type: "DeclareAttackers", enemyId: idOf(made.state, "304118"), attackerIds: [made.hero, made.hero2] }, made.ctx);
    const done = fight(made, declared, (state) => state.pendingAttack == null && state.window?.kind !== "defense" && state.stack.length === 0 && state.mode !== "playerAttacks");
    return damage(done.state, "304118");
  };
  lineSpec("304118:A:2", "an attack on it takes no damage while its player did not move this round, and takes the damage when the player moved", (effects) => {
    expect(hit(effects, [])).toBe(0);
    expect(hit(effects, [0])).toBe(1);
  });
});

describe("Helm Hammerhand cannot be engaged and is immune to player card effects", () => {
  lineSpec("304112:A:1", "no engagement check offers Helm, even for a player whose threat is over his engagement cost, and a damage a player card deals to him is not dealt", (effects) => {
    const made = table(effects, { phase: "Encounter", staging: ["304112", "f3"], caves: { at: ["304130"], helm: "304141" } });
    const rich = table(effects, { phase: "Encounter", staging: ["304112", "f3"], threat: [55, 55], caves: { at: ["304130"], helm: "304141" } });
    const open = opened(rich).state;
    expect(legalIntents(open, made.ctx).some((intent) => intent.type === "Engage")).toBe(true);
    expect(legalTargets(open, { type: "Engage" }, made.ctx).map((id) => open.cards[id]?.code)).toEqual(["f3"]);
    // A player card (the hero) deals 2 damage to each: the plain enemy takes it, Helm does not.
    const hurt = (staging: string): number => {
      const one = table(effects, { phase: "Combat", staging: [staging], caves: { at: ["304130"], helm: "304141" } });
      const pushed = pushEffectFrame({ ...opened(one).state, window: null, mode: "stopped" }, { frame: "ResolveEffect", sourceId: one.hero, actor: 0, peril: false, effectId: "test", instructions: [{ verb: "Pick", pick: { type: "enemy", control: "any", stagingOnly: true } }, { verb: "DamageCard", amount: 2, target: "picked" }], picked: [], cancel: null, blockCancel: null, cause: ruleCause("rr.damage") } as never, []);
      const done = finish({ state: settle(pushed, one.ctx, []), steps: [] }, one.ctx);
      return damage(done.state, staging);
    };
    expect([hurt("f3"), hurt("304112")]).toEqual([2, 0]);
  });
});

describe("Dead End and Vast Cave act on the real phases", () => {
  // From the Refresh phase through the next Resource phase to Planning: a hero gains 1 resource and the player draws 1 card there, unless the token is at Dead End.
  const nextRound = (effects: readonly Effect[], cave: string) => {
    const made = table(effects, { phase: "Refresh", seats: 1, deckOf: ["filler", "filler"], hand: [], heroResources: 0, caves: { at: [cave] } });
    const start = { state: settle(opened(made).state, made.ctx, []), steps: [] };
    const done = drive(made, start, (state) => state.phase === "Planning");
    return { resources: done.state.cards[made.hero]?.resources ?? 0, hand: done.state.seats[0]?.hand.length ?? 0, phase: done.state.phase };
  };
  lineSpec("304131:A:1", "the resource phase gives a hero at Dead End no resource and no card, and a hero elsewhere 1 and 1", (effects) => {
    expect(nextRound(effects, "304130")).toMatchObject({ resources: 1, hand: 1, phase: "Planning" });
    expect(nextRound(effects, "304131")).toMatchObject({ resources: 0, hand: 0, phase: "Planning" });
  });

  lineSpec("304134:A:1", "a player card effect does not ready a character at Vast Cave, the refresh phase readies it, and a character at another cave is readied by the effect", (effects) => {
    const tired = (cave: string) => {
      const made = table(effects, { phase: "Combat", exhaustedCards: ["dh1"], caves: { at: [cave] } });
      return { made, state: opened(made).state };
    };
    const byCard = (cave: string): boolean => {
      const { made, state } = tired(cave);
      return run(made, state, { verb: "Ready", target: "self" } as never, { sourceId: made.hero }).cards[made.hero]?.exhausted === true;
    };
    expect([byCard("304134"), byCard("304130")]).toEqual([true, false]);
    const made = table(effects, { phase: "Combat", exhaustedCards: ["dh1"], caves: { at: ["304134"] } });
    const refreshed = drive(made, opened(made), (state) => state.phase === "Refresh" && state.window?.kind !== "choose" && state.round >= 0 && state.cards[made.hero]?.exhausted !== true);
    expect(refreshed.state.cards[made.hero]?.exhausted).not.toBe(true);
  });
});

describe("Killing with Fear", () => {
  // The first seat's heroes dh1 (exhausted) and dh2 (ready), a Dunland enemy (300033) and a plain enemy (f3) engaged with it; the second seat's dh3 is exhausted. Helm is at 304141; the seats stand where the test says.
  const revealed = (effects: readonly Effect[], at: readonly [string, string]) => {
    const done = playedLayout("the-glittering-caves", { stage: "304142", seats: 2, deck: ["f0"], exhaustedCards: ["dh1", "dh3"], engaged: ["300033", "f3"], caves: { at, helm: "304141" } }, reveal("304124"), effects);
    return done.run.state;
  };
  lineSpec("304124:A:1", "a player 1 or fewer caves from Helm deals 1 damage to each exhausted character and each Dunland enemy engaged with them, and a player 2 caves away deals none", (effects) => {
    // Seat 0 next to Helm (304140), seat 1 two caves away (304139): only seat 0's exhausted hero and Dunland enemy are hurt; the ready hero and the plain enemy are not.
    const state = revealed(effects, ["304140", "304139"]);
    expect([damage(state, "dh1"), damage(state, "dh2"), damage(state, "dh3"), damage(state, "300033"), damage(state, "f3")]).toEqual([1, 0, 0, 1, 0]);
    // A player at Helm's own cave is 0 caves away, so it is hurt too; the far player's exhausted hero still is not.
    const same = revealed(effects, ["304141", "304138"]);
    expect([damage(same, "dh1"), damage(same, "dh3")]).toEqual([1, 0]);
  });

  lineSpec("304124:A:1", "after the damage Helm moves 1 adjacent cave toward the nearest player", (effects) => {
    const state = revealed(effects, ["304139", "304138"]);
    expect(state.caves?.helm).toBe(idOf(state, "304140"));
  });
});

describe("the Forced effects of the caves that discard", () => {
  const moved = (effects: readonly Effect[], cave: string, layout: Layout, answers: readonly string[] = []) => {
    const acts = [announce("movedToCave", undefined, { subject: cave }), ...answers.map((id) => answer(id))];
    return playedLayout("the-glittering-caves", { stage: "304142", caves: { at: [cave] }, ...layout }, acts, effects, true).run.state;
  };
  const in_ = (state: ScenarioState, code: string): number => Object.values(state.cards).filter((card) => card.code === code && card.zone === "play").length;
  lineSpec("304132:A:1", "Tunnel discards no character when you control exactly 6 (two heroes and four allies) and one when you control 7", (effects) => {
    expect(in_(moved(effects, "304132", { play: ["ally", "ally", "ally", "ally"] }), "ally")).toBe(4);
    expect(in_(moved(effects, "304132", { play: ["ally", "ally", "ally", "ally", "ally"] }, ["ally"]), "ally")).toBe(4);
  });

  lineSpec("304140:A:1", "Stairwell discards attachments until no character has more than 2: 3 and 4 attachments on two heroes cost 1 and 2 discards", (effects) => {
    const attached = [...Array.from({ length: 4 }, () => ({ code: "attachment", to: "dh1" })), ...Array.from({ length: 3 }, () => ({ code: "attachment", to: "dh2" }))];
    const state = moved(effects, "304140", { attached }, ["attachment", "attachment", "attachment"]);
    expect(Object.values(state.cards).filter((card) => card.code === "attachment" && card.zone === "play")).toHaveLength(4);
    expect(state.cards[idOf(state, "dh1")]?.attachments).toHaveLength(2);
    expect(state.cards[idOf(state, "dh2")]?.attachments).toHaveLength(2);
  });

  lineSpec("304141:A:1", "Cave Opening discards an ally with a printed cost of 2 or more, and nothing when the ally costs less", (effects) => {
    const after = (play: readonly string[]): ScenarioState => {
      const made = tableFromLayout("the-glittering-caves", { stage: "304142", play, caves: { at: ["304141"] } } as Layout, { effects, extra: ["304103"] });
      const steps: EngineStep[] = [];
      return finish({ state: settle(fireForced({ ...made.state, window: null }, { trigger: "movedToCave", seat: 0, subject: idOf(made.state, "304141") } as GameEvent, made.ctx, steps), made.ctx, steps), steps }, made.ctx).state;
    };
    // Harlond Lookout (304103) has a printed cost of 2; the stand-in ally costs 1.
    expect(where(after(["ally"]), "ally")).toBe("play");
    const done = after(["ally", "304103"]);
    expect([where(done, "ally"), where(done, "304103")]).toEqual(["play", "discard"]);
  });
});

describe("Wonders of Aglarond and Twisting Paths", () => {
  lineSpec("304115:A:1", "Wonders of Aglarond puts its 4 progress on a cave without a player token: a cave with a token is not offered", (effects) => {
    const made = table(effects, { seats: 2, deck: ["f0"], staging: ["304115"], caves: { at: ["304130", "304135"] } });
    const steps: EngineStep[] = [];
    const state = settle(fireForced({ ...made.state, window: null }, { trigger: "leftPlay", seat: 0, cardId: idOf(made.state, "304115") } as GameEvent, made.ctx, steps), made.ctx, steps);
    const window = state.window;
    expect(window?.kind).toBe("choose");
    if (window?.kind !== "choose") return;
    const offered = window.options.map((option) => state.cards[option]?.code);
    expect(offered).not.toContain("304130");
    expect(offered).not.toContain("304135");
    expect(offered).toHaveLength(10);
  });
});

describe("Helm Hammerhand's attacks and the cards that point at him", () => {
  lineSpec("304112:A:2", "at the end of the combat phase Helm moves toward the nearest player, then attacks each player at his cave: two players sharing the cave are attacked once each, and a player elsewhere is not", (effects) => {
    const made = table(effects, { seats: 2, phase: "Combat", staging: ["304112"], deck: ["f0", "f0", "f0", "f0", "f0"], caves: { at: ["304140", "304140"], helm: "304139" } });
    const done = fight(made, opened(made), (state) => state.round > 0 || (state.phase === "Refresh" && state.pendingAttack == null && state.stack.length === 0 && state.window?.kind !== "defense"));
    const strikes = done.steps.filter((step) => step.kind === "strike");
    expect(done.state.caves?.helm).toBe(idOf(done.state, "304140"));
    expect(strikes).toHaveLength(2);
    expect(strikes.map((step) => (step as { attack: number }).attack)).toEqual([7, 7]);
    // With the second player at another cave only the first is attacked.
    const apart = table(effects, { seats: 2, phase: "Combat", staging: ["304112"], deck: ["f0", "f0", "f0", "f0", "f0"], caves: { at: ["304140", "304130"], helm: "304139" } });
    const single = fight(apart, opened(apart), (state) => state.round > 0 || (state.phase === "Refresh" && state.pendingAttack == null && state.stack.length === 0 && state.window?.kind !== "defense"));
    expect(single.steps.filter((step) => step.kind === "strike")).toHaveLength(1);
  });

  lineSpec("304127:A:1", "Echoes in the Deep attacks the player at Helm's cave with the highest threat", (effects) => {
    const made = table(effects, { seats: 2, staging: ["304112"], deck: ["f0", "f0"], threat: [30, 40], caves: { at: ["304140", "304140"], helm: "304140" } });
    const open = revealFromTop(syncConstants(made.state, made.ctx), made.ctx, "304127", []).state;
    expect(open.window?.kind).not.toBe("choose");
    expect(open.pendingAttack?.seat).toBe(1);
  });

  lineSpec("304116:A:2", "Alluring Paths leaving play with Helm at a player's cave moves him to the next player's cave, and does nothing when he is not at a player's cave", (effects) => {
    const leave = (helm: string): string | null => {
      const made = table(effects, { seats: 2, staging: ["304116"], caves: { at: ["304140", "304130"], helm } });
      const steps: EngineStep[] = [];
      const state = settle(fireForced({ ...made.state, window: null }, { trigger: "leftPlay", seat: 0, cardId: idOf(made.state, "304116") } as GameEvent, made.ctx, steps), made.ctx, steps);
      return state.caves?.helm == null ? null : (state.cards[state.caves.helm]?.code ?? null);
    };
    expect(leave("304140")).toBe("304130");
    expect(leave("304136")).toBe("304136");
  });
});

describe("Twisting Paths", () => {
  lineSpec("304129:A:2", "its Travel Action is offered to a player at the attached cave and not to a player at another cave", (effects) => {
    const offeredAt = (cave: string): number => {
      const at = atTravel({ staging: ["304129"], caves: { at: [cave] } }, effects);
      const table = { state: at.run.state, ctx: at.made.ctx, cards: at.made.cards };
      const attached = choose(table, runRecord(table, [{ verb: "AttachToCave" }] as never, { code: "304129", state: table.state }), idOf(table.state, "304130"));
      const first = attached;
      const ready = { made: at.made, run: { state: { ...first, phase: "Travel" as const, window: { kind: "pass" } as never, mode: "travel" as const }, steps: [] } };
      return triggersOf(ready, "304129").length;
    };
    expect(offeredAt("304130")).toBe(1);
    expect(offeredAt("304131")).toBe(0);
  });
});

describe("Jewelled Cavern", () => {
  lineSpec("304133:A:1", "a cost 0 event costs 1 and a cost 1 ally costs 2 at this cave: a play that pays the printed cost is refused, one that pays the raised cost is accepted and spends it, and elsewhere the printed cost is enough", (effects) => {
    // `filler` costs 0 and `ally` costs 1, both neutral, so a resource of either hero pays; each hero holds the given resources.
    const play = (cave: string, card: string, held: number, paid: number): { refused: boolean; left: number } => {
      const made = table(effects, { phase: "Planning", hand: [card], heroResources: held, caves: { at: [cave] } });
      const id = idOf(made.state, card);
      const payments = paid === 0 ? [] : [{ heroId: made.hero, amount: paid }];
      const result = reduce(syncConstants(made.state, made.ctx), { type: "PlayCard", cardId: id, payments }, made.ctx);
      return result.ok ? { refused: false, left: result.state.cards[made.hero]?.resources ?? -1 } : { refused: true, left: held };
    };
    expect(play("304130", "filler", 0, 0)).toEqual({ refused: false, left: 0 });
    expect(play("304133", "filler", 1, 0).refused).toBe(true);
    expect(play("304133", "filler", 1, 1)).toEqual({ refused: false, left: 0 });
    expect(play("304133", "ally", 2, 1).refused).toBe(true);
    expect(play("304133", "ally", 2, 2)).toEqual({ refused: false, left: 0 });
    expect(play("304130", "ally", 2, 1)).toEqual({ refused: false, left: 1 });
  });
});
