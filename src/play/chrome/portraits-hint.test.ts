import { afterEach, describe, expect, it } from "vitest";

import { DEFAULT_SETTINGS, parseSettings, restoreDefaults, tableSettings } from "../../ui/table-settings.ts";
import { gameKey, laterChange, mayOffer, NOT_NOW_LIMIT, opensNow, tryChange, type HintRecord } from "./portraits-hint.ts";

// Rules: none of the rules engine's; the notice that suggests Portraits on a crowded table (docs/design-system-table.md, Avatars): when it opens, how often, and what its answers change.

const fresh: HintRecord = { notNow: 0, tried: false, answeredIn: "" };
const gameA = gameKey({ scenarioId: "a", seed: 1 });
const gameB = gameKey({ scenarioId: "a", seed: 2 });

afterEach(() => tableSettings.getState().hydrate(DEFAULT_SETTINGS));

describe("when the notice opens", () => {
  const ready = { offer: true, crowded: true, shown: false, quiet: true };
  it("opens on a crowded table at a quiet moment, once in a game", () => {
    expect(opensNow(ready)).toBe(true);
    expect(opensNow({ ...ready, shown: true })).toBe(false);
  });
  it("waits while the table is not crowded or the moment is not quiet (a spotlight, a choice, a panel)", () => {
    expect(opensNow({ ...ready, crowded: false })).toBe(false);
    expect(opensNow({ ...ready, quiet: false })).toBe(false);
    expect(opensNow({ ...ready, offer: false })).toBe(false);
  });
});

describe("how often", () => {
  it("is offered in the Full cards look only, until it is answered Not now in three games or Try Portraits is tapped", () => {
    expect(mayOffer(fresh, "cards", gameA)).toBe(true);
    expect(mayOffer(fresh, "avatars", gameA)).toBe(false);
    let record = fresh;
    for (let game = 1; game <= NOT_NOW_LIMIT; game += 1) {
      expect(mayOffer(record, "cards", `g${game}`)).toBe(true);
      record = laterChange(record, `g${game}`).portraitsHint;
      expect(record.notNow).toBe(game);
    }
    expect(NOT_NOW_LIMIT).toBe(3);
    expect(mayOffer(record, "cards", "g4")).toBe(false);
    expect(mayOffer(tryChange(fresh).portraitsHint, "cards", gameA)).toBe(false);
  });

  it("keeps its record through a reset to the defaults, and reads a bad record back as fresh", () => {
    const kept = { ...DEFAULT_SETTINGS, portraitsHint: { notNow: 2, tried: false, answeredIn: gameA } };
    expect(restoreDefaults(kept).portraitsHint).toEqual({ notNow: 2, tried: false, answeredIn: gameA });
    expect(parseSettings({ portraitsHint: { notNow: 2, tried: true } }).portraitsHint).toEqual({ notNow: 2, tried: true, answeredIn: "" });
    expect(parseSettings({ portraitsHint: { notNow: -1, tried: "yes", answeredIn: 7 } }).portraitsHint).toEqual(fresh);
    expect(parseSettings({}).portraitsHint).toEqual(fresh);
    expect(parseSettings(JSON.parse(JSON.stringify(kept))).portraitsHint).toEqual({ notNow: 2, tried: false, answeredIn: gameA });
  });
});

describe("the answers", () => {
  it("Try Portraits sets the look to Portraits at once and records it", () => {
    expect(tableSettings.getState().settings.tableLook).toBe("cards");
    tableSettings.getState().update(tryChange(tableSettings.getState().settings.portraitsHint));
    expect(tableSettings.getState().settings.tableLook).toBe("avatars");
    expect(tableSettings.getState().settings.portraitsHint.tried).toBe(true);
  });
  it("Not now counts the game and keeps the look", () => {
    tableSettings.getState().update(laterChange(tableSettings.getState().settings.portraitsHint, gameA));
    expect(tableSettings.getState().settings.tableLook).toBe("cards");
    expect(tableSettings.getState().settings.portraitsHint).toEqual({ notNow: 1, tried: false, answeredIn: gameA });
  });
});

describe("the answer is kept for the game", () => {
  it("Not now in game A survives a reload of the settings and stops the notice in A, not in B", () => {
    tableSettings.getState().update(laterChange(tableSettings.getState().settings.portraitsHint, gameA));
    const saved = JSON.parse(JSON.stringify(tableSettings.getState().settings));
    tableSettings.getState().hydrate(parseSettings(saved));
    const record = tableSettings.getState().settings.portraitsHint;
    expect(mayOffer(record, "cards", gameA)).toBe(false);
    expect(mayOffer(record, "cards", gameB)).toBe(true);
  });
  it("counts a game once and keeps only the last key", () => {
    const once = laterChange(fresh, gameA).portraitsHint;
    expect(laterChange(once, gameA).portraitsHint).toEqual({ notNow: 1, tried: false, answeredIn: gameA });
    expect(laterChange(once, gameB).portraitsHint).toEqual({ notNow: 2, tried: false, answeredIn: gameB });
  });
  it("reads an older record without the key, and tells games apart by scenario and seed", () => {
    expect(parseSettings({ portraitsHint: { notNow: 1, tried: false } }).portraitsHint).toEqual({ notNow: 1, tried: false, answeredIn: "" });
    expect(gameKey({ scenarioId: "a", seed: 1 })).not.toBe(gameKey({ scenarioId: "b", seed: 1 }));
    expect(gameKey({ scenarioId: "a", seed: 1 })).toBe(gameA);
  });
});
