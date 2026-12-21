// Rules: alep.the-mirror-of-galadriel-mirror-log (data/rules/entries.json); docs/scenarios/alep-standalone-scenarios/the-mirror-of-galadriel.md (The Mirror of Galadriel); ledger lines 505009:A:2 to 505018:A:2 and 506063:A:1 to 506067:A:2.
// The player boons. The Setup and the Mirror log put a boon into play; these tests put it there with the scene kit and read what its printed lines do. B, the boons a player has earned, is the size of `state.mirror.log` for that seat.
import { describe, expect, it } from "vitest";

import type { ScenarioState } from "../../../rules/core/state.ts";
import { spawn } from "../../../rules/core/zones.ts";
import { playPlaces } from "../../../rules/families/attachments/play.ts";
import { frameScope, resolveAmount } from "../../../rules/interpret/amounts.ts";
import { immuneTo } from "../../../rules/interpret/immune-targets.ts";
import type { Effect } from "../../../catalog/boundary.ts";
import { idOf, legalIntents, opened, resolveRecords, sceneEffects, statOf, tableFromLayout, type Layout } from "../../../../test/harness/scene-kit.ts";

const earned = (state: ScenarioState, count: number): ScenarioState => ({ ...state, mirror: { ...(state.mirror ?? { modules: {} }), log: [Array.from({ length: count }, () => "505010")] } });
const onHero = (code: string, extra: Partial<Layout> = {}) => tableFromLayout("the-mirror-of-galadriel", { seats: 1, phase: "Quest", attached: [{ code, to: "dh1" }], ...extra });
const optionNamed = (id: string) => (state: ScenarioState): string => (state.window?.kind === "choose" ? (state.window.options.find((option) => option === id || option.endsWith(id)) ?? state.window.options[0] ?? "") : "");

describe("505010 Chance Meeting (A:2)", () => {
  it("adds a card from the deck to the hand and shuffles", () => {
    const table = onHero("505010", { deckOf: ["f0", "f3", "f0"] });
    const after = resolveRecords(table.state, table.ctx, "505010", "action", idOf(table.state, "505010"), optionNamed("hand"));
    expect(after.state.seats[0]?.hand).toHaveLength(1);
    expect(after.state.seats[0]?.deck).toHaveLength(2);
  });

  it("offers to put the card into play only with 5 or more boons earned", () => {
    const table = onHero("505010", { deckOf: ["f0", "f3"] });
    const few = resolveRecords(earned(table.state, 4), table.ctx, "505010", "action", idOf(table.state, "505010"));
    expect(few.state.window?.kind === "choose" ? few.state.window.options : []).toEqual([]);
  });
});

describe("505011 Drop of Miruvor (A:2)", () => {
  it("draws 2 cards when that is chosen", () => {
    const table = onHero("505011", { deckOf: ["f0", "f3", "f0"] });
    const after = resolveRecords(table.state, table.ctx, "505011", "action", idOf(table.state, "505011"), optionNamed("draw"));
    expect(after.state.seats[0]?.hand).toHaveLength(2);
  });

  it("reduces the threat by 3 when that is chosen", () => {
    const table = onHero("505011", { threat: [30, 30] });
    const after = resolveRecords(table.state, table.ctx, "505011", "action", idOf(table.state, "505011"), optionNamed("threat"));
    expect(after.state.seats[0]?.threat).toBe(27);
  });
});

describe("505012 Mallorn Bow (A:2)", () => {
  it("gives the hero ranged and +2 Attack to the only player, +1 with two players", () => {
    const solo = opened(onHero("505012")).state;
    const duo = opened(tableFromLayout("the-mirror-of-galadriel", { seats: 2, phase: "Quest", attached: [{ code: "505012", to: "dh1" }] })).state;
    const table = onHero("505012");
    const base = statOf(opened(tableFromLayout("the-mirror-of-galadriel", { seats: 1, phase: "Quest" })).state, table.ctx.cards, "dh1", "attack");
    expect(statOf(solo, table.ctx.cards, "dh1", "attack")).toBe(base + 2);
    expect(statOf(duo, table.ctx.cards, "dh1", "attack")).toBe(base + 1);
    expect(statOf(solo, table.ctx.cards, "dh1", "ranged")).toBeGreaterThan(0);
  });
});

describe("505013 The Lady's Favor (A:2)", () => {
  it("gives +1 to each attribute, +2 with 5 or more boons earned", () => {
    const table = onHero("505013");
    const base = statOf(opened(tableFromLayout("the-mirror-of-galadriel", { seats: 1, phase: "Quest" })).state, table.ctx.cards, "dh1", "willpower");
    expect(statOf(opened(table).state, table.ctx.cards, "dh1", "willpower")).toBe(base + 1);
    expect(statOf(opened(table, earned(table.state, 5)).state, table.ctx.cards, "dh1", "willpower")).toBe(base + 2);
    expect(statOf(opened(table, earned(table.state, 5)).state, table.ctx.cards, "dh1", "defense")).toBe(statOf(opened(table).state, table.ctx.cards, "dh1", "defense") + 1);
  });
});

describe("505014 A New Alliance (A:2)", () => {
  it("gives each character +1 Defense, and +1 Attack with 5 or more boons earned", () => {
    const table = onHero("505014");
    const plain = opened(tableFromLayout("the-mirror-of-galadriel", { seats: 1, phase: "Quest" })).state;
    expect(statOf(opened(table).state, table.ctx.cards, "dh1", "defense")).toBe(statOf(plain, table.ctx.cards, "dh1", "defense") + 1);
    expect(statOf(opened(table).state, table.ctx.cards, "dh1", "attack")).toBe(statOf(plain, table.ctx.cards, "dh1", "attack"));
    expect(statOf(opened(table, earned(table.state, 5)).state, table.ctx.cards, "dh1", "attack")).toBe(statOf(plain, table.ctx.cards, "dh1", "attack") + 1);
  });
});

describe("505015 Flask of Miruvor (A:2)", () => {
  it("attaches Drop of Miruvor copies from the victory display to a hero", () => {
    const table = onHero("505015", { victory: ["505011"] });
    const after = resolveRecords(table.state, table.ctx, "505015", "action", idOf(table.state, "505015"));
    expect(after.state.cards[idOf(after.state, "505011")]?.host).toBe(idOf(after.state, "dh1"));
  });
});

describe("505016 Eagles are Coming! (A:2)", () => {
  it("puts an Eagle ally into play in the 6th round", () => {
    const table = tableFromLayout("the-mirror-of-galadriel", { seats: 1, phase: "Quest", attached: [{ code: "505016", to: "dh1" }] }, { extra: ["302041"] });
    const after = resolveRecords({ ...table.state, round: 6 }, table.ctx, "505016", "action", idOf(table.state, "505016"));
    expect(Object.values(after.state.cards).filter((card) => card.zone === "play" && table.ctx.cards.get(card.code)?.traits.includes("Eagle"))).toHaveLength(1);
  });
});

describe("505017 The Will of Ilúvatar (A:2)", () => {
  const table = tableFromLayout("the-mirror-of-galadriel", { seats: 1, phase: "Combat", play: ["505017"], engaged: ["505057"] });
  const villain = idOf(table.state, "505057");
  const immune = { ...earned(table.state, 0), modifiers: [...table.state.modifiers, { instanceId: villain, sourceId: villain, stat: "immuneToPlayerCards" as const, amount: 1, until: "whileSourceInPlay" as const }] };

  it("reaches a Villain that is immune to player card effects, and no other source does", () => {
    expect(immuneTo(immune, villain, idOf(table.state, "505017"), table.ctx)).toBe(false);
    expect(immuneTo(immune, villain, idOf(table.state, "dh1"), table.ctx)).toBe(true);
  });

  it("counts the boons the player has earned", () => {
    expect(resolveAmount(earned(table.state, 4), { mirrorBoons: true }, frameScope(table.state, 0, null), table.ctx)).toBe(4);
  });
});

describe("505009 Ring-bound Soldiers (A:2)", () => {
  // A record of a stand-in enemy retreats 3, as the printed Retreat lines do; the effect runs in a frame, which the Response waits in front of.
  const probe: Effect = { id: "f0:forced:1", cardCode: "f0", lines: ["f0:A:1"], timing: "forced", instructions: [{ verb: "Retreat", amount: 3 }] };
  const made = () => tableFromLayout("the-mirror-of-galadriel", { seats: 1, phase: "Quest", play: ["505009"], attached: [{ code: "505044", to: "dh1" }], active: "506077", staging: ["f0"] }, { effects: [...sceneEffects(), probe] });
  const retreated = (answer: string) => {
    const table = made();
    // The Setup attaches the Ring as an objective, in the zone attached (the layout lays an objective on a character in play).
    const ring = idOf(table.state, "505044");
    const attached = { ...table.state, cards: { ...table.state.cards, [ring]: { ...table.state.cards[ring]!, zone: "attached" as const } } };
    const start = opened(table, earned(attached, 0)).state;
    return resolveRecords(start, table.ctx, "f0", "forced", idOf(table.state, "f0"), optionNamed(answer)).state;
  };

  it("lets the Ring-lord player exhaust The One Ring to take 2 off the retreat", () => {
    const after = retreated("exhaust");
    expect(after.cards[idOf(after, "506077")]?.progress).toBe(1);
    expect(after.cards[idOf(after, "505044")]?.exhausted).toBe(true);
  });

  it("places the whole retreat when the Ring-lord player declines", () => {
    const after = retreated("decline");
    expect(after.cards[idOf(after, "506077")]?.progress).toBe(3);
    expect(after.cards[idOf(after, "505044")]?.exhausted).toBe(false);
  });
});

describe("505018 Word of Healing (A:2)", () => {
  it("puts a hero from a discard pile into play", () => {
    const table = onHero("505018", { discard: ["dh2"] });
    const after = resolveRecords(table.state, table.ctx, "505018", "action", idOf(table.state, "505018"));
    expect(after.state.cards[idOf(after.state, "dh2")]?.zone).toBe("heroes");
  });
});

describe("506064 Fireworks (A:2)", () => {
  it("discards the shadow cards dealt to the enemies engaged with the chosen player", () => {
    const table = onHero("506064", { engaged: ["f0"] });
    const enemy = idOf(table.state, "f0");
    const dealt = spawn(table.state, "f3", { zone: "shadow", enemyId: enemy });
    const after = resolveRecords(dealt.state, table.ctx, "506064", "action", idOf(table.state, "506064"));
    expect(after.state.cards[dealt.id]?.zone).toBe("encounterDiscard");
  });
});

describe("506067 Organized Defense (A:2)", () => {
  it("takes the progress placed on the stage back, as many as the boons earned", () => {
    const table = onHero("506067", { progress: 5 });
    const stage = table.state.questStage ?? "";
    const after = resolveRecords(earned(table.state, 3), table.ctx, "506067", "response", idOf(table.state, "506067"));
    expect(after.state.cards[stage]?.progress).toBe(2);
  });
});

describe("506063 Tookish Defenders (A:1)", () => {
  it("gets +2 Attack and +2 Defense while engaged with an enemy whose engagement cost is above the threat", () => {
    const plain = tableFromLayout("the-mirror-of-galadriel", { seats: 1, phase: "Combat", play: ["506063"] });
    const strong = tableFromLayout("the-mirror-of-galadriel", { seats: 1, phase: "Combat", play: ["506063"], engaged: ["505057"], threat: [20, 20] });
    expect(statOf(opened(strong).state, strong.ctx.cards, "506063", "attack")).toBe(statOf(opened(plain).state, plain.ctx.cards, "506063", "attack") + 2);
  });
});

describe("506066 Paladin Took II (A:1)", () => {
  it("raises each enemy's engagement cost by 5", () => {
    const table = tableFromLayout("the-mirror-of-galadriel", { seats: 1, phase: "Encounter", play: ["506066"], staging: ["f0"] });
    const plain = tableFromLayout("the-mirror-of-galadriel", { seats: 1, phase: "Encounter", staging: ["f0"] });
    expect(statOf(opened(table).state, table.ctx.cards, "f0", "engagementCost")).toBe(statOf(opened(plain).state, plain.ctx.cards, "f0", "engagementCost") + 5);
  });
});

describe("506065 Supplies from Bree (A:2, A:3)", () => {
  it("places 5 resource tokens on it as it enters play", () => {
    const table = tableFromLayout("the-mirror-of-galadriel", { seats: 1, phase: "Quest", play: ["506065"] });
    const after = resolveRecords(table.state, table.ctx, "506065", "response", idOf(table.state, "506065"));
    expect(after.state.cards[idOf(after.state, "506065")]?.resources).toBe(5);
  });

  it("heals 1 damage from a character and leaves the victory display for the last token", () => {
    const table = tableFromLayout("the-mirror-of-galadriel", { seats: 1, phase: "Quest", play: [{ code: "506065", resources: 0 }] });
    const hero = idOf(table.state, "dh1");
    const hurt = { ...table.state, cards: { ...table.state.cards, [hero]: { ...table.state.cards[hero]!, damage: 2 } } };
    const after = resolveRecords(hurt, table.ctx, "506065", "action", idOf(table.state, "506065"));
    expect(after.state.cards[hero]?.damage).toBe(1);
    expect(after.state.cards[idOf(after.state, "506065")]?.zone).toBe("victory");
  });
});

// "Limit 1 per hero" and "Limit 1 per player": a second copy cannot be played onto the same hero, or by the same player.
describe("the boons' limits", () => {
  const playable = (code: string, layout: Partial<Layout>): boolean => {
    const table = tableFromLayout("the-mirror-of-galadriel", { seats: 1, phase: "Planning", hand: [code], ...layout });
    const card = idOf(table.state, code);
    return legalIntents(opened(table).state, table.ctx).some((intent) => intent.type === "PlayCard" && intent.cardId === card);
  };

  it("505012:A:1 a second Mallorn Bow does not go on a hero that has one", () => {
    const table = tableFromLayout("the-mirror-of-galadriel", { seats: 1, phase: "Planning", hand: ["505012"], attached: [{ code: "505012", to: "dh1" }] });
    const hosts = playPlaces(opened(table).state, 0, "505012", table.ctx);
    expect(hosts).not.toContain(idOf(table.state, "dh1"));
    expect(hosts).toContain(idOf(table.state, "dh2"));
  });

  it("505014:A:1 a second A New Alliance is not played by a player who has one", () => {
    expect(playable("505014", {})).toBe(true);
    expect(playable("505014", { attached: [{ code: "505014", to: "dh1" }] })).toBe(false);
  });

  it("505016:A:1 a second Eagles are Coming! is not played by a player who has one", () => {
    expect(playable("505016", {})).toBe(true);
    expect(playable("505016", { attached: [{ code: "505016", to: "dh1" }] })).toBe(false);
  });

  it("505017:A:1 a second The Will of Ilúvatar is not played by a player who has one", () => {
    expect(playable("505017", {})).toBe(true);
    expect(playable("505017", { play: ["505017"] })).toBe(false);
  });

  it("506067:A:1 a second Organized Defense is not played by a player who has one", () => {
    expect(playable("506067", {})).toBe(true);
    expect(playable("506067", { attached: [{ code: "506067", to: "dh1" }] })).toBe(false);
  });
});
