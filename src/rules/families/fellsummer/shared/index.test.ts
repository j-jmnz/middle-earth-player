import { describe, expect, it } from "vitest";

import type { Effect, Instruction } from "../../../../catalog/boundary.ts";
import { destroyAndAnnounce } from "../../../core/destroy.ts";
import { DECKS, joinPile, shufflePile } from "../../../core/piles.ts";
import { definePrinted, printedOf, type PrintedCard } from "../../../core/printed.ts";
import { blankScenario, updateCard, withSeat, type ScenarioState } from "../../../core/state.ts";
import { cardMap, fixtureDefinition, hero } from "../../../core/test-fixture.ts";
import { attachTo, moveCard, spawn } from "../../../core/zones.ts";
import { settle } from "../../../engine/machine.ts";
import { pushEffectFrame } from "../../../interpret/effect-frames.ts";
import { runInstruction, type ReduceContext } from "../../../interpret/interpret.ts";
import type { EngineStep } from "../../../core/intents.ts";
import { applyChoice } from "../../../windows/choices.ts";
import { engageWith } from "../../../quest/quest.ts";

// Rules: alep.last-gasp, alep.turncoat-characters, alep.faq-turncoat-objective-allies, alep.wolf-deck, alep.river-deck (data/rules/entries.json); stand-in cards, with the text of 307040 to 307043 and of Pack Matriarch.

const enemy = (code: string, traits: string[] = []) => definePrinted({ code, name: code, type: "enemy", traits, threat: 1, engagementCost: 50, attack: 1, defense: 0, health: 1 });
const priestess = enemy("priestess", ["Wolf-cult"]);
const harbinger = enemy("harbinger", ["Wolf-cult"]);
const wolf = enemy("wolf", ["Wolf"]);
const matriarch = enemy("matriarch", ["Wolf"]);
const orc = enemy("orc");
const stage = definePrinted({ code: "stage", name: "Stage", type: "quest", questPoints: 9 });
const ally = definePrinted({ code: "ally", name: "Ally", type: "ally", sphere: "leadership", willpower: 2, attack: 1, defense: 1, health: 2 });
const friend = definePrinted({ code: "friend", name: "Friend", type: "objective", willpower: 1, attack: 1, defense: 1, health: 2 });
const gear = definePrinted({ code: "gear", name: "Gear", type: "attachment" });
const printed: PrintedCard[] = [priestess, harbinger, wolf, matriarch, orc, stage, ally, friend, gear, hero("sam", "leadership", 8, 2), hero("pip", "lore", 8, 2), hero("mer", "lore", 8, 2)];
const cards = cardMap(printed);

const gasp = (cardCode: string, amount: number): Effect => ({ id: `${cardCode}:forced:1`, cardCode, lines: [`${cardCode}:A:1`], timing: "forced", trigger: "lastGasp", subject: "self", instructions: [{ verb: "RaiseThreat", amount, who: "actor" }] });
const granted: Effect = { id: "matriarch:forced:1", cardCode: "matriarch", lines: ["matriarch:A:1"], timing: "forced", trigger: "lastGasp", subject: { type: "enemy", control: "any", trait: "Wolf", notSource: true }, instructions: [{ verb: "RaiseThreat", amount: 5, who: "actor" }] };
const ctx: ReduceContext = { effects: [gasp("priestess", 2), gasp("harbinger", 3), granted], cards };

function table(): ScenarioState {
  let state: ScenarioState = { ...blankScenario({ seatCount: 2, seed: 5, definition: fixtureDefinition(["stage"]) }), mode: "stopped", phase: "Quest", boundaryPhase: "Quest" };
  state = spawn(state, "sam", { zone: "heroes", seat: 0 }).state;
  state = spawn(state, "pip", { zone: "heroes", seat: 1 }).state;
  state = spawn(state, "mer", { zone: "heroes", seat: 1 }).state;
  return spawn(state, "stage", { zone: "questStage" }, "B").state;
}
const threat = (state: ScenarioState) => state.seats.map((seat) => seat.threat);
function put(state: ScenarioState, code: string, seat: number | null): { state: ScenarioState; id: string } {
  const made = spawn(state, code, { zone: "staging" });
  return { id: made.id, state: seat == null ? made.state : engageWith(made.state, seat, made.id, []) };
}
const destroy = (state: ScenarioState, id: string): ScenarioState => {
  const card = state.cards[id];
  if (!card) return state;
  const steps: EngineStep[] = [];
  return settle(destroyAndAnnounce(state, card, printedOf(cards, card.code), cards, steps), ctx, steps);
};
const run = (state: ScenarioState, instructions: Instruction[], seat = 0, sourceId: string | null = null): ScenarioState => {
  const steps: EngineStep[] = [];
  return settle(pushEffectFrame(state, { frame: "forced", sourceId, actor: seat, peril: false, effectId: "test", instructions, cancel: null, blockCancel: null }, steps), ctx, steps);
};

describe("Last Gasp (alep.last-gasp)", () => {
  it("is resolved by the player engaged with the destroyed enemy", () => {
    const made = put(table(), "priestess", 1);
    expect(threat(destroy(made.state, made.id))).toEqual([0, 2]);
  });

  it("is resolved by the first player for an enemy destroyed in the staging area, whoever revealed it", () => {
    const made = put(table(), "priestess", null);
    const revealed = updateCard(made.state, made.id, { controller: 1 });
    expect(threat(destroy(revealed, made.id))).toEqual([2, 0]);
  });

  it("is heard by a card that gives it to other Wolf enemies, and not by that card about itself", () => {
    const first = put(put(table(), "matriarch", 0).state, "wolf", 1);
    expect(threat(destroy(first.state, first.id))).toEqual([0, 5]);
    const own = put(table(), "matriarch", 1);
    expect(threat(destroy(own.state, own.id))).toEqual([0, 0]);
  });

  it("is triggered on living enemies, each by its own player, and says whether any was", () => {
    const one = put(table(), "priestess", 1);
    const two = put(one.state, "harbinger", 0);
    const each: Instruction = { verb: "TriggerLastGasp", each: { type: "enemy", control: "any", trait: "Wolf-cult" } };
    const surge: Instruction = { verb: "RaiseThreat", amount: 10, who: "actor", when: { kind: "not", condition: { kind: "optionTaken", id: "lastGasp" } } };
    const done = run(two.state, [each, surge]);
    expect(threat(done)).toEqual([3, 2]);
    expect(done.cards[one.id]?.zone).toBe("engaged");
    expect(threat(run(put(table(), "orc", 0).state, [each, surge]))).toEqual([10, 0]);
  });

  it("is triggered for a discarded card by the acting player, who chooses among several", () => {
    let state = table();
    for (const code of ["priestess", "harbinger", "orc"]) state = spawn(state, code, { zone: "encounterDeck" }).state;
    const asked = run(state, [{ verb: "DiscardForLastGasp", count: 3 }], 1);
    expect(asked.encounterDiscard).toHaveLength(3);
    expect(asked.window?.kind).toBe("choose");
    const options = asked.window?.kind === "choose" ? asked.window.options : [];
    expect(options.map((id) => asked.cards[id]?.code).sort()).toEqual(["harbinger", "priestess"]);
    const picked = options.find((id) => asked.cards[id]?.code === "harbinger") ?? "";
    expect(threat(settle(applyChoice(asked, picked), ctx, []))).toEqual([0, 3]);
    let lone = table();
    for (const code of ["orc", "priestess"]) lone = spawn(lone, code, { zone: "encounterDeck" }).state;
    expect(threat(run(lone, [{ verb: "DiscardForLastGasp", count: 2 }]))).toEqual([2, 0]);
  });
});

describe("a printed character with turncoat (alep.turncoat-characters)", () => {
  const turn = (state: ScenarioState, id: string) => runInstruction({ ...state, stack: [] }, { verb: "TurnCharacter", target: "ringLord" }, { seat: 0, sourceId: null }, ctx, []) ?? state;
  const flag = (state: ScenarioState, id: string): ScenarioState => ({ ...state, modifiers: [...state.modifiers, { instanceId: id, sourceId: id, stat: "ringLord", amount: 1, until: "endOfGame" }] });
  const inPlay = (code: string) => {
    const made = spawn(table(), code, { zone: "play", seat: 0 });
    const attached = spawn(made.state, "gear", { zone: "attached" });
    return { id: made.id, gear: attached.id, state: attachTo(updateCard(attached.state, attached.id, { controller: 0 }), attached.id, made.id) };
  };

  it("discards its attribute tokens, and loses turncoat back into its owner's play area with its attachments", () => {
    const made = inPlay("ally");
    let state = runInstruction(made.state, { verb: "PlaceAttributeToken", stat: "willpower" }, { seat: 0, sourceId: made.id }, ctx, []) ?? made.state;
    state = turn(flag(state, made.id), made.id);
    expect(state.cards[made.id]?.code).toBe("ally~turned");
    expect(state.modifiers.some((one) => one.stat === "tokenWillpower" || one.stat === "willpower")).toBe(false);
    expect(state.cards[made.gear]?.controller).toBeNull();
    const back = run(state, [{ verb: "Pick", pick: { type: "enemy", control: "any", names: ["Ally"] } }, { verb: "LoseTurncoat", of: "picked" }]);
    expect(back.cards[made.id]).toMatchObject({ code: "ally", zone: "play", controller: 0 });
    expect(back.cards[made.gear]?.controller).toBe(0);
  });

  it("sends its attachments to their owner's discard pile when it is destroyed", () => {
    const made = inPlay("ally");
    const gone = destroy(turn(flag(made.state, made.id), made.id), made.id);
    expect(gone.seats[0]?.discard).toEqual(expect.arrayContaining([made.id, made.gear]));
    expect(gone.cards[made.id]?.code).toBe("ally");
  });

  it("removes an objective-ally from the game when it leaves play", () => {
    const made = inPlay("friend");
    const gone = destroy(turn(flag(made.state, made.id), made.id), made.id);
    expect(gone.cards[made.id]?.zone).toBe("removed");
  });

  it("eliminates the player whose last hero turns", () => {
    const state = table();
    const sam = Object.values(state.cards).find((card) => card.code === "sam")?.id ?? "";
    expect(turn(flag(state, sam), sam).seats[0]?.eliminated).toBe(true);
  });

  it("goes to an eliminated owner's discard pile when it loses turncoat (alep.faq-turncoat-eliminated-owner)", () => {
    const made = inPlay("ally");
    let state = turn(flag(made.state, made.id), made.id);
    state = withSeat(state, 0, { ...state.seats[0]!, eliminated: true });
    const gone = runInstruction(state, { verb: "LoseTurncoat", of: "self" }, { seat: 1, sourceId: made.id }, ctx, []);
    expect(gone?.cards[made.id]).toMatchObject({ code: "ally", zone: "discard" });
  });
});

describe("the decks with a discard pile of their own (alep.wolf-deck, alep.river-deck)", () => {
  it("shuffles the discard pile back into an empty Wolf deck at once", () => {
    let state = table();
    const made = spawn(state, "wolf", { zone: "setAside" });
    state = joinPile(moveCard(made.state, made.id, { zone: "wolfDiscard" }), "wolfDiscard", made.id);
    state = shufflePile({ ...state, piles: { ...state.piles, wolfDeck: [] } }, DECKS.wolf.deck);
    const settled = settle(state, ctx, []);
    expect(settled.piles?.wolfDeck).toEqual([made.id]);
    expect(settled.piles?.wolfDiscard).toEqual([]);
  });

  it("sends a discarded River card to the River discard pile and an explored one to the victory display", () => {
    const made = spawn(table(), "orc", { zone: "riverDeck" });
    const state = updateCard(moveCard(made.state, made.id, { zone: "staging" }), made.id, { deck: "river" });
    expect(moveCard(state, made.id, { zone: "encounterDiscard" }).cards[made.id]?.zone).toBe("riverDiscard");
    expect(moveCard(state, made.id, { zone: "victory" }).cards[made.id]?.zone).toBe("victory");
  });
});

describe("an additional attack with no shadow card (faq.additional-attacks)", () => {
  it("discards the shadow cards of the earlier attack and deals none, so the new attack cannot start itself again", () => {
    const made = put(table(), "wolf", 0);
    let state = spawn(made.state, "orc", { zone: "encounterDeck" }).state;
    const dealt = spawn(state, "orc", { zone: "setAside" });
    state = moveCard(dealt.state, dealt.id, { zone: "shadow", enemyId: made.id });
    state = updateCard(state, made.id, { shadowId: dealt.id });
    const after = run(state, [{ verb: "ImmediateAttack", shadow: false }], 0, made.id);
    expect(after.cards[dealt.id]?.zone).toBe("encounterDiscard");
    expect(after.cards[made.id]?.shadowId ?? null).toBeNull();
    expect(after.encounterDeck).toHaveLength(1);
    expect(after.pendingAttack?.enemyId).toBe(made.id);
  });
});
