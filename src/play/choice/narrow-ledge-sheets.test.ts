// Rules: ltp.commit-characters, rr.cannot, rr.active-location (data/rules/entries.json); ledger line 905602:A:1.
// The commit window while Narrow Ledge is the active location (Over the Misty Mountains Grim Nightmare): each player commits at most 3 characters. The note says the limit and the count picked, the rows that would pass it are refused with the engine's words,
// and a tap that would pass it is refused, not ignored. The reducer's own refusal stays the last word.
import { describe, expect, it } from "vitest";

import { legalIntents } from "../../rules/engine/legal.ts";
import { reduce } from "../../rules/engine/reduce.ts";
import { syncConstants } from "../../rules/interpret/constants.ts";
import { tableFromLayout } from "../../../test/harness/scene-kit.ts";
import { windowSheet } from "./bar-sheets.ts";
import { highlightKeys } from "../canvas/highlight-of.ts";
import { commitLimitWords } from "./commit-limit.ts";
import { tap, type Choice, type TapContext } from "./table-choice.ts";

const made = tableFromLayout("over-the-misty-mountains-grim", { nightmare: "905601", active: "905602", play: ["ally", "ally", "ally"], phase: "Quest" });
const state = syncConstants({ ...made.state }, made.ctx);
const legal = legalIntents(state, made.ctx);
const names = { card: (id: string) => (state.cards[id]?.code === "905602" ? "Narrow Ledge" : id), line: () => null };
const sheet = windowSheet(state, made.ctx, legal, names);
const context: TapContext = { game: state, ctx: made.ctx, legal, names };
const [hero1, hero2] = state.seats[0].heroes;
const [ally1, ally2] = state.seats[0].play;
const key = { key: sheet.key, ids: [] as readonly string[], shares: [] };

describe("the commit window under Narrow Ledge (905602:A:1)", () => {
  it("905602:A:1 the note says the limit and how many are picked, and refuses the rows that would pass it", () => {
    const some = commitLimitWords(state, made.ctx, sheet, [hero1 ?? "", hero2 ?? ""], names);
    expect(some?.note).toBe("Narrow Ledge: no more than 3 characters for each player (2 picked).");
    expect(some?.refused).toEqual([]);
    const full = commitLimitWords(state, made.ctx, sheet, [hero1 ?? "", hero2 ?? "", ally1 ?? ""], names);
    expect(full?.note).toContain("(3 picked)");
    expect(full?.refused.length).toBeGreaterThan(0);
    expect(full?.refused[0]?.reason).toBe("Narrow Ledge: each player commits no more than 3 characters");
  });

  it("905602:A:1 a tap on a 4th character is refused with the engine's words, and the 3 picked are a set the reducer accepts", () => {
    const three: Choice = { ...key, ids: [hero1 ?? "", hero2 ?? "", ally1 ?? ""] };
    expect(tap(sheet, three, ally2 ?? "", context)).toEqual({ kind: "refused", reason: "Narrow Ledge: each player commits no more than 3 characters" });
    expect(reduce(state, { type: "Commit", cardIds: [...three.ids] }, made.ctx).ok).toBe(true);
  });

  it("905602:A:1 dims the refused characters on the table as the tray lists their rows", () => {
    const three: Choice = { ...key, ids: [hero1 ?? "", hero2 ?? "", ally1 ?? ""] };
    const limit = commitLimitWords(state, made.ctx, sheet, three.ids, names);
    const refused = limit?.refused.map((row) => row.id) ?? [];
    expect(refused).toContain(ally2);
    const keys = highlightKeys({ game: state, seat: 0, sheet, choice: three, panel: false, refused });
    expect(keys.muted.split(",")).toEqual(expect.arrayContaining(refused));
  });

  it("905602:A:1 says nothing in a game with no limit", () => {
    const plain = tableFromLayout("over-the-misty-mountains-grim", { play: ["ally"], phase: "Quest" });
    const loose = syncConstants({ ...plain.state }, plain.ctx);
    expect(commitLimitWords(loose, plain.ctx, windowSheet(loose, plain.ctx, legalIntents(loose, plain.ctx), names), [], names)).toBeNull();
  });
});
