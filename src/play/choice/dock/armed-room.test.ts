import { readdirSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

import type { Dock, DockButton } from "../table-choice.ts";
import { ARM_LONG_MS, ARM_MS, armMs, armedLines, armedRoom, armedWords, CHARS_PER_LINE, dockArmedLines, lineCount, nameArmed, MAX_LINES, MIN_LINES, quietLabel, waitingLine } from "./armed-room.ts";

// The armed line holds a caution in full at the narrowest dock (phase 22 ux fix): its room is sized to the longest words a dock
// button can say when armed, and is the same before and after arming.
type Row = { name: string; type: string };
function longestName(types: readonly string[]): string {
  const dir = "data/cards";
  const names = readdirSync(dir).flatMap((file) => (JSON.parse(readFileSync(`${dir}/${file}`, "utf8")) as Row[]).filter((card) => types.includes(card.type)).map((card) => card.name));
  return names.reduce((best, name) => (name.length > best.length ? name : best), "");
}

describe("the armed line's room", () => {
  it("counts lines by a word wrap", () => {
    expect(lineCount("Tap again to pass")).toBe(1);
    expect(lineCount("Tap again: Leave undefended. The attack goes undefended.")).toBe(3);
    expect(lineCount("a".repeat(CHARS_PER_LINE * 2 + 1))).toBe(3);
  });

  it("is as many lines as the longest words, none when nothing can be said, and never more than the cap", () => {
    expect(armedLines(["Tap again to pass", null, "The only choice now: one tap sends it"])).toBe(2);
    expect(armedLines(["Tap again to pass", null])).toBe(1);
    expect(armedLines(["Tap again to pass", null, "The only choice now: one tap sends it"], 40)).toBe(1);
    expect(armedLines([null, null])).toBe(MIN_LINES);
    expect(armedLines(["x ".repeat(200)])).toBe(MAX_LINES);
  });

  it("holds the longest loss caution the app builds (a hero or ally that falls and loses the game) within the cap, in full", () => {
    const name = longestName(["hero", "ally"]);
    const caution = `Tap again: ${name} falls and the game is lost`;
    expect(lineCount(caution), `${caution} fits ${MAX_LINES} lines`).toBeLessThanOrEqual(MAX_LINES);
    expect(armedLines([caution, "Tap again: pass until Combat"])).toBeGreaterThanOrEqual(lineCount(caution));
  });

  it("reserves the bar under the text, so arming adds nothing", () => {
    expect(armedRoom(2)).toBe(40);
    // The bar has its 4 pt on a dense dock too: 2 pt of bar and 2 pt clear above the primary.
    expect(armedRoom(2, true)).toBe(40);
    expect(armedRoom(3)).toBeGreaterThan(armedRoom(2));
  });

  it("drops the lead-in on a dense dock only from a consequence clause, and only when that takes a line off", () => {
    const clause = "Tap again: Sam Gamgee falls and the game is lost";
    expect(lineCount(clause)).toBe(3);
    expect(armedWords(clause, true)).toBe("Sam Gamgee falls and the game is lost");
    expect(lineCount(armedWords(clause, true))).toBe(2);
    // Not dense, no saving, a bare label and a clause with no loss all keep the words they have.
    expect(armedWords(clause, false)).toBe(clause);
    expect(armedWords("Tap again: Leave undefended", true)).toBe("Tap again: Leave undefended");
    expect(armedWords("Tap again: use it now and every time", true)).toBe("Tap again: use it now and every time");
    const same = `Tap again: ${longestName(["hero", "ally"])} falls and the game is lost`;
    expect(armedWords(same, true).endsWith("falls and the game is lost")).toBe(true);
  });
});

describe("the armed wait", () => {
  it("is 3 s, or 10 s while a screen reader speaks, on Standard", () => {
    expect(armMs("standard", false)).toBe(ARM_MS);
    expect(armMs("standard", true)).toBe(ARM_LONG_MS);
  });

  it("is 10 s on Long whatever the reader says", () => {
    expect(armMs("long", false)).toBe(10000);
    expect(armMs("long", true)).toBe(10000);
  });

  it("has no limit on No limit", () => {
    expect(armMs("none", false)).toBeNull();
    expect(armMs("none", true)).toBeNull();
  });
});

describe("the waiting line", () => {
  const dock = (over: Partial<Dock>): Dock => ({ primary: null, why: null, secondary: [], single: false, ...over });

  it("says why the primary waits, or that one tap sends the only choice", () => {
    expect(waitingLine(dock({ why: "Tap a glowing card." }))).toBe("Tap a glowing card.");
    expect(waitingLine(dock({ single: true }))).toBe("The only choice now: one tap sends it");
    expect(waitingLine(dock({}))).toBeNull();
  });

  it("says nothing and holds no room on a quiet dock", () => {
    const quiet = dock({ why: "Tap a glowing card.", quiet: true });
    expect(waitingLine(quiet)).toBeNull();
    expect(dockArmedLines(quiet, false)).toBe(MIN_LINES);
    expect(waitingLine(dock({ single: true, quiet: true }))).toBeNull();
  });

  it("gives a quiet dock's line to a screen reader in the primary's label, and only there", () => {
    const primary: DockButton = { label: "Choose", arm: false, testID: "choose", action: { kind: "passToStop" } };
    expect(quietLabel(dock({ primary, why: "Tap a glowing card.", quiet: true }))).toBe("Choose. Tap a glowing card.");
    expect(quietLabel(dock({ primary, single: true, quiet: true }))).toBe("Choose. The only choice now: one tap sends it");
    expect(quietLabel(dock({ primary, single: true }))).toBeUndefined();
    expect(quietLabel(dock({ primary, quiet: true }))).toBeUndefined();
  });
});

describe("the armed line of a button that is not the primary", () => {
  const button = (label: string, arm: boolean, armed?: string): DockButton => ({ label, arm, testID: label, action: { kind: "passToStop" }, ...(armed ? { armed } : {}) });
  const dockOf = (primary: DockButton, ...secondary: DockButton[]): Dock => ({ primary, secondary, why: null, single: false });

  const secondaryOf = (dock: Dock) => nameArmed(dock).secondary[0]?.armed;

  it("names itself when the primary sends on its first press (a lone Response picked: Use)", () => {
    const pass = button("Pass", true, "Tap again: pass without it");
    expect(secondaryOf(dockOf(button("Use", false), pass))).toBe("Tap Pass again: pass without it");
    expect(secondaryOf(dockOf(button("Use", false), button("Always use", true)))).toBe("Tap Always use again");
  });

  it("keeps the usual words when the primary is the armed one, there is none, or the button does not arm", () => {
    const pass = button("Pass", true, "Tap again: pass without it");
    const armedPrimary = dockOf(button("Use", true), pass);
    expect(nameArmed(armedPrimary)).toBe(armedPrimary);
    const none: Dock = { primary: null, secondary: [pass], why: null, single: false };
    expect(nameArmed(none)).toBe(none);
    const plain = button("More", false);
    expect(nameArmed(dockOf(button("Use", false), plain)).secondary[0]).toBe(plain);
  });

  it("holds the longer named line in the room, so arming moves nothing", () => {
    const pass = button("Pass", true, "Tap again: pass without it");
    const dock = nameArmed(dockOf(button("Use", false), pass));
    expect(dockArmedLines(dock, false, 20)).toBe(lineCount("Tap Pass again: pass without it", 20));
  });
});
