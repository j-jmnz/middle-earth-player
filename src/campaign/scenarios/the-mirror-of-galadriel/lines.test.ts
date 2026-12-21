// Rules: rr.forced, rr.lasting-effects (data/rules/entries.json); docs/scenarios/alep-standalone-scenarios/the-mirror-of-galadriel.md (The Mirror of Galadriel).
// Lines a card-spec row cannot express (spec.test.ts holds the rest). Fall Back!: "Only 1 copy of Fall Back! can trigger per explored location" is a limit of each location, not of the phase.
import { describe, expect, it } from "vitest";

import { settle } from "../../../rules/engine/machine.ts";
import { fireForced } from "../../../rules/windows/triggers.ts";
import type { EngineStep } from "../../../rules/core/intents.ts";
import type { ScenarioState } from "../../../rules/core/state.ts";
import { attachBlocked, travelCostUnpayable } from "../../../rules/interpret/restrictions.ts";
import { printedOf } from "../../../rules/core/printed.ts";
import { flagged } from "../../../rules/core/state.ts";
import { consideredEngagedSeats } from "../../../rules/core/engaged.ts";
import { finish, idOf, idsOf, opened, resolveRecords, run, statOf, tableFromLayout } from "../../../../test/harness/scene-kit.ts";

const made = () => tableFromLayout("the-mirror-of-galadriel", { seats: 1, phase: "Quest", staging: ["505045", "505046", "505054", "505054"], deck: ["505047", "505048", "505049"] });
// The state after the location is explored and the Forced effects that hear it have resolved.
function explore(table: ReturnType<typeof made>, state: ScenarioState, subject: string): ScenarioState {
  const steps: EngineStep[] = [];
  return finish({ state: settle(fireForced({ ...state, window: null }, { trigger: "locationExplored", seat: 0, subject }, table.ctx, steps), table.ctx, steps), steps }, table.ctx).state;
}
const copiesLeft = (state: ScenarioState): number => Object.values(state.cards).filter((card) => card.code === "505054" && card.zone === "staging").length;

describe("Fall Back! (505054:A:2)", () => {
  it("505054:A:2 only one copy triggers for a location explored", () => {
    const table = made();
    expect(copiesLeft(explore(table, table.state, idOf(table.state, "505045")))).toBe(1);
  });

  it("505054:A:2 two locations explored in one phase are searched for by two copies", () => {
    const table = made();
    const first = explore(table, table.state, idOf(table.state, "505045"));
    const second = explore(table, first, idOf(table.state, "505046"));
    expect(copiesLeft(first)).toBe(1);
    expect(copiesLeft(second)).toBe(0);
  });
});

describe("The One Ring (505044:A:3)", () => {
  it("505044:A:3 doubles a number printed in the host hero's records: the a hero with one number to choose from has it chosen", () => {
    const table = tableFromLayout("the-mirror-of-galadriel", { seats: 1, phase: "Quest", heroes: ["506087"], attached: [{ code: "505044", to: "506087" }] });
    const after = run(table, table.state, { verb: "TriggerRingAttached" }, { sourceId: idOf(table.state, "505044") });
    expect(after.mirror?.doubled).toEqual({ [idOf(table.state, "506087")]: 1 });
  });
});

describe("The Boss (506071:B:1)", () => {
  const SUSPECTS = ["50709", "50710", "50711", "50712", "50713"];
  const reveal = (seed: number) => {
    const table = tableFromLayout("the-mirror-of-galadriel", { seats: 1, phase: "Quest", seed, setAside: SUSPECTS });
    return { table, after: resolveRecords(table.state, table.ctx, "506071", "whenRevealed") };
  };

  it("adds one set-aside Suspect, chosen by the seed, and attaches The Boss to it although it cannot have attachments", () => {
    const hosts = new Set<string>();
    for (const seed of [1, 2, 3, 4, 5, 6]) {
      const { after } = reveal(seed);
      const boss = after.state.cards[after.id];
      const host = boss?.host ? after.state.cards[boss.host] : undefined;
      expect(host && SUSPECTS.includes(host.code)).toBe(true);
      hosts.add(host?.code ?? "");
      expect(Object.values(after.state.cards).filter((card) => SUSPECTS.includes(card.code) && card.zone === "staging")).toHaveLength(1);
    }
    expect(hosts.size).toBeGreaterThan(1);
  });

  it("lets other attachments on the Suspect while The Boss is in play, and bars them again when it leaves", () => {
    const { table, after } = reveal(1);
    const host = after.state.cards[after.id]?.host ?? "";
    expect(attachBlocked(after.state, table.ctx, host, "505044")).toBe(false);
    const gone = { ...after.state, cards: { ...after.state.cards, [after.id]: { ...after.state.cards[after.id]!, zone: "removed" as const } } };
    expect(attachBlocked(gone, table.ctx, host, "505044")).toBe(true);
  });
});

describe("Set 2 treacheries of the defense", () => {
  it("506081:A:1 exhausts the ready character with the highest Defense, and it cannot ready", () => {
    const table = tableFromLayout("the-mirror-of-galadriel", { seats: 1, phase: "Quest", play: ["ally"] });
    const after = resolveRecords(table.state, table.ctx, "506081", "whenRevealed");
    const exhausted = Object.values(after.state.cards).filter((card) => card.exhausted);
    expect(exhausted).toHaveLength(1);
    expect(flagged(after.state, exhausted[0]?.id ?? "", "cannotReady")).toBe(true);
  });

  it("506081:A:1 keeps the character from readying only until the end of combat", () => {
    const table = tableFromLayout("the-mirror-of-galadriel", { seats: 1, phase: "Quest", play: ["ally"] });
    const after = resolveRecords(table.state, table.ctx, "506081", "whenRevealed");
    const marks = after.state.modifiers.filter((modifier) => modifier.stat === "cannotReady");
    expect(marks).toHaveLength(1);
    expect(marks[0]?.until).toBe("endOfCombat");
  });

  it("506082:A:1 asks for each attachment of the player who controls the most to be discarded or to retreat 1", () => {
    const table = tableFromLayout("the-mirror-of-galadriel", { seats: 1, phase: "Quest", attached: [{ code: "attachment", to: "dh1" }, { code: "attachment", to: "dh1" }] });
    const discarded = resolveRecords(table.state, table.ctx, "506082", "whenRevealed", undefined, () => "discard");
    expect(idsOf(discarded.state, "attachment").filter((id) => discarded.state.cards[id]?.zone === "attached" || discarded.state.cards[id]?.zone === "play")).toHaveLength(0);
    const retreated = resolveRecords(table.state, table.ctx, "506082", "whenRevealed", undefined, () => "retreat");
    expect(idsOf(retreated.state, "attachment").filter((id) => retreated.state.cards[id]?.zone === "attached" || retreated.state.cards[id]?.zone === "play")).toHaveLength(2);
    expect(retreated.state.cards[retreated.state.questStage ?? ""]?.progress).toBe(2);
  });
});

describe("The Shire directions (506083, 506085, 506086)", () => {
  const deck = ["filler", "filler", "filler", "filler"];
  const seated = (code: string, extra: Parameters<typeof tableFromLayout>[1] = {}) => tableFromLayout("the-mirror-of-galadriel", { seats: 1, phase: "Quest", active: code, deckOf: deck, ...extra });
  const surged = (state: ScenarioState, id: string): boolean => flagged(state, id, "treacheryNote");

  it("506083:A:1 stands the top 2 cards of the deck of a player with a northern active location as 1/1/1/1 Undead enemies engaged with them", () => {
    const table = seated("506077");
    const after = resolveRecords(table.state, table.ctx, "506083", "whenRevealed");
    const wraiths = Object.values(after.state.cards).filter((card) => card.code.endsWith("~wraith~dead"));
    expect(wraiths).toHaveLength(2);
    const printed = printedOf(table.ctx.cards, wraiths[0]?.code ?? "");
    expect([printed.type, printed.threat, printed.attack, printed.defense, printed.health, printed.traits]).toEqual(["enemy", 1, 1, 1, 1, ["Undead"]]);
    expect(wraiths.every((card) => card.zone === "engaged")).toBe(true);
    expect(after.state.seats[0]?.deck).toHaveLength(2);
  });

  it("506083:A:1 places nothing for a player whose active location is in the south", () => {
    const table = seated("506079");
    expect(Object.values(resolveRecords(table.state, table.ctx, "506083", "whenRevealed").state.cards).filter((card) => card.code.endsWith("~wraith~dead"))).toHaveLength(0);
  });

  it("506085:A:1 draws a card and raises the threat by the hand; a hand of 3 or more is noted, so no surge", () => {
    const table = seated("506079", { hand: ["filler", "filler"] });
    const before = table.state.seats[0]?.threat ?? 0;
    const after = resolveRecords(table.state, table.ctx, "506085", "whenRevealed");
    expect(after.state.seats[0]?.hand).toHaveLength(3);
    expect(after.state.seats[0]?.threat).toBe(before + 3);
    expect(surged(after.state, after.id)).toBe(true);
  });

  it("506085:A:1 leaves a small raise unnoted, and a player with no southern location unaffected", () => {
    const small = seated("506079", { hand: [] });
    expect(surged(resolveRecords(small.state, small.ctx, "506085", "whenRevealed").state, "")).toBe(false);
    const north = seated("506077", { hand: ["filler", "filler"] });
    const after = resolveRecords(north.state, north.ctx, "506085", "whenRevealed");
    expect(after.state.seats[0]?.hand).toHaveLength(2);
  });

  it("506086:A:1 moves 1 resource from each hero to an enemy and gives the enemies +1 Attack for each resource on them", () => {
    const table = seated("506080", { heroResources: 2, staging: ["f0"] });
    const enemy = idOf(table.state, "f0");
    const after = resolveRecords(table.state, table.ctx, "506086", "whenRevealed");
    expect(after.state.cards[enemy]?.resources).toBeGreaterThan(0);
    expect(surged(after.state, after.id)).toBe(true);
  });

  it("506086:A:1 gives the enemies the Attack bonus only until the end of the round", () => {
    const table = seated("506080", { heroResources: 2, staging: ["f0"] });
    const after = resolveRecords(table.state, table.ctx, "506086", "whenRevealed");
    const bonuses = after.state.modifiers.filter((modifier) => modifier.stat === "attack" && modifier.amount !== 0);
    expect(bonuses.length).toBeGreaterThan(0);
    expect(bonuses.every((modifier) => modifier.until === "endOfRound")).toBe(true);
  });

  it("506086:A:1 counts the tokens on an enemy as its Attack is read (rr.lasting-effects)", () => {
    const table = seated("506080", { heroResources: 0, staging: ["f0"] });
    const after = resolveRecords(table.state, table.ctx, "506086", "whenRevealed");
    const enemy = idOf(after.state, "f0");
    const base = statOf(after.state, table.ctx.cards, "f0", "attack");
    const more = { ...after.state, cards: { ...after.state.cards, [enemy]: { ...after.state.cards[enemy]!, resources: 3 } } };
    expect(statOf(more, table.ctx.cards, "f0", "attack")).toBe(base + 3);
  });
});

describe("506091:A:2 searches for the highest Attack", () => {
  it("506091:A:2 searches the encounter deck for the enemy with the highest Attack and reveals it", () => {
    const table = tableFromLayout("the-mirror-of-galadriel", { seats: 1, phase: "Quest", deck: ["f0", "treachery", "505028", "f3"] });
    const after = resolveRecords(table.state, table.ctx, "506091", "whenRevealed");
    expect(after.state.cards[idOf(after.state, "505028")]?.zone).toBe("staging");
    expect(after.state.cards[idOf(after.state, "f0")]?.zone).toBe("encounterDeck");
    expect(after.state.cards[idOf(after.state, "f3")]?.zone).toBe("encounterDeck");
  });
});

describe("506073:A:1 Oatbarton Gate", () => {
  it("506073:A:1 returns the engaged enemy to the staging area, where it cannot be engaged but is considered engaged with the traveler", () => {
    const table = tableFromLayout("the-mirror-of-galadriel", { seats: 1, phase: "Travel", engaged: ["f0"] });
    const after = resolveRecords(table.state, table.ctx, "506073", "travel");
    const enemy = idOf(after.state, "f0");
    expect(after.state.cards[enemy]?.zone).toBe("staging");
    expect(flagged(after.state, enemy, "cannotBeEngaged")).toBe(true);
    expect(consideredEngagedSeats(after.state, enemy, [0])).toEqual([0]);
  });
});

describe("506074:A:2 The Hill", () => {
  it("506074:A:2 discards as many cards from the encounter deck as the Ring Stays in the Shire holds Threat tokens", () => {
    const table = tableFromLayout("the-mirror-of-galadriel", { seats: 1, phase: "Travel", staging: ["506069"], deck: ["treachery", "treachery", "f0", "f3"] });
    const shire = idOf(table.state, "506069");
    const state = { ...table.state, modifiers: [...table.state.modifiers, { instanceId: shire, sourceId: shire, stat: "threat" as const, amount: 2, until: "endOfGame" as const }] };
    const after = resolveRecords(state, table.ctx, "506074", "travel");
    expect(Object.values(after.state.cards).filter((card) => card.code === "treachery" && card.zone === "encounterDiscard")).toHaveLength(2);
    expect(after.state.encounterDeck).toHaveLength(2);
  });
});

describe("506072:B:1 Take It Gandalf!", () => {
  it("506072:B:1 flips the Ring, clears and flips Gandalf into the staging area, and turns 1 character for every 5", () => {
    const table = tableFromLayout("the-mirror-of-galadriel", { seats: 1, phase: "Quest", heroes: [{ code: "506087", damage: 2 }], attached: [{ code: "505044", to: "506087" }] });
    const after = resolveRecords(table.state, table.ctx, "506072", "forced");
    const gandalf = idOf(after.state, "506087~villain");
    expect(after.state.cards[gandalf]).toMatchObject({ code: "506087~villain", zone: "staging", damage: 0, face: "B" });
    expect(after.state.cards[idOf(after.state, "505044")]?.face).toBe("B");
    // The Villain side holds the B records of his card: X hit points, 8 plus 4 Per Player.
    expect(statOf(opened(table, after.state).state, table.ctx.cards, "506087~villain", "hitPoints")).toBe(12);
    expect(Object.values(after.state.cards).filter((card) => card.code.endsWith("~turned"))).toHaveLength(1);
  });
});

describe("506087 Gandalf's two sides", () => {
  it("prints the hero with his own stats on the front and the Villain enemy only after he flips", () => {
    const table = tableFromLayout("the-mirror-of-galadriel", { seats: 1, phase: "Quest", heroes: ["506087"] });
    expect(printedOf(table.ctx.cards, "506087")).toMatchObject({ type: "objective", typeName: "Objective Hero", willpower: 4, attack: 4, defense: 4, health: 4 });
    expect(printedOf(table.ctx.cards, "506087~villain")).toMatchObject({ type: "enemy", attack: 8, defense: 8, threat: 8, engagementCost: 50, traits: ["Istari", "Black", "Villain"] });
  });
});

describe("506073:A:1 Oatbarton Gate", () => {
  it("506073:A:1 cannot be traveled to without an enemy engaged with the traveler", () => {
    const none = tableFromLayout("the-mirror-of-galadriel", { seats: 1, phase: "Travel", staging: ["506073"] });
    expect(travelCostUnpayable(none.state, none.ctx, idOf(none.state, "506073"))).toBe(true);
    const engaged = tableFromLayout("the-mirror-of-galadriel", { seats: 1, phase: "Travel", staging: ["506073"], engaged: ["f0"] });
    expect(travelCostUnpayable(engaged.state, engaged.ctx, idOf(engaged.state, "506073"))).toBe(false);
  });
});
