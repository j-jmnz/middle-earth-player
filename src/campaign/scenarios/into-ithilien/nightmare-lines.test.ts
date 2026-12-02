// Rules: hon.archery, hon.battle, hon.siege, rr.forced, rr.damage, rr.set-aside, rr.travel, rr.surge, rr.lasting-effects (data/rules/entries.json).
// The lines of the Into Ithilien Nightmare deck that a card-spec row cannot show (nightmare.test.ts holds the rest): 902001:A:3, 902002:A:2, 902002:A:3, 902005:A:2, 902007:A:2, 902008:A:1, 902009:A:2.
// Each test builds its moment with the scene kit. The stand-in heroes have 2 Willpower, 2 Attack, 2 Defense and 6 hit points; an ally has 2 hit points.
import { describe, expect, it } from "vitest";

import { archeryTotal } from "../../../rules/combat/combat.ts";
import { ruleCause } from "../../../rules/core/cause.ts";
import type { EngineStep } from "../../../rules/core/intents.ts";
import { placeDamage } from "../../../rules/core/keywords.ts";
import { expireModifiers, type ScenarioState } from "../../../rules/core/state.ts";
import { settle } from "../../../rules/engine/machine.ts";
import { legalIntents, legalTargets, reduce, type PlayerIntent } from "../../../rules/engine/reduce.ts";
import { announceStageRevealed } from "../../../rules/families/nightmare/setup.ts";
import { holds } from "../../../rules/interpret/conditions.ts";
import { syncConstants } from "../../../rules/interpret/constants.ts";
import { finish, idOf, idsOf, resolveRecords, revealFromTop, send, start, type LayoutTable } from "../../../../test/harness/scene-kit.ts";
import { CODES, table } from "../../../../test/scenarios/into-ithilien/table.ts";

const MUMAK = "902002";
const SETUP = "902001";
const { battle: BATTLE, siege: SIEGE, hiddenWay: HIDDEN_WAY, approaching: APPROACHING } = CODES;

describe("902001 Into Ithilien Nightmare", () => {
  // The stage is revealed: the Forced effect of the setup card hears it.
  const revealed = (made: LayoutTable, stageCode: string): ScenarioState => {
    const steps: EngineStep[] = [];
    return finish({ state: settle(announceStageRevealed({ ...made.state, window: null }, idOf(made.state, stageCode), made.ctx, steps), made.ctx, steps), steps }, made.ctx).state;
  };
  const inPile = (state: ScenarioState, zone: string): number => idsOf(state, MUMAK).filter((id) => state.cards[id]?.zone === zone).length;

  it("902001:A:3 when stage 2A and when stage 4A are revealed one set-aside Mûmak Elite joins the staging area, the other the second time", () => {
    const second = revealed(table({ nightmare: SETUP, setAside: [MUMAK, MUMAK], stage: SIEGE }), SIEGE);
    expect([inPile(second, "staging"), inPile(second, "setAside")]).toEqual([1, 1]);
    const fourth = revealed(table({ nightmare: SETUP, setAside: [MUMAK], stage: APPROACHING }), APPROACHING);
    expect([inPile(fourth, "staging"), inPile(fourth, "setAside")]).toEqual([1, 0]);
  });

  it("902001:A:3 adds nothing when stage 1A or stage 3A is revealed", () => {
    const third = revealed(table({ nightmare: SETUP, setAside: [MUMAK, MUMAK], stage: HIDDEN_WAY }), HIDDEN_WAY);
    expect([inPile(third, "staging"), inPile(third, "setAside")]).toEqual([0, 2]);
    const first = revealed(table({ nightmare: SETUP, setAside: [MUMAK, MUMAK], stage: BATTLE }), BATTLE);
    expect(inPile(first, "staging")).toBe(0);
  });

  it("902001:A:2 sets aside every copy of Mûmak Elite in the encounter deck: both copies leave the deck, as the printed line says both", () => {
    const made = table({ nightmare: SETUP, deck: [MUMAK, "f0", MUMAK] });
    const done = resolveRecords(made.state, made.ctx, SETUP, "setup", idOf(made.state, SETUP)).state;
    expect(inPile(done, "setAside")).toBe(2);
    expect(done.encounterDeck).toHaveLength(1);
  });
});

describe("902002 Mûmak Elite", () => {
  it("902002:A:2 has Archery X, X the number of players in the game: 1 with one seat, 2 with two, and the total follows a player who leaves", () => {
    const one = table({ staging: [MUMAK], stage: HIDDEN_WAY });
    expect(archeryTotal(one.state, one.ctx.cards)).toBe(1);
    const two = table({ seats: 2, staging: [MUMAK], stage: HIDDEN_WAY });
    expect(archeryTotal(two.state, two.ctx.cards)).toBe(2);
    const [first, second] = two.state.seats;
    const gone = { ...two.state, seats: [first, { ...second, eliminated: true }] as typeof two.state.seats };
    expect(archeryTotal(syncConstants(gone, two.ctx), two.ctx.cards)).toBe(1);
  });

  const hit = (made: LayoutTable, state: ScenarioState, amount: number) => placeDamage(state, idOf(state, MUMAK), amount, made.ctx.cards, [], "framework", ruleCause("rr.damage"));
  const damageOf = (state: ScenarioState) => state.cards[idOf(state, MUMAK)]?.damage;

  it("902002:A:3 takes at most 3 damage each round: 4 places 3, a later hit the same round places none, and the next round it takes 3 again", () => {
    const made = table({ staging: [MUMAK], stage: HIDDEN_WAY });
    const first = hit(made, made.state, 4);
    expect(damageOf(first)).toBe(3);
    expect(damageOf(hit(made, first, 1))).toBe(3);
    expect(damageOf(hit(made, { ...first, roundDamage: {} }, 5))).toBe(6);
  });
});

describe("902005 Ithilien Overlook", () => {
  // The archery window of the first seat, as the combat phase opens it, with the Overlook in the staging area (Archery 2).
  const archery = (layout: Parameters<typeof table>[0]) => {
    const made = table({ staging: ["902005"], stage: HIDDEN_WAY, phase: "Encounter", ...layout });
    let run = start(made.state);
    for (let guard = 0; guard < 30 && run.state.window?.kind !== "archery"; guard += 1) {
      const pass = legalIntents(run.state, made.ctx).find((intent) => intent.type === "Pass" || intent.type === "DeclineEngage");
      if (!pass) break;
      run = send(run, pass as PlayerIntent, made.ctx);
    }
    return { made, run };
  };

  it("902005:A:2 the archery damage stays on one character: a split between two heroes is refused and all of it on one is dealt", () => {
    const { made, run } = archery({});
    expect(run.state.window).toMatchObject({ kind: "archery", total: 2 });
    const split = reduce(run.state, { type: "Distribute", assignments: [{ cardId: idOf(run.state, "dh1"), amount: 1 }, { cardId: idOf(run.state, "dh2"), amount: 1 }] } as PlayerIntent, made.ctx);
    expect(split.ok).toBe(false);
    const whole = send(run, { type: "Distribute", assignments: [{ cardId: idOf(run.state, "dh1"), amount: 2 }] }, made.ctx);
    expect(whole.state.cards[idOf(whole.state, "dh1")]?.damage).toBe(2);
  });

  it("902005:A:2 the damage goes on until the character is destroyed and the points over go to the next one: an ally with 1 hit point left takes 1 and the hero the other", () => {
    const { made, run } = archery({ play: [{ code: "ally", damage: 1 }] });
    const ally = idOf(run.state, "ally");
    // Naming the ally alone is allowed; its excess opens the window again with the point left.
    const first = send(run, { type: "Distribute", assignments: [{ cardId: ally, amount: 2 }] }, made.ctx);
    expect(first.state.cards[ally]?.zone).not.toBe("play");
    expect(first.state.window).toMatchObject({ kind: "archery", total: 1 });
    // The ally destroyed then the hero: allowed in one assignment.
    const both = reduce(run.state, { type: "Distribute", assignments: [{ cardId: ally, amount: 1 }, { cardId: idOf(run.state, "dh1"), amount: 1 }] } as PlayerIntent, made.ctx);
    expect(both.ok).toBe(true);
    // A hero with hit points to spare named before the ally: the damage may not go elsewhere before he is destroyed.
    const early = reduce(run.state, { type: "Distribute", assignments: [{ cardId: idOf(run.state, "dh1"), amount: 1 }, { cardId: ally, amount: 1 }] } as PlayerIntent, made.ctx);
    expect(early.ok).toBe(false);
  });
});

describe("902007 Cormallen Fields", () => {
  const targets = (layout: Parameters<typeof table>[0]): string[] => {
    const made = table({ phase: "Travel", staging: ["902007", "05028"], ...layout });
    return legalTargets(start(made.state).state, { type: "Travel" } as never, made.ctx).map((id) => made.state.cards[id]?.code ?? id);
  };

  it("902007:A:2 under Siege, in the staging area, the players must travel to Cormallen Fields: it is the only location they can choose", () => {
    expect(targets({ stage: SIEGE })).toEqual(["902007"]);
  });

  it("902007:A:2 under Battle or with no keyword the players may travel anywhere", () => {
    expect(targets({ stage: BATTLE })).toHaveLength(2);
    expect(targets({ stage: HIDDEN_WAY })).toHaveLength(2);
  });
});

describe("902008 Obsidian Arrows and 902009 Savage Fray", () => {
  // Savage Fray is revealed from the top of the encounter deck; the cards left in the deck show whether surge revealed another.
  const frayRevealed = (made: LayoutTable, state: ScenarioState): number => {
    const steps: EngineStep[] = [];
    const revealed = revealFromTop({ ...state, window: null }, made.ctx, "902009", steps);
    return finish({ state: revealed.state, steps }, made.ctx).state.encounterDeck.length;
  };

  it("902009:A:2 a keyword the quest gained counts: after Obsidian Arrows gave stage 3 Archery 2 this round Savage Fray does not gain surge", () => {
    const made = table({ stage: HIDDEN_WAY, deck: ["f0", "f0"] });
    // No keyword on the quest: surge reveals one card of the deck.
    expect(frayRevealed(made, made.state)).toBe(1);
    const arrows = resolveRecords(made.state, made.ctx, "902008", "whenRevealed").state;
    expect(holds(arrows, { kind: "questKeywords", is: true }, { actor: 0, sourceId: null } as never, made.ctx)).toBe(true);
    expect(frayRevealed(made, arrows)).toBe(2);
  });

  it("902008:A:1 the Archery 2 the quest gained lasts until the end of the round: the next round the quest has no keyword again", () => {
    const made = table({ stage: HIDDEN_WAY, deck: ["f0", "f0"] });
    const arrows = resolveRecords(made.state, made.ctx, "902008", "whenRevealed").state;
    const next = syncConstants(expireModifiers(arrows, ["endOfRound"]), made.ctx);
    expect(holds(next, { kind: "questKeywords", is: false }, { actor: 0, sourceId: null } as never, made.ctx)).toBe(true);
    expect(frayRevealed(made, next)).toBe(1);
  });
});
