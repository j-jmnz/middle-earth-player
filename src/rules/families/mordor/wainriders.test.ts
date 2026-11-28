// Rules: rr.damage, rr.attachment-cards, rr.shadow-effects, rr.first-player, rr.engaged, rr.travel, faq.enemy-attacks-outside-combat (data/rules/entries.json); ledger lines 22066:A:1, 22066:A:2, 22067:A:3, 22068:A:1, 22071:A:2, 22072:A:1, 22072:A:2, 22073:A:2, 22073:A:3, 220730:A:1, 220730:A:2.
// The cards of Challenge of the Wainriders that put damage on The Wainriders' stage or make racing tests, each on a table of the scenario with the circuit built.
import { describe, expect, it } from "vitest";

import type { ScenarioState } from "../../core/state.ts";
import { flagged, updateCard } from "../../core/state.ts";
import { modifiedStat } from "../../core/keywords.ts";
import { fight, idOf, opened, resolveRecords, run, tableFromLayout, where, type Layout } from "../../../../test/harness/scene-kit.ts";

const CHAMPION = "22066";
const table = (layout: Layout = {}) => tableFromLayout("challenge-of-the-wainriders", { seats: 1, stage: "22075", phase: "Quest", setAside: ["22064", "22065"], ...layout });
type Made = ReturnType<typeof table>;
const circuit = (made: Made): ScenarioState => run(made, run(made, opened(made).state, { verb: "BuildCircuit" }), { verb: "PlaceCircuitObjectives", codes: ["22064", "22065"] });
const onStage = (state: ScenarioState): number => state.cards[idOf(state, "22075")]?.damage ?? 0;
// A combat with the first hero holding `damage`, played until damage lands on the stage or the phase is over.
const combat = (made: Made, damage: number): ScenarioState => {
  const state = circuit(made);
  return fight(made, opened(made, updateCard(state, idOf(state, "dh1"), { damage })), (current) => onStage(current) > 0 || current.phase !== "Combat", { heroCode: "dh1" }).state;
};

describe("Wainrider Champion: X is 2 per player, it cannot leave the staging area (22066:A:1, 22066:A:2)", () => {
  it("its Threat and Defense are 2 for each player", () => {
    for (const seats of [1, 2] as const) {
      const made = table({ seats, staging: [CHAMPION] });
      const state = circuit(made);
      const champion = state.cards[idOf(state, CHAMPION)]!;
      expect([modifiedStat(state, champion, "threat", made.ctx.cards), modifiedStat(state, champion, "defense", made.ctx.cards)]).toEqual([2 * seats, 2 * seats]);
    }
  });

  it("it cannot leave the staging area", () => {
    const state = circuit(table({ staging: [CHAMPION] }));
    expect(flagged(state, idOf(state, CHAMPION), "cannotLeaveStaging")).toBe(true);
  });
});

describe("Wainrider Chariot: excess damage goes on The Wainriders' stage (22073:A:2, 22073:A:3)", () => {
  it("the damage an attack deals beyond a character's hit points goes on the stage, and the attached enemy gets +1 Attack", () => {
    const made = table({ phase: "Combat", engaged: [{ code: "21018", seat: 0 }], attached: [{ code: "22073", to: "21018", encounter: true }] });
    // Rider of Rhûn attacks with 5 and 1 more: the hero has 3 hit points left, so 3 are beyond them.
    const state = circuit(made);
    expect(modifiedStat(state, state.cards[idOf(state, "21018")]!, "attack", made.ctx.cards)).toBe(6);
    expect(onStage(combat(made, 3))).toBe(3);
  });

  it("an enemy with no Chariot sends no damage to the stage, whichever enemy carries one", () => {
    const made = table({ phase: "Combat", staging: ["22069"], engaged: [{ code: "21018", seat: 0 }], attached: [{ code: "22073", to: "22069", encounter: true }] });
    expect(onStage(combat(made, 5))).toBe(0);
  });

  it("When Revealed it attaches to a non-unique Easterling enemy with no Chariot, and nothing attaches with none", () => {
    const made = table({ staging: ["21018"] });
    const attached = resolveRecords(circuit(made), made.ctx, "22073", "whenRevealed");
    expect(attached.state.cards[attached.id]).toMatchObject({ zone: "attached", host: idOf(attached.state, "21018") });
    const alone = table();
    const none = resolveRecords(circuit(alone), alone.ctx, "22073", "whenRevealed");
    expect(none.state.cards[none.id]?.zone).toBe("staging");
  });
});

describe("Aggressive Racer: after it destroys a character 2 damage goes on the stage (22067:A:3)", () => {
  it("it destroys a hero and puts 2 damage on The Wainriders' stage", () => {
    expect(onStage(combat(table({ phase: "Combat", engaged: [{ code: "22067", seat: 0 }] }), 5))).toBe(2);
  });
});

describe("Chariot Driver: the first player chooses 3 damage on the stage or an attack (22068:A:1)", () => {
  it("the first option puts 3 damage on the stage", () => {
    const made = table();
    const revealed = resolveRecords(circuit(made), made.ctx, "22068", "whenRevealed", undefined, () => "damage");
    expect(onStage(revealed.state)).toBe(3);
  });
});

describe("The Champion's Cunning: Wainrider Champion attacks each engaged player, or its Threat goes on the stage (220730:A:1)", () => {
  it("with The Challengers at The Wainriders' stage the Champion is engaged with each player and makes an attack, so the card places no damage", () => {
    const made = table({ staging: [CHAMPION] });
    const revealed = resolveRecords(circuit(made), made.ctx, "220730", "whenRevealed");
    expect(onStage(revealed.state)).toBe(0);
    expect(revealed.steps.some((step) => step.kind === "attack")).toBe(true);
  });

  it("with The Challengers ahead no attack is made and damage equal to the Champion's Threat goes on the stage", () => {
    const made = table({ staging: [CHAMPION], seats: 2 });
    const state = circuit(made);
    const ahead = { ...state, modifiers: [...state.modifiers, { instanceId: idOf(state, "22065"), sourceId: idOf(state, "22065"), stat: "circuitSteps" as const, amount: 1, until: "endOfGame" as const }] };
    const revealed = resolveRecords(ahead, made.ctx, "220730", "whenRevealed");
    expect([onStage(revealed.state), revealed.steps.some((step) => step.kind === "attack")]).toEqual([4, false]);
  });
});

describe("Crowded Track and Ravine Ledge (22071:A:2, 22072:A:1, 22072:A:2)", () => {
  it("Crowded Track: each player finds an enemy in the encounter deck or discard pile and adds it to the staging area", () => {
    const made = table({ staging: ["22071"], deck: ["22069", "22068"], discard: ["21017"] });
    const state = circuit(made);
    const found = resolveRecords(state, made.ctx, "22071", "forced", idOf(state, "22071"));
    expect(["22069", "22068", "21017"].filter((code) => where(found.state, code) === "staging")).toHaveLength(1);
  });

  it("Ravine Ledge: the Travel test discards cards from the encounter deck", () => {
    const made = table({ staging: ["22072"], deck: ["22067", "22072", "22069"] });
    const state = circuit(made);
    const traveled = resolveRecords(state, made.ctx, "22072", "travel", idOf(state, "22072"));
    expect(traveled.state.encounterDiscard.length).toBe(2);
  });

  it("Ravine Ledge adds 1 to the result a racing test requires only while it is in the staging area", () => {
    const state = circuit(table({ staging: ["22072"] }));
    expect(flagged(state, idOf(state, "22072"), "racingExtraResult")).toBe(true);
    const away = circuit(table({ active: "22072" }));
    expect(flagged(away, idOf(away, "22072"), "racingExtraResult")).toBe(false);
  });
});
