// What a feat or a printed achievement shares (share-fields.ts): a feat of one game carries its game and its heroes by name with the fan-made mark, a feat of many games carries none, a printed achievement
// is quoted with its list and never called a feat, and a feat ahead has no share at all (the Share button's only gate, sheet-model.ts).
import { describe, expect, it } from "vitest";

import { ACHIEVEMENTS, PRINTED_LISTS } from "../../../campaign/achievements/catalogue";
import { FEAT_BY_ID } from "../../../campaign/feats/catalogue";
import { gameLine, markedName, modeWord, seatLines, type ShareName } from "../../../campaign/feats/share/fields";
import { shareText } from "../../../campaign/feats/share/text";
import { seatWord } from "../../data/seats";
import { runOf } from "../../../../test/harness/feats/runs";
import { aheadModel, earnedModel } from "../sheet-model";
import { dayOf, featFields, isOneGame, printedFields, withoutGame } from "./share-fields";
import { drawKey, pictureName } from "./share-words";

const feat = (id: string) => {
  const found = FEAT_BY_ID.get(id);
  if (!found) throw new Error(id);
  return found;
};
// Built in the device's zone, as the sheet reads it: the card prints the day the player's calendar shows.
const AT = new Date(2026, 11, 10, 23, 30).getTime();
const ON = { year: 2026, month: 12, day: 10 };
const scenario: ShareName = { name: "Journey Along the Anduin", fanMade: false };
const hero = (code: string): ShareName => ({ name: code.toUpperCase(), fanMade: code === "x" });
const run = runOf({ id: "r1", scenarioId: "journey-along-the-anduin", seatCount: 2, rounds: 9, heroes: [["a", "b", "x"], ["d"]], setup: { difficulty: "Normal", modeCard: null, seats: [] } });

describe("a feat's fields", () => {
  it("carries the game of the run that earned a feat of one game, heroes by name", () => {
    const f = featFields(feat("the-three-hunters"), AT, run, scenario, hero);
    expect(f).toMatchObject({ kind: "feat", label: "Silver", badge: "the-three-hunters", name: "The Three Hunters", earnedOn: ON, campaign: null });
    expect(f.game && gameLine(f.game)).toBe("Journey Along the Anduin · Two-handed · Normal · 9 rounds");
    expect(f.game && seatLines(f.game)).toEqual(["A · B · X (fan-made)", "D"]);
  });

  it("keeps the ids a post sends beside the names: the feat, the day, the scenario, the heroes' codes for each seat, the difficulty and the rounds", () => {
    const f = featFields(feat("the-three-hunters"), AT, run, scenario, hero);
    expect(f.post).toEqual({ kind: "feat", id: "the-three-hunters", earnedOn: ON, game: { scenarioId: "journey-along-the-anduin", seats: [["a", "b", "x"], ["d"]], difficulty: "Normal", rounds: 9 } });
    expect(featFields(feat("the-three-hunters"), AT, { ...run, setup: null }, scenario, hero).post.game?.difficulty).toBeNull();
    expect(featFields(feat("spider-slayer"), AT, run, scenario, hero).post.game).toBeNull();
  });

  it("marks a game dealt from a progression, on the card and in the post, on every feat but the Progression family's", () => {
    const dealt = { ...run, setup: { difficulty: "Normal" as const, modeCard: null, seats: [], progression: { id: "p1", step: "core-set" } } };
    const f = featFields(feat("the-three-hunters"), AT, dealt, scenario, hero);
    expect(f.game && gameLine(f.game)).toBe("Journey Along the Anduin · Two-handed · Normal · Progression · 9 rounds");
    expect(f.post.game?.progression).toBe(true);
    for (const plain of [featFields(feat("first-milestone"), AT, dealt, scenario, hero), featFields(feat("the-three-hunters"), AT, run, scenario, hero)]) {
      expect(plain.game).not.toHaveProperty("progression");
      expect(plain.post.game).not.toHaveProperty("progression");
    }
  });

  it("marks a game that used a house rule number, on the card and in the post, and a game as printed carries no mark", () => {
    const house = { ...run, setup: { difficulty: "Easy" as const, startingResources: 3 as const, modeCard: null, seats: [] } };
    const f = featFields(feat("the-three-hunters"), AT, house, scenario, hero);
    expect(f.game && gameLine(f.game)).toBe("Journey Along the Anduin · Two-handed · Easy, 3 resources each · House rule · 9 rounds");
    expect(f.post.game?.startingResources).toBe(3);
    const printed = featFields(feat("the-three-hunters"), AT, { ...house, setup: { ...house.setup, startingResources: 1 as const } }, scenario, hero);
    expect(printed.game?.startingResources).toBeUndefined();
    expect(printed.post.game).not.toHaveProperty("startingResources");
    expect(featFields(feat("the-three-hunters"), AT, run, scenario, hero).post.game).not.toHaveProperty("startingResources");
  });

  it("leaves out the difficulty of a run that kept no setup", () => {
    const f = featFields(feat("the-three-hunters"), AT, { ...run, setup: null }, scenario, hero);
    expect(f.game && gameLine(f.game)).toBe("Journey Along the Anduin · Two-handed · 9 rounds");
  });

  it("marks a fan-made scenario", () => {
    const f = featFields(feat("the-three-hunters"), AT, run, { name: "Elfhelm's Ride", fanMade: true }, hero);
    expect(f.game && markedName(f.game.scenario)).toBe("Elfhelm's Ride (fan-made)");
  });

  it("gives a feat of many games no game, however its last run reads", () => {
    for (const id of ["a-hundred-victories", "spider-slayer", "foe-hammer", "many-paths", "journeys-end"]) {
      const f = featFields(feat(id), AT, run, scenario, hero);
      expect(f.game, id).toBeNull();
      expect(shareText(f), id).not.toMatch(/Heroes:|Anduin/);
    }
  });

  it("gives a cover and Keeper of the Lists no game, and a Slayer-tier feat that reads one game its game", () => {
    for (const id of ["a-cycle-complete", "a-victory-in-every-land", "captain-of-the-west", "keeper-of-the-lists"]) {
      expect(isOneGame(feat(id)), id).toBe(false);
      expect(featFields(feat(id), AT, run, scenario, hero).game, id).toBeNull();
    }
    expect(feat("keeper-of-the-lists").condition.form).toBe("printedList");
    expect(feat("a-cycle-complete").condition.form).toBe("cover");
    expect(feat("flame-of-udun").tier).toBe("slayer");
    expect(featFields(feat("flame-of-udun"), AT, run, scenario, hero).game).not.toBeNull();
  });

  it("reads the day in the device's zone, not UTC's", () => {
    expect(dayOf(new Date(2026, 11, 10, 0, 5).getTime())).toEqual(ON);
    expect(dayOf(new Date(2026, 11, 10, 23, 55).getTime())).toEqual(ON);
    expect(dayOf(new Date(2027, 0, 1, 0, 1).getTime())).toEqual({ year: 2027, month: 1, day: 1 });
  });

  it("gives a feat of one game no game when its run is gone", () => {
    expect(featFields(feat("the-three-hunters"), AT, null, null, hero).game).toBeNull();
  });

  it("reads the feats of one game as run and earlier conditions", () => {
    expect(isOneGame(feat("the-blade-reforged"))).toBe(true);
    expect(isOneGame(feat("a-hundred-victories"))).toBe(false);
  });

  it("is the same card with the game's rows left out", () => {
    const f = featFields(feat("the-three-hunters"), AT, run, scenario, hero);
    expect(withoutGame(f)).toEqual({ ...f, game: null });
    expect(withoutGame(withoutGame(f))).toEqual(withoutGame(f));
    expect(drawKey(f, "dark", "story")).not.toBe(drawKey(withoutGame(f), "dark", "story"));
  });
});

describe("a printed achievement's fields", () => {
  const one = ACHIEVEMENTS.find((a) => a.list === "emce");
  const list = PRINTED_LISTS.find((l) => l.id === "emce");
  if (!one || !list) throw new Error("no achievement");

  it("quotes the printed name and line, names its list and is never a feat", () => {
    const f = printedFields({ id: one.id, name: one.name, text: one.text, done: true, byHand: false }, list, "Ered Mithrin", AT);
    expect(f.post).toEqual({ kind: "printed", id: one.id, earnedOn: ON, game: null });
    expect(f).toMatchObject({ kind: "printed", label: list.name, campaign: null, badge: list.seal, name: one.name, game: null, earnedOn: ON });
    expect(shareText(f)).toContain(`${one.name} · ${list.name} achievement`);
    expect(shareText(f)).not.toMatch(/\bfeat\b/i);
  });

  it("names a campaign that is not its list's own name", () => {
    expect(printedFields({ id: one.id, name: one.name, text: one.text, done: true, byHand: false }, list, "Another Campaign", AT).campaign).toBe("Another Campaign");
  });
});

describe("the Share button's gate", () => {
  it("is a share of the fields on an earned feat's sheet and none on a feat ahead", () => {
    const f = feat("the-three-hunters");
    const fields = featFields(f, AT, run, scenario, hero);
    expect(earnedModel(f, AT, run, true, () => "S", (c) => c, fields).share).toBe(fields);
    expect(earnedModel(f, AT, run, true, () => "S", (c) => c).share).toBeNull();
    expect(aheadModel(f, undefined).share).toBeNull();
  });
});

describe("the picture's name", () => {
  it("is the feat's name in lower case with the look and the size", () => {
    expect(pictureName(featFields(feat("the-three-hunters"), AT, null, null, hero), "dark", "story")).toBe("the-three-hunters-dark-story.png");
    expect(pictureName({ ...featFields(feat("the-three-hunters"), AT, null, null, hero), name: "Dúnhere's Ride!" }, "light", "post")).toBe("dunhere-s-ride-light-post.png");
  });
});

describe("the mode words", () => {
  it("are the share card's, which the bot's card prints", () => {
    expect([seatWord(1), seatWord(2)]).toEqual([modeWord(1), modeWord(2)]);
  });
});
