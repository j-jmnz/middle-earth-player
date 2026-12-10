// What a feat or a printed achievement shares (share-fields.ts): a feat of one game carries its game and its heroes by name with the fan-made mark, a feat of many games carries none, a printed achievement
// is quoted with its list and never called a feat, and a feat ahead has no share at all (the Share button's only gate, sheet-model.ts).
import { describe, expect, it } from "vitest";

import { ACHIEVEMENTS, PRINTED_LISTS } from "../../../campaign/achievements/catalogue";
import { FEAT_BY_ID } from "../../../campaign/feats/catalogue";
import { gameLine, markedName, seatLines, type ShareName } from "../../../campaign/feats/share/fields";
import { shareText } from "../../../campaign/feats/share/text";
import { runOf } from "../../../../test/harness/feats/runs";
import { aheadModel, earnedModel } from "../sheet-model";
import { featFields, isOneGame, printedFields, withoutGame } from "./share-fields";
import { drawKey, pictureName } from "./share-words";

const feat = (id: string) => {
  const found = FEAT_BY_ID.get(id);
  if (!found) throw new Error(id);
  return found;
};
const AT = Date.UTC(2026, 11, 10, 12);
const scenario: ShareName = { name: "Journey Along the Anduin", fanMade: false };
const hero = (code: string): ShareName => ({ name: code.toUpperCase(), fanMade: code === "x" });
const run = runOf({ id: "r1", scenarioId: "journey-along-the-anduin", seatCount: 2, rounds: 9, heroes: [["a", "b", "x"], ["d"]], setup: { difficulty: "Normal", modeCard: null, seats: [] } });

describe("a feat's fields", () => {
  it("carries the game of the run that earned a feat of one game, heroes by name", () => {
    const f = featFields(feat("the-three-hunters"), AT, run, scenario, hero);
    expect(f).toMatchObject({ kind: "feat", label: "Silver", badge: "the-three-hunters", name: "The Three Hunters", earnedAt: AT, campaign: null });
    expect(f.game && gameLine(f.game)).toBe("Journey Along the Anduin · Two-handed · Normal · 9 rounds");
    expect(f.game && seatLines(f.game)).toEqual(["A · B · X (fan-made)", "D"]);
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
    expect(f).toMatchObject({ kind: "printed", label: list.name, campaign: null, badge: list.seal, name: one.name, game: null, earnedAt: AT });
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
