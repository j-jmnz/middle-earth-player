// Rules: mec109.archery, rr.cannot (data/rules/entries.json); rulings 3.088, 3.132 and 3.326. No character is assigned more of a divided total than the hit points it has left.
// The moments are built on the table of The Drúadan Forest: the stand-in heroes have 6 hit points, the stand-in ally 2.
import { describe, expect, it } from "vitest";

import { updateCard, type ScenarioState } from "../core/state.ts";
import { legalIntents, reduce } from "../engine/reduce.ts";
import { idsOf, send, type LayoutTable } from "../../../test/harness/scene-kit.ts";
import { CODES, run, table } from "../../../test/scenarios/the-druadan-forest/table.ts";

const ARCHER = CODES.elite;

const archery = (made: LayoutTable, total: number, damage: Readonly<Record<string, number>>): ScenarioState =>
  Object.entries(damage).reduce((state, [id, amount]) => updateCard(state, id, { damage: amount }), { ...made.state, window: { kind: "archery", total } } as ScenarioState);
const due = (made: LayoutTable, state: ScenarioState) => legalIntents(state, made.ctx).find((intent) => intent.type === "Distribute");
const refused = (made: LayoutTable, state: ScenarioState, assignments: { cardId: string; amount: number }[]): string | null => {
  const result = reduce(state, { type: "Distribute", assignments }, made.ctx);
  return result.ok ? null : result.reason;
};

describe("mec109.archery: no over-assignment (rulings 3.088 and 3.326)", () => {
  const made = table({ staging: [ARCHER] });
  const [low, other] = made.state.seats[0]!.heroes as [string, string];

  it("3.088 refuses all 9 damage on a hero with 1 hit point left, and takes it when the rest goes on the other hero", () => {
    const state = archery(made, 9, { [low]: 5 });
    expect(due(made, state)).toEqual({ type: "Distribute", total: 7 });
    expect(refused(made, state, [{ cardId: low, amount: 9 }])).toBe("A character cannot be assigned more archery damage than it has hit points left");
    expect(refused(made, archery(made, 5, { [low]: 5 }), [{ cardId: low, amount: 5 }])).not.toBeNull();
    expect(refused(made, archery(made, 5, { [low]: 5 }), [{ cardId: low, amount: 1 }, { cardId: other, amount: 4 }])).toBeNull();
  });

  it("3.326 asks for no more than the hit points left among the characters, and the rest is lost", () => {
    const state = archery(made, 9, { [low]: 5, [other]: 4 });
    expect(due(made, state)).toEqual({ type: "Distribute", total: 3 });
    const done = send({ state, steps: [] }, { type: "Distribute", assignments: [{ cardId: low, amount: 1 }, { cardId: other, amount: 2 }] }, made.ctx).state;
    expect(done.window?.kind).not.toBe("archery");
    expect([done.cards[low]?.zone, done.cards[other]?.zone]).toEqual(["discard", "discard"]);
  });

  it("rr.cannot: a character that takes no damage is not listed and leaves the total", () => {
    const state: ScenarioState = { ...archery(made, 9, {}), modifiers: [{ instanceId: low, sourceId: low, stat: "cannotTakeDamage", amount: 1, until: "endOfRound" }] };
    expect(due(made, state)).toEqual({ type: "Distribute", total: 6 });
    expect(refused(made, state, [{ cardId: low, amount: 1 }, { cardId: other, amount: 5 }])).toBe("That character cannot take archery damage");
  });

  const TO_ALLIES = { instanceId: "table", sourceId: "table", stat: "archeryToAllies", amount: 1, until: "endOfRound" } as const;
  const shield = (id: string) => ({ instanceId: id, sourceId: id, stat: "damageShield", amount: 1, until: "endOfRound" }) as const;

  it("3.088 places nothing until the whole total is divided, so a cancel on the ally sends nothing back and loses nothing for the heroes (12166:A:2)", () => {
    const flagged = table({ staging: [ARCHER], play: ["ally"] });
    const [ally] = idsOf(flagged.state, "ally") as [string];
    const [hero] = flagged.state.seats[0]!.heroes as [string];
    const state: ScenarioState = { ...archery(flagged, 5, {}), modifiers: [TO_ALLIES, shield(ally)] };
    const first = send({ state, steps: [] }, { type: "Distribute", assignments: [{ cardId: ally, amount: 2 }] }, flagged.ctx).state;
    expect(first.window).toEqual({ kind: "archery", total: 3, assigned: [{ cardId: ally, amount: 2 }] });
    expect(first.cards[ally]?.damage).toBe(0);
    // A game saved between the two assignments goes on from there, and the ally has no room for more.
    const loaded = JSON.parse(JSON.stringify(first)) as ScenarioState;
    expect(refused(flagged, loaded, [{ cardId: ally, amount: 1 }, { cardId: hero, amount: 2 }])).toBe("That character cannot take archery damage");
    const done = send({ state: loaded, steps: [] }, { type: "Distribute", assignments: [{ cardId: hero, amount: 3 }] }, flagged.ctx).state;
    expect(done.window?.kind).not.toBe("archery");
    expect([done.cards[ally]?.damage, done.cards[hero]?.damage]).toEqual([1, 3]);
  });

  it("3.088 a cancel on a single assignment takes its damage off and asks for nothing again", () => {
    const state: ScenarioState = { ...archery(made, 5, {}), modifiers: [shield(low)] };
    const done = send({ state, steps: [] }, { type: "Distribute", assignments: [{ cardId: low, amount: 2 }, { cardId: other, amount: 3 }] }, made.ctx).state;
    expect(done.window?.kind).not.toBe("archery");
    expect([done.cards[low]?.damage, done.cards[other]?.damage]).toEqual([1, 3]);
  });

  it("143058:A:2 with the allies full the rest is assigned to the heroes", () => {
    const flagged = table({ staging: [ARCHER], play: ["ally"] });
    const [ally] = idsOf(flagged.state, "ally") as [string];
    const state: ScenarioState = { ...archery(flagged, 5, {}), modifiers: [{ instanceId: "table", sourceId: "table", stat: "archeryToAllies", amount: 1, until: "endOfRound" }] };
    expect(due(flagged, state)).toEqual({ type: "Distribute", total: 2 });
    const after = send({ state, steps: [] }, { type: "Distribute", assignments: [{ cardId: ally, amount: 2 }] }, flagged.ctx).state;
    expect(after.window).toEqual({ kind: "archery", total: 3, assigned: [{ cardId: ally, amount: 2 }] });
    expect(due(flagged, after)).toEqual({ type: "Distribute", total: 3 });
  });
});

describe("ruling 3.132: a total divided point by point", () => {
  it("3.132 does not offer a character with no hit point left, and loses the rest when none has one", () => {
    const made = table({ staging: [ARCHER] });
    const [low, other] = made.state.seats[0]!.heroes as [string, string];
    // A lethal wound held while it may still be canceled leaves the character in play (rr.cancel).
    const held = updateCard(made.state, low, { damage: 6 });
    // One point of the division: with a second character able to take it, the player is not asked and it goes there.
    const assign = { verb: "AssignDamage", amount: 1, left: 1, pick: { type: "character", control: "you" } } as const;
    const one = run(made, updateCard(held, other, { damage: 4 }), assign);
    expect([one.cards[low]?.damage, one.cards[other]?.damage]).toEqual([6, 5]);
    const none = run(made, updateCard(held, other, { damage: 6 }), assign);
    expect([none.cards[low]?.damage, none.cards[other]?.damage]).toEqual([6, 6]);
  });
});
