// Rules: docs/scenarios/vengeance-of-mordor/the-land-of-sorrow.md (Table); ledger lines 22135:A:1, 22135:B:2, 22135:B:3, 22136:B:1, 22136:B:3, 22121:A:1, 22121:A:2.
// What the table says of The Land of Sorrow's pieces: the Captives, Raise and Wardens dials, the Camp pill, the log lines of a released Warden and a freed Captive, and the owner named on each choice.
import { describe, expect, it } from "vitest";

import { idOf, tableFromLayout, type Layout } from "../../../test/harness/scene-kit.ts";
import { screens } from "../../../test/scenarios/the-land-of-sorrow/screens.ts";
import { captionOf, fitsCaption } from "../chrome/top-bar-layout.ts";
import { campMark, captiveMark } from "../readouts/mordor/camp.ts";
import { scenarioDials } from "../readouts/scenario-dials.ts";
import { logLines, type LogNames } from "../store/log/log.ts";
import { ASKS } from "../words/asks/the-land-of-sorrow.ts";
import { asksOption, type AskFacts } from "../words/asks.ts";
import { EFFECTS } from "../../effects/index.ts";
import type { ScenarioState } from "../../rules/core/state.ts";
import type { Instruction } from "../../catalog/boundary.ts";

const ID = "the-land-of-sorrow";
const momentOf = (name: string): Layout => screens.find((one) => one.name === name)!.layout;
const dialsOf = (layout: Layout) => {
  const made = tableFromLayout(ID, layout);
  return { made, dials: scenarioDials(made.state, made.ctx, (code) => made.cards.get(code)?.name ?? code) };
};

describe("the Captives dial (22135:B:3)", () => {
  it("counts the Captives the players control against the 3, as a goal, and says who guards whom", () => {
    const { dials } = dialsOf(momentOf("camps-and-captives"));
    const captives = dials.find((dial) => dial.id === "captives");
    expect(captives).toMatchObject({ testID: "sorrow-captives", label: "Captives", value: 0, limit: 3, goal: true });
    expect(captives?.note).toContain("Edrahil: guarded by The Barracks.");
    expect(captives?.note).toContain("Farin: guarded by The Storehouse.");
    expect(captives?.note).toContain("If a Captive leaves play, the players lose the game.");
    expect(captives?.note).not.toMatch(/control (Captive|all 3)/);
  });
  it("counts a freed Captive and says you solo", () => {
    const { dials } = dialsOf(momentOf("captives-freed"));
    const captives = dials.find((dial) => dial.id === "captives");
    expect(captives?.value).toBe(2);
    expect(captives?.note).toContain("Edrahil: you control this Captive.");
    expect(captives?.note).toContain("Farin: guarded by The Storehouse.");
  });
  it("is absent on stage 2B and in any other scenario", () => {
    expect(dialsOf(momentOf("wardens-in-play")).dials.map((dial) => dial.id)).toEqual(["wardens"]);
    const other = tableFromLayout("the-city-of-ulfast", { phase: "Quest", stage: "22050", staging: [] });
    expect(scenarioDials(other.state, other.ctx, (code) => code).map((dial) => dial.id)).not.toContain("captives");
  });
});

describe("the Raise dial (22135:B:2)", () => {
  it("says the threat each player gains, 1 for each Camp in the staging area", () => {
    const raise = dialsOf(momentOf("camps-and-captives")).dials.find((dial) => dial.id === "raise");
    expect(raise).toMatchObject({ testID: "sorrow-raise", label: "Raise", value: 3 });
    expect(raise?.warn).toBeUndefined();
    expect(raise?.note).toContain("each player raises their threat by 3");
    expect(raise?.name).toBe("Threat each player gains at the end of the round:");
  });
  it("warns critical, naming the player, when the raise reaches 50", () => {
    const raise = dialsOf(momentOf("captives-freed")).dials.find((dial) => dial.id === "raise");
    expect(raise?.value).toBe(1);
    expect(raise?.warn).toEqual({ level: "critical", words: "The end of this round takes your threat to 50 and eliminates you. The game is lost" });
    expect(raise?.note).not.toContain("eliminates");
    expect(raise?.name).toBe("Threat you gain at the end of the round:");
    expect(raise?.note).toContain("you raise your threat by 1");
    const two = dialsOf({ ...momentOf("camps-and-captives"), threat: [47, 30] }).dials.find((dial) => dial.id === "raise");
    expect(two?.warn?.words).toBe("The end of this round takes Player 1 to 50 and eliminates that player");
  });
});

describe("the order of the dials on stage 1B", () => {
  it("puts Raise first while it warns, Captives first otherwise", () => {
    expect(dialsOf(momentOf("captives-freed")).dials.map((dial) => dial.id)).toEqual(["raise", "captives"]);
    expect(dialsOf(momentOf("camps-and-captives")).dials.map((dial) => dial.id)).toEqual(["captives", "raise"]);
  });
  it("warns critical when the raise takes a living seat to the elimination level", () => {
    const raise = dialsOf({ ...momentOf("camps-and-captives"), threat: [47, 30] }).dials.find((dial) => dial.id === "raise");
    expect(raise?.warn?.level).toBe("critical");
  });
});

describe("the Wardens dial (22136:B:1, 22136:B:3)", () => {
  it("counts the Wardens in play and says where each stands and the quest points", () => {
    const wardens = dialsOf(momentOf("wardens-in-play")).dials.find((dial) => dial.id === "wardens");
    expect(wardens).toMatchObject({ testID: "sorrow-wardens", label: "Wardens", value: 2, warn: { level: "near" } });
    expect(wardens?.note).toContain("Ulwarth: engaged with Player 1.");
    expect(wardens?.note).toContain("Lorgan: in the staging area.");
    expect(wardens?.note).toMatch(/needs \d+ quest points: its printed number and 10 more for each of the 2 players/);
    expect(wardens?.note?.startsWith("Lorgan: in the staging area.")).toBe(true);
  });
  it("says the stage can be defeated with no Warden in play", () => {
    const wardens = dialsOf({ stage: "22136", side: "B", phase: "Quest", seats: 1 }).dials.find((dial) => dial.id === "wardens");
    expect(wardens).toMatchObject({ value: 0 });
    expect(wardens?.warn).toBeUndefined();
    expect(wardens?.note).toContain("No Warden is in play, so stage 2B can be defeated.");
  });
});

describe("the captions at 667 by 375", () => {
  it("every dial caption fits the 46 pt dial", () => {
    for (const moment of screens) {
      for (const dial of dialsOf(moment.layout).dials) expect(fitsCaption(captionOf(dial.label, dial.short)), `${moment.name} ${dial.label}`).toBe(true);
    }
  });
});

describe("the Camp pill (22121:A:1, 22121:A:2)", () => {
  it("gives the Warden's name alone as the short form, and says Guards once the Warden is out", () => {
    const { made } = dialsOf(momentOf("camps-and-captives"));
    expect(campMark(made.state, made.ctx, idOf(made.state, "22121"))).toMatchObject({ text: "Under: Ulwarth", short: "Ulwarth" });
    const out = tableFromLayout(ID, { stage: "22135", side: "B", phase: "Travel", staging: ["22124"], attached: [{ code: "22121", to: "22124", guard: true }] });
    expect(campMark(out.state, out.ctx, idOf(out.state, "22121"))).toMatchObject({ text: "Guards: Edrahil", short: "Edrahil", speech: expect.stringContaining("This Camp guards Edrahil.") });
  });
  it("marks a controlled Captive threat red: the players lose if it leaves play", () => {
    const { made } = dialsOf(momentOf("captives-freed"));
    expect(captiveMark(made.state, idOf(made.state, "22124"))).toMatchObject({ text: "Lose if gone", loses: true, speech: "If this Captive leaves play, the players lose the game." });
    const guarded = dialsOf(momentOf("camps-and-captives")).made;
    expect(captiveMark(guarded.state, idOf(guarded.state, "22124"))).toBeNull();
  });
  it("names the Warden under a Camp and the Captive it guards", () => {
    const { made } = dialsOf(momentOf("camps-and-captives"));
    expect(campMark(made.state, made.ctx, idOf(made.state, "22121"))).toMatchObject({ text: "Under: Ulwarth", speech: expect.stringContaining("This Camp guards Edrahil.") });
  });
});

describe("the words of a released Warden and a freed Captive", () => {
  const names: LogNames = { card: (id) => id, code: (code) => code, effectCard: () => null, rule: (id) => id, line: () => null };
  it("tells the log of a Warden that leaves its Camp and a Captive that is free", () => {
    const lines = logLines([{ kind: "captive", event: "released", cardId: "Ulwarth", hostId: "The Barracks", seat: null }, { kind: "captive", event: "free", cardId: "Edrahil", hostId: "The Barracks", seat: 0 }], names).map((line) => line.text);
    expect(lines).toEqual(["Ulwarth is released from under The Barracks.", "Edrahil is free: Player 1 takes control of him."]);
  });
});

describe("the asks and the moments", () => {
  it("words only this scenario's own cards and the shared ones it deals", () => {
    expect(Object.keys(ASKS).every((key) => /^(2212|2213|21022|21023|21029)/.test(key))).toBe(true);
  });
  it("builds each shot moment with the piece it names", () => {
    const wanted: Record<string, string> = { "camps-and-captives": "captives", "captives-freed": "raise", "wardens-in-play": "wardens" };
    for (const moment of screens) expect(dialsOf(moment.layout).dials.map((dial) => dial.id), moment.name).toContain(wanted[moment.name]);
  });
});

describe("Cruelty of Mordor's damage row (22132:A:1)", () => {
  const choose = (): Instruction => {
    const each = EFFECTS.find((effect) => effect.id === "22132:whenRevealed:1")!.instructions[1]!;
    return (each as { instructions: Instruction[] }).instructions[0]!;
  };
  const asking = (layout: Layout): AskFacts => {
    const made = tableFromLayout(ID, { stage: "22135", phase: "Quest", staging: ["22132"], ...layout });
    const game = { ...made.state, window: { kind: "choose", seat: 0, options: [] } } as unknown as ScenarioState;
    return { game, ctx: made.ctx, names: { card: (key) => made.cards.get(game.cards[key]?.code ?? key)?.name ?? key, code: (code) => code }, instruction: choose(), source: idOf(made.state, "22132") };
  };
  it("says how many damaged characters take the damage", () => {
    expect(asksOption(asking({ play: [{ code: "ally", damage: 1 }, { code: "ally", damage: 1 }, "ally"] }), "damage")?.label).toBe("Deal 1 damage to each of your 2 damaged characters");
    expect(asksOption(asking({ play: [{ code: "ally", damage: 1 }] }), "damage")?.label).toBe("Deal 1 damage to your 1 damaged character");
  });
  it("arms the Captive caution when a damaged Captive has 1 hit point left, and the character caution for another", () => {
    expect(asksOption(asking({ play: [{ code: "22125", damage: 4 }] }), "damage")?.caution).toBe("Tap again: the damage destroys a Captive, and the players lose the game");
    // The ally has 2 hit points: 1 damage leaves 1, so 1 more destroys it (no Captive).
    expect(asksOption(asking({ play: [{ code: "ally", damage: 1 }] }), "damage")?.caution).toBe("Tap again: the damage destroys a character you control");
    expect(asksOption(asking({ play: [{ code: "22126", damage: 1 }] }), "damage")?.caution).toBeUndefined();
  });
});
