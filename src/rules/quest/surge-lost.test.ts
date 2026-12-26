// Rules: rr.surge, rr.running-out-of-cards, faq.last-encounter-card, rr.doomed-x (data/rules/entries.json); ledger lines 01006:A:1, 01115:A:1, 01115:A:2, 04078:A:1, 08031:A:2, 131018:A:2, 05050:A:1, 146017:A:1, 02023:A:1.
// A card destroyed or explored as it is revealed resolves neither its keywords nor its When Revealed effects, and has lost its Surge by the time it would resolve (rulings 2.49, 3.079, 3.110, 3.188 and 3.368 of data/rulings), so Thalin and Eastern Crows, the last card of the encounter deck, do not reveal it again for ever.
import { describe, expect, it } from "vitest";

import type { EngineStep } from "../core/intents.ts";
import { expectOk } from "../core/test-fixture.ts";
import { legalIntents, reduce, type PlayerIntent, type ReduceContext, type ScenarioState } from "../engine/reduce.ts";
import { HERO, idOf, tableFromLayout, type Layout } from "../../../test/harness/scene-kit.ts";

const THALIN = "01006";
const ARAGORN = "01001";
const BILBO = "02001";
const CROWS = "01115";
const SIGNS = "02014";
const TRACKS = "04078";
const WARDEN = "08031";
const HIDEOUT = "08075";
const HOUND = "07040";
const BAT = "05050";
const GUARDIAN = "01103";
const MISCHIEF = "131018";
const BOLGER = "301001";
const THIEF = "06049";
const BLOWER = "03021";
const TASKMASTER = "901104";
const COURTYARD = "146017";
const FLOODING = "02023";

// The commit window of the quest phase, open for the first player, with these player cards on the table.
function commitWindow(scenario: string, layout: Layout, extra: readonly string[]) {
  const t = tableFromLayout(scenario, { phase: "Quest", ...layout }, { extra: [...extra] });
  const state: ScenarioState = { ...t.state, mode: "questCommit", window: { kind: "pass" }, passed: [], activeSeat: 0 };
  return { ctx: t.ctx, state };
}

// Sends the intents, then passes until the staging step is over.
function staging(from: ScenarioState, ctx: ReduceContext, sent: readonly PlayerIntent[] = [], accept: string | null = null): { state: ScenarioState; revealed: string[]; steps: EngineStep[] } {
  const steps: EngineStep[] = [];
  let state = from;
  const send = (intent: PlayerIntent) => {
    const result = expectOk(reduce(state, intent, ctx));
    state = result.state;
    steps.push(...result.steps);
  };
  for (const intent of sent) send(intent);
  for (let guard = 0; guard < 20 && state.phase === "Quest" && !state.questResolved && !state.lost; guard += 1) {
    const offer = legalIntents(state, ctx).find((intent) => intent.type === "Trigger" && intent.effectId === accept);
    send(offer?.type === "Trigger" ? { ...offer, payments: [{ heroId: idOf(state, ARAGORN), amount: 1 }] } : { type: "Pass" });
  }
  return { state, steps, revealed: steps.flatMap((step) => (step.kind === "reveal" ? [state.cards[step.cardId]?.code ?? ""] : [])) };
}

describe("the Surge of a card that left play as it was revealed", () => {
  it("does not resolve when Thalin destroys Eastern Crows, the last card of the encounter deck: the Crows go back as its only card and each player reveals them once (rulings 3.110 and 3.368)", () => {
    const { ctx, state } = commitWindow("the-hunt-for-gollum", { seats: 2, stage: "02012", heroes: [THALIN], committed: [THALIN], deck: [CROWS], discard: ["f0", "f3"] }, [THALIN]);
    const done = staging(state, ctx);
    expect(done.revealed).toEqual([CROWS, CROWS]);
    expect(done.state.encounterDeck).toEqual([idOf(done.state, CROWS)]);
    expect(done.state.encounterDiscard).toHaveLength(2);
    expect(done.state.stack).toEqual([]);
  });

  it("does not resolve on Crows revealed as the guard of Signs of Gollum, the last two cards of the deck: the table of the report", () => {
    const { ctx, state } = commitWindow("the-hunt-for-gollum", { seats: 2, stage: "02012", heroes: [THALIN], committed: [THALIN], deck: [SIGNS, CROWS], discard: ["f0", "f3"] }, [THALIN]);
    const done = staging(state, ctx);
    expect(done.revealed).toEqual([SIGNS, CROWS, CROWS]);
    expect(done.state.encounterDeck).toEqual([idOf(done.state, CROWS)]);
    expect(done.state.cards[idOf(done.state, SIGNS)]?.zone).toBe("staging");
  });

  it("reveals no card from under the destroyed Crows either", () => {
    const { ctx, state } = commitWindow("the-hunt-for-gollum", { stage: "02012", heroes: [THALIN], committed: [THALIN], deck: [CROWS, "f0", "f3"] }, [THALIN]);
    expect(staging(state, ctx).revealed).toEqual([CROWS]);
  });

  it("resolves when Thalin stays home", () => {
    const { ctx, state } = commitWindow("the-hunt-for-gollum", { stage: "02012", heroes: [THALIN], deck: [CROWS, "f0", "f3"] }, [THALIN]);
    expect(staging(state, ctx).revealed).toEqual([CROWS, "f0"]);
  });

  it("does not resolve on a location Warden of Arnor explores as it is revealed (ruling 3.188, question 1)", () => {
    const { ctx, state } = commitWindow("trouble-in-tharbad", { committed: [HERO], attached: [{ code: WARDEN, to: HERO }], deck: [HIDEOUT, "f0"] }, [WARDEN]);
    const done = staging(state, ctx);
    expect(done.revealed).toEqual([HIDEOUT]);
    expect(done.state.cards[idOf(done.state, HIDEOUT)]?.zone).toBe("encounterDiscard");
  });

  it("resolves when Fresh Tracks destroys the Crows: that Response comes after the Surge (ruling 3.087)", () => {
    const { ctx, state } = commitWindow("the-hunt-for-gollum", { stage: "02012", heroes: [{ code: ARAGORN, resources: 1 }], hand: [TRACKS], deck: [CROWS, "f0", "f3"] }, [TRACKS, ARAGORN]);
    const done = staging(state, ctx, [], "04078:response:1");
    expect(done.steps.some((step) => step.kind === "destroy" && step.targetId === idOf(done.state, CROWS))).toBe(true);
    expect(done.revealed).toEqual([CROWS, "f0"]);
  });

  it("resolves when Thalin's damage leaves the enemy in play and Fresh Tracks destroys it", () => {
    const { ctx, state } = commitWindow("the-hunt-for-gollum", { stage: "02012", heroes: [THALIN, { code: ARAGORN, resources: 1 }], committed: [THALIN], hand: [TRACKS], deck: [HOUND, "f0", "f3"] }, [THALIN, TRACKS, ARAGORN, HOUND]);
    const done = staging(state, ctx, [], "04078:response:1");
    expect(done.state.cards[idOf(done.state, HOUND)]?.zone).toBe("encounterDiscard");
    expect(done.revealed).toEqual([HOUND, "f0"]);
  });

  it("resolves when the Forced effect of Bloodied Courtyard destroys the Crows after they enter the staging area, as after Fresh Tracks", () => {
    const { ctx, state } = commitWindow("the-tower-of-cirith-ungol", { stage: "146067", active: COURTYARD, deck: [CROWS, "f0", "f3"] }, [CROWS]);
    const done = staging(state, ctx);
    expect(done.state.cards[idOf(done.state, CROWS)]?.zone).toBe("encounterDeck");
    expect(done.revealed).toEqual([CROWS, "f0"]);
  });
});

describe("a card that leaves play as it is revealed", () => {
  it("Thalin destroys Forest Bat before its When Revealed effect: no hero takes damage (ruling 2.49)", () => {
    const { ctx, state } = commitWindow("the-hunt-for-gollum", { stage: "02012", heroes: [THALIN], committed: [THALIN, HERO], deck: [BAT, "f0"] }, [THALIN, BAT]);
    const done = staging(state, ctx);
    expect(done.revealed).toEqual([BAT]);
    expect(done.steps.filter((step) => step.kind === "damage").map((step) => step.targetId)).toEqual([idOf(done.state, BAT)]);
  });

  it("no Response can cancel the Crows that Thalin destroyed: Fatty Bolger is not offered, and the Crows stay in the encounter deck", () => {
    const table = (committed: string[]) => commitWindow("the-hunt-for-gollum", { stage: "02012", heroes: [THALIN, BOLGER], committed, deck: [CROWS, "f0", "f3"] }, [THALIN, BOLGER]);
    const offered = ({ ctx, state }: ReturnType<typeof table>) => legalIntents(expectOk(reduce(state, { type: "Pass" }, ctx)).state, ctx).some((intent) => intent.type === "Trigger" && intent.effectId === "301001:response:1");
    expect(offered(table([]))).toBe(true);
    expect(offered(table([THALIN]))).toBe(false);
  });

  it("Expecting Mischief destroys Drúadan Thief before its Prowl 1", () => {
    const { ctx, state } = commitWindow("the-hunt-for-gollum", { stage: "02012", heroes: [{ code: BILBO, resources: 3 }], hand: [MISCHIEF], deck: [THIEF, "f0"] }, [BILBO, MISCHIEF, THIEF]);
    const left = (sent: readonly PlayerIntent[]) => {
      const done = staging(state, ctx, sent);
      return done.state.cards[idOf(done.state, BILBO)]?.resources;
    };
    // Prowl takes 1 of 3; the event costs 1 of 3 and Prowl takes nothing.
    expect(left([])).toBe(2);
    expect(left([{ type: "PlayCard", cardId: idOf(state, MISCHIEF), payments: [{ heroId: idOf(state, BILBO), amount: 1 }] }])).toBe(2);
  });

  it("two Expecting Mischief destroy Orc Horn Blower before its Surge, also while a card in play hears damage dealt to an enemy (Orc Taskmaster)", () => {
    const { ctx, state } = commitWindow("the-seventh-level", { heroes: [{ code: BILBO, resources: 2 }], hand: [MISCHIEF, MISCHIEF], staging: [TASKMASTER], deck: [BLOWER, "f0", "f3"] }, [BILBO, MISCHIEF, TASKMASTER, BLOWER]);
    const sent = (state.seats[0]?.hand ?? []).map((cardId): PlayerIntent => ({ type: "PlayCard", cardId, payments: [{ heroId: idOf(state, BILBO), amount: 1 }] }));
    expect(staging(state, ctx, sent).revealed).toEqual([BLOWER]);
  });

  it("Expecting Mischief destroys Cavern Guardian before its Doomed 1 (rulings 2.49 and 3.079)", () => {
    const doomed = (play: boolean) => {
      const { ctx, state } = commitWindow("the-hunt-for-gollum", { stage: "02012", threat: [10, 10], heroes: [{ code: BILBO, resources: 1 }], hand: [MISCHIEF], deck: [GUARDIAN, "f0"] }, [BILBO, MISCHIEF, GUARDIAN]);
      const sent: PlayerIntent[] = play ? [{ type: "PlayCard", cardId: idOf(state, MISCHIEF), payments: [{ heroId: idOf(state, BILBO), amount: 1 }] }] : [];
      return staging(state, ctx, sent).steps.filter((step) => step.kind === "threat" && step.cause && "rule" in step.cause && step.cause.rule === "rr.doomed-x").length;
    };
    expect(doomed(false)).toBe(1);
    expect(doomed(true)).toBe(0);
  });
});

describe("a surge chain that raises the threat on each lap", () => {
  it("runs until every player is at 50, however many laps it takes (Flooding, the only card left: Doomed 1, Surge)", () => {
    const { ctx, state } = commitWindow("the-hunt-for-gollum", { seats: 2, stage: "02012", threat: [1, 1], deck: [FLOODING] }, []);
    const done = staging(state, ctx);
    expect(done.revealed).toHaveLength(49);
    expect(done.state.lost).toBe(true);
  });
});
