import { describe, expect, it } from "vitest";

import { cardMap, fixtureDefinition, hero } from "../../../core/test-fixture.ts";
import { definePrinted, printedOf } from "../../../core/printed.ts";
import { runInstruction } from "../../../interpret/interpret.ts";
import { blankScenario, type ScenarioState } from "../../../core/state.ts";
import { attachTo, moveCard, spawn } from "../../../core/zones.ts";
import { modifiedStat } from "../../../core/keywords.ts";
import { ringLordSeat } from "./ring.ts";

// Rules: alep.turncoat-characters, alep.faq-505018, alep.faq-the-mirror-of-galadriel-the-one-ring (data/rules/entries.json); ledger lines 505043:B:2, 505044:A:2, 505044:B:2.
// The Ring-lord, a character that gains turncoat and The One Ring moving to Sauron.

const ring = definePrinted({ code: "505044", name: "The One Ring", type: "objective" });
const sauron = definePrinted({ code: "505057", name: "Sauron", type: "enemy", threat: 5, engagementCost: 50, attack: 8, defense: 8, health: 40 });
const stage = definePrinted({ code: "stage-1", name: "Stage", type: "quest", questPoints: 9 });
const cards = cardMap([hero("sam", "leadership", 8, 2), hero("pip", "lore", 8, 2), stage, ring, sauron]);
const ctx = { effects: [], cards };

function table(): ScenarioState {
  let state = blankScenario({ seatCount: 2, seed: 5, definition: fixtureDefinition(["stage-1"]) });
  state = spawn(state, "sam", { zone: "heroes", seat: 0 }).state;
  state = spawn(state, "pip", { zone: "heroes", seat: 1 }).state;
  state = spawn(state, "stage-1", { zone: "questStage" }, "B").state;
  return { ...state, mirror: { modules: {} } };
}
const idOf = (state: ScenarioState, code: string) => Object.values(state.cards).find((card) => card.code === code || card.code === `${code}~turned`)?.id ?? "";

describe("the Ring-lord and Give Me the Ring (505043:B:2)", () => {
  it("makes the controller of the flagged hero the Ring-lord player", () => {
    const state = table();
    const sam = idOf(state, "sam");
    const flagged = { ...state, modifiers: [...state.modifiers, { instanceId: sam, sourceId: sam, stat: "ringLord" as const, amount: 1, until: "endOfGame" as const }] };
    expect(ringLordSeat(state)).toBeNull();
    expect(ringLordSeat(flagged)).toBe(0);
  });

  it("keeps the character exhausted or ready through the turn (rr.ownership-and-control)", () => {
    let state = table();
    const sam = idOf(state, "sam");
    const pip = idOf(state, "pip");
    state = { ...state, cards: { ...state.cards, [sam]: { ...state.cards[sam]!, exhausted: true } } };
    const turn = (before: ScenarioState, id: string): ScenarioState => runInstruction({ ...before, modifiers: [...before.modifiers, { instanceId: id, sourceId: id, stat: "ringLord" as const, amount: 1, until: "endOfGame" as const }] }, { verb: "TurnCharacter", target: "ringLord" }, { seat: 0, sourceId: null }, ctx, []);
    expect(turn(state, sam).cards[sam]?.exhausted).toBe(true);
    expect(turn(state, pip).cards[pip]?.exhausted).toBe(false);
  });

  it("turns the Ring-lord into an enemy with Threat equal to its Willpower, engaged with its former controller, and puts the Ring on Sauron", () => {
    let state = table();
    const sam = idOf(state, "sam");
    state = { ...state, modifiers: [...state.modifiers, { instanceId: sam, sourceId: sam, stat: "ringLord" as const, amount: 1, until: "endOfGame" as const }] };
    const lord = spawn(state, "505057", { zone: "staging" });
    const onHero = spawn(lord.state, "505044", { zone: "attached" });
    state = attachTo(onHero.state, onHero.id, sam);
    const turned = runInstruction(state, { verb: "TurnCharacter", target: "ringLord" }, { seat: 0, sourceId: null }, ctx, []);
    const card = turned.cards[sam];
    expect(card?.code).toBe("sam~turned");
    expect(card?.zone).toBe("engaged");
    expect(card?.controller).toBe(0);
    expect(printedOf(cards, "sam~turned").type).toBe("enemy");
    expect(printedOf(cards, "sam~turned").threat).toBe(printedOf(cards, "sam").willpower);
    // A card has one instance of turncoat only.
    expect(runInstruction(turned, { verb: "TurnCharacter", target: "ringLord" }, { seat: 0, sourceId: null }, ctx, [])).toBe(turned);
    const moved = runInstruction(turned, { verb: "AttachRingToSauron" }, { seat: 0, sourceId: null }, ctx, []);
    expect(moved.cards[onHero.id]?.host).toBe(lord.id);
    expect(moved.cards[onHero.id]?.face).toBe("B");
    // The turned hero no longer lists the Ring it lost (the table stays sound).
    expect(moved.cards[sam]?.attachments).not.toContain(onHero.id);
    expect(moved.cards[lord.id]?.attachments).toContain(onHero.id);
  });

  it("goes back to its owner's discard pile under its own code when it leaves play (alep.faq-505018)", () => {
    let state = table();
    const sam = idOf(state, "sam");
    state = { ...state, modifiers: [...state.modifiers, { instanceId: sam, sourceId: sam, stat: "ringLord" as const, amount: 1, until: "endOfGame" as const }] };
    state = runInstruction(state, { verb: "TurnCharacter", target: "ringLord" }, { seat: 0, sourceId: null }, ctx, []);
    const gone = moveCard(state, sam, { zone: "encounterDiscard" });
    expect(gone.cards[sam]?.code).toBe("sam");
    expect(gone.cards[sam]?.zone).toBe("discard");
  });
});

describe("attack gains against the enemy with The One Ring (505044:B:2)", () => {
  it("caps one effect's gain at 5 Attack", () => {
    let state = table();
    const sam = idOf(state, "sam");
    const enemy = spawn(state, "505057", { zone: "staging" });
    state = enemy.state;
    const add = (amount: number) => ({ instanceId: sam, sourceId: sam, stat: "attack" as const, amount, until: "endOfGame" as const });
    state = { ...state, modifiers: [...state.modifiers, add(7), add(1), { instanceId: enemy.id, sourceId: enemy.id, stat: "attackGainCap5" as const, amount: 1, until: "endOfGame" as const }] };
    const capped = modifiedStat(state, state.cards[sam]!, "attack", cards, enemy.id);
    const uncapped = modifiedStat(state, state.cards[sam]!, "attack", cards, undefined);
    expect(uncapped - capped).toBe(2);
  });
});
