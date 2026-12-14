import { afterEach, describe, expect, it } from "vitest";

import { DEFAULT_SETTINGS, parseSettings, restoreDefaults, tableSettings } from "../../ui/table-settings.ts";
import { laterChange, mayOffer, NOT_NOW_LIMIT, opensNow, tryChange, type HintRecord } from "./portraits-hint.ts";

// Rules: none of the rules engine's; the notice that suggests Portraits on a crowded table (docs/design-system-table.md, Avatars): when it opens, how often, and what its answers change.

const fresh: HintRecord = { notNow: 0, tried: false };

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
    expect(mayOffer(fresh, "cards")).toBe(true);
    expect(mayOffer(fresh, "avatars")).toBe(false);
    let record = fresh;
    for (let game = 1; game <= NOT_NOW_LIMIT; game += 1) {
      expect(mayOffer(record, "cards")).toBe(true);
      record = laterChange(record).portraitsHint;
      expect(record.notNow).toBe(game);
    }
    expect(NOT_NOW_LIMIT).toBe(3);
    expect(mayOffer(record, "cards")).toBe(false);
    expect(mayOffer(tryChange(fresh).portraitsHint, "cards")).toBe(false);
  });

  it("keeps its record through a reset to the defaults, and reads a bad record back as fresh", () => {
    const kept = { ...DEFAULT_SETTINGS, portraitsHint: { notNow: 2, tried: false } };
    expect(restoreDefaults(kept).portraitsHint).toEqual({ notNow: 2, tried: false });
    expect(parseSettings({ portraitsHint: { notNow: 2, tried: true } }).portraitsHint).toEqual({ notNow: 2, tried: true });
    expect(parseSettings({ portraitsHint: { notNow: -1, tried: "yes" } }).portraitsHint).toEqual(fresh);
    expect(parseSettings({}).portraitsHint).toEqual(fresh);
    expect(parseSettings(JSON.parse(JSON.stringify(kept))).portraitsHint).toEqual({ notNow: 2, tried: false });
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
    tableSettings.getState().update(laterChange(tableSettings.getState().settings.portraitsHint));
    expect(tableSettings.getState().settings.tableLook).toBe("cards");
    expect(tableSettings.getState().settings.portraitsHint).toEqual({ notNow: 1, tried: false });
  });
});
