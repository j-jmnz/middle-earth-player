// Rules: rr.setup, rr.deckbuilding, rr.action, rr.damage, rr.exhausted, rr.search, rr.resource-match (data/rules/entries.json).
// The player cards of The Nine are Abroad (A Long-extended Party, fan-made: docs/brief.md, Fan-made content) with a record of their own, each printed line tested from the words on the card
// (data/printed/player-cards.json, read against the publisher's pictures): At the End of All Things 501053:A:1, A:2, A:3, B:1 and B:2.
import { beforeAll, describe, expect, it } from "vitest";

import type { Effect } from "../../catalog/boundary.ts";
import { deckRulesOf, heroLimit } from "../../catalog/deck-rules.ts";
import { deckSaveRefusal, type DeckSaveCard } from "../../catalog/deck-save.ts";
import { EFFECTS } from "../../effects/index.ts";
import { definePrinted, type PrintedCard } from "../../rules/core/printed.ts";
import type { ScenarioState } from "../../rules/core/state.ts";
import { updateCard } from "../../rules/core/state.ts";
import { spawn } from "../../rules/core/zones.ts";
import { fixtureDefinition } from "../../rules/core/test-fixture.ts";
import { legalIntents, reduce, startScenario, type ReduceContext } from "../../rules/engine/reduce.ts";
import { healBlocked } from "../../rules/families/burden/life.ts";
import { spheresOf } from "../../rules/families/costs/pay.ts";
import { mayGainResources } from "../../rules/families/misc/guards.ts";
import { modifiedStat } from "../../rules/core/keywords.ts";
import { starterBase } from "../../../test/scenarios/a-shadow-of-the-past/starter-scene.ts";
import { loadPrinted } from "../../../test/harness/catalog.ts";
import { lineSpec } from "../../../test/harness/line-spec.ts";
import { begin, send } from "../../../test/harness/scene.ts";

const CONTRACT = "501053";
const ARAGORN = "01001";
const LEGOLAS = "01005";
const GIMLI = "01004";
const FILLER = "filler";
const GEAR = "gear";

let cards: Map<string, PrintedCard>;

beforeAll(async () => {
  const starter = await starterBase();
  cards = new Map([...starter.cards, ...(await loadPrinted([CONTRACT, ARAGORN, LEGOLAS, GIMLI]))]);
  cards.set("stage", definePrinted({ code: "stage", name: "Stage", type: "quest", questPoints: 5 }));
  cards.set(FILLER, definePrinted({ code: FILLER, name: "Filler", type: "event", sphere: "leadership", cost: 0 }));
  cards.set(GEAR, definePrinted({ code: GEAR, name: "Gear", type: "attachment", sphere: "leadership", cost: 0 }));
});

// A game of the fixture quest as it starts: Aragorn and Legolas as the starting heroes, the contract in the deck and 30 other cards, the opening hand kept so that the Setup lines resolve.
function started(effects: readonly Effect[]): { state: ScenarioState; ctx: ReduceContext } {
  const ctx = { effects, cards };
  let state = startScenario({ seatCount: 1, seed: 4, threatModifier: 0, definition: fixtureDefinition(["stage"]), seats: [{ heroes: [ARAGORN, LEGOLAS], deck: [CONTRACT, ...Array.from({ length: 30 }, () => FILLER)] }], encounterDeck: [], questDeck: ["stage"] }, ctx);
  for (let guard = 0; guard < 6 && state.window?.kind === "mulligan"; guard += 1) {
    const kept = reduce(state, { type: "Keep" }, ctx);
    if (kept.ok) state = kept.state;
  }
  return { state, ctx };
}

const idOf = (state: ScenarioState, code: string, zone?: string): string => Object.values(state.cards).find((card) => card.code === code && (zone == null || card.zone === zone))?.id ?? "";
const statOf = (state: ScenarioState, ctx: ReduceContext, id: string, stat: "willpower" | "attack" | "defense" | "hitPoints"): number => modifiedStat(state, state.cards[id]!, stat, ctx.cards);
const triggers = (state: ScenarioState, ctx: ReduceContext): string[] => legalIntents(state, ctx).flatMap((intent) => (intent.type === "Trigger" ? [intent.effectId] : []));
const choices = (state: ScenarioState, ctx: ReduceContext): string[] => legalIntents(state, ctx).flatMap((intent) => (intent.type === "Choose" ? [intent.optionId] : []));

describe("At the End of All Things, side A line 1 (501053:A:1)", () => {
  const fact = (name: string, typeCode: string, sphereCode: string | null): DeckSaveCard => ({ name, typeCode, sphereCode, deckLimit: 3, deckLegal: true, traits: null });
  const facts = new Map<string, DeckSaveCard>([["h1", fact("One", "hero", "lore")], ["h2", fact("Two", "hero", "tactics")], ["h3", fact("Three", "hero", "spirit")], [CONTRACT, fact("At the End of All Things", "contract", "neutral")]]);
  for (let index = 0; index < 50; index += 1) facts.set(`e${index}`, fact(`Event ${index}`, "event", "lore"));
  const events = Array.from({ length: 50 }, (_, index) => ({ code: `e${index}`, count: 1 }));

  // "You can only choose 2 starting heroes.": two heroes are legal with the contract in the deck, three are not.
  lineSpec("501053:A:1", "At the End of All Things: a deck holds 2 starting heroes at most", (effects) => {
    const rules = deckRulesOf(effects, [CONTRACT]);
    expect(heroLimit(rules)).toBe(2);
    const saved = (heroes: string[]) => deckSaveRefusal(heroes, [...events, { code: CONTRACT, count: 1 }], facts, [], rules);
    expect(saved(["h1", "h2"])).toBeNull();
    expect(saved(["h1", "h2", "h3"])).toMatchObject({ rule: "At most 2 heroes." });
  });

  // "They each get +4 threat cost, +1 Willpower, +1 Attack, +1 Defense, +1 hit point": Aragorn (threat 12, 2/3/2/5) and Legolas (threat 9, 1/3/1/4) start at 12 + 9 + 8 = 29 and have one more of each stat.
  lineSpec("501053:A:1", "At the End of All Things: the starting heroes get +4 threat cost and +1 to each stat", (effects) => {
    const { state, ctx } = started(effects);
    const [aragorn, legolas] = [idOf(state, ARAGORN), idOf(state, LEGOLAS)];
    expect(state.seats[0]?.threat).toBe(12 + 9 + 8);
    expect([willpower(state, ctx, aragorn), statOf(state, ctx, aragorn, "attack"), statOf(state, ctx, aragorn, "defense"), statOf(state, ctx, aragorn, "hitPoints")]).toEqual([3, 4, 3, 6]);
    expect([statOf(state, ctx, legolas, "willpower"), statOf(state, ctx, legolas, "attack"), statOf(state, ctx, legolas, "defense"), statOf(state, ctx, legolas, "hitPoints")]).toEqual([2, 4, 2, 5]);
  });

  // A hero that is not a starting hero (Gimli, put into play later) gets none of it.
  lineSpec("501053:A:1", "At the End of All Things: a hero that is no starting hero gets nothing", (effects) => {
    const { state, ctx } = started(effects);
    const spawned = spawn(state, GIMLI, { zone: "heroes", seat: 0 });
    expect([statOf(spawned.state, ctx, spawned.id, "willpower"), statOf(spawned.state, ctx, spawned.id, "hitPoints")]).toEqual([2, 5]);
    expect(statOf(spawned.state, ctx, idOf(state, ARAGORN), "willpower")).toBe(3);
  });

  // "...and they each gain a resource icon matching the other hero's printed sphere.": Aragorn (Leadership) gains Tactics and Legolas (Tactics) gains Leadership.
  lineSpec("501053:A:1", "At the End of All Things: each starting hero gains the other's printed sphere icon", (effects) => {
    const { state, ctx } = started(effects);
    const [aragorn, legolas] = [idOf(state, ARAGORN), idOf(state, LEGOLAS)];
    expect(spheresOf(state, aragorn, "leadership", ctx).sort()).toEqual(["leadership", "tactics"]);
    expect(spheresOf(state, legolas, "tactics", ctx).sort()).toEqual(["leadership", "tactics"]);
  });

  // "They cannot gain resources from attachment card effects, and they cannot be healed.": an attachment's effect gives Aragorn nothing and another card's effect does; side A heals no damage.
  lineSpec("501053:A:1", "At the End of All Things: no resources from attachment effects and no healing", (effects) => {
    const { state, ctx } = started(effects);
    const aragorn = idOf(state, ARAGORN);
    const gear = spawn(state, GEAR, { zone: "play", seat: 0 });
    expect(mayGainResources(gear.state, aragorn, gear.id, ctx)).toBe(false);
    expect(mayGainResources(gear.state, aragorn, idOf(state, CONTRACT), ctx)).toBe(true);
    expect(healBlocked(state, aragorn)).toBe(true);
  });

  // A hero that is no starting hero gains resources from an attachment and can be healed.
  it("501053:A:1 At the End of All Things: another hero gains resources from attachments and is healed", () => {
    const { state, ctx } = started(EFFECTS);
    const spawned = spawn(state, GIMLI, { zone: "heroes", seat: 0 });
    const gear = spawn(spawned.state, GEAR, { zone: "play", seat: 0 });
    expect(mayGainResources(gear.state, spawned.id, gear.id, ctx)).toBe(true);
    expect(healBlocked(gear.state, spawned.id)).toBe(false);
  });
});

const willpower = (state: ScenarioState, ctx: ReduceContext, id: string): number => statOf(state, ctx, id, "willpower");

describe("At the End of All Things, side A actions (501053:A:2, A:3)", () => {
  // "Action: Exhaust At the End of All Things to deal 1 damage to one of your starting heroes and ready your other starting hero.": Legolas is exhausted; Aragorn is chosen, takes 1 damage, and Legolas readies; the contract is exhausted.
  lineSpec("501053:A:2", "At the End of All Things: exhaust it to damage one starting hero and ready the other", (effects) => {
    const { state: dealt, ctx } = started(effects);
    const [aragorn, legolas, contract] = [idOf(dealt, ARAGORN), idOf(dealt, LEGOLAS), idOf(dealt, CONTRACT)];
    const state = updateCard(dealt, legolas, { exhausted: true });
    expect(triggers(state, ctx)).toContain("501053:action:1");
    let run = send(begin(state), { type: "Trigger", cardId: contract, effectId: "501053:action:1" }, ctx);
    expect(choices(run.state, ctx).sort()).toEqual([aragorn, legolas].sort());
    run = send(run, { type: "Choose", optionId: aragorn }, ctx);
    expect(run.state.cards[aragorn]?.damage).toBe(1);
    expect(run.state.cards[legolas]?.exhausted).toBe(false);
    expect(run.state.cards[contract]?.exhausted).toBe(true);
  });

  // "You cannot trigger this effect during the first 3 rounds.": the flip is offered from round 4 on, not in round 1, 2 or 3.
  lineSpec("501053:A:3", "At the End of All Things: it flips from round 4 on, not before", (effects) => {
    const { state, ctx } = started(effects);
    for (const round of [1, 2, 3]) expect(triggers({ ...state, round }, ctx)).not.toContain("501053:action:2");
    expect(triggers({ ...state, round: 4 }, ctx)).toContain("501053:action:2");
  });
});

describe("At the End of All Things, side B (501053:B:1, B:2)", () => {
  const flipped = (effects: readonly Effect[]) => {
    const { state: dealt, ctx } = started(effects);
    const contract = idOf(dealt, CONTRACT);
    const hurt = updateCard({ ...dealt, round: 4 }, idOf(dealt, ARAGORN), { damage: 2 });
    return { dealt: hurt, ctx, contract, run: send(begin(hurt), { type: "Trigger", cardId: contract, effectId: "501053:action:2" }, ctx) };
  };

  // "Forced: When this card flips to this side, add 3 resources to each of your starting heroes' pools. Search your deck for 2 cards and add them to your hand. Shuffle your deck.": each starting hero has 3 more
  // resources, two cards of the deck (chosen) are in the hand and the deck is two cards shorter.
  lineSpec("501053:B:2", "At the End of All Things: flipping gives each starting hero 3 resources and searches for 2 cards", (effects) => {
    const { dealt, ctx, contract, run: flip } = flipped(effects);
    const [aragorn, legolas] = [idOf(dealt, ARAGORN), idOf(dealt, LEGOLAS)];
    expect(flip.state.cards[contract]?.face).toBe("B");
    expect([flip.state.cards[aragorn]?.resources, flip.state.cards[legolas]?.resources]).toEqual([(dealt.cards[aragorn]?.resources ?? 0) + 3, (dealt.cards[legolas]?.resources ?? 0) + 3]);
    let run = flip;
    // "Search your deck for 2 cards" is exact: the player cannot stop before the second.
    expect(choices(run.state, ctx)).not.toContain("done");
    for (let guard = 0; guard < 4 && run.state.window?.kind === "choose"; guard += 1) run = send(run, { type: "Choose", optionId: choices(run.state, ctx)[0] ?? "" }, ctx);
    expect(run.state.seats[0]?.hand.length).toBe(dealt.seats[0]!.hand.length + 2);
    expect(run.state.seats[0]?.deck.length).toBe(dealt.seats[0]!.deck.length - 2);
  });

  // Side B keeps the bonuses and no longer bars healing: Aragorn's stats and threat cost stand, and the healing bar is gone.
  lineSpec("501053:B:1", "At the End of All Things: side B keeps the bonuses and the heroes can be healed", (effects) => {
    const { dealt, ctx, run: flip } = flipped(effects);
    const aragorn = idOf(dealt, ARAGORN);
    expect(healBlocked(dealt, aragorn)).toBe(true);
    expect(healBlocked(flip.state, aragorn)).toBe(false);
    expect(statOf(flip.state, ctx, aragorn, "attack")).toBe(4);
    expect(spheresOf(flip.state, aragorn, "leadership", ctx).sort()).toEqual(["leadership", "tactics"]);
  });

  it("501053:B:1 side B: an attachment still gives the starting heroes no resources", () => {
    const { ctx, run: flip } = flipped(EFFECTS);
    const gear = spawn(flip.state, GEAR, { zone: "play", seat: 0 });
    expect(mayGainResources(gear.state, idOf(flip.state, ARAGORN), gear.id, ctx)).toBe(false);
  });
});
