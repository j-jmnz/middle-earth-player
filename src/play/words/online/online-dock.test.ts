import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

import { blankScenario } from "../../../rules/core/state.ts";
import { fixtureDefinition } from "../../../rules/core/test-fixture.ts";
import { OTHER_LINES, YOUR_LINES, otherLine } from "./online-dock.ts";

// The dock's line for the other player's decision (docs/brief.md, Screens): every window kind has one, and it names the player.
describe("the dock's line for the other player's decision", () => {
  it("has a line for each kind of window the engine opens", () => {
    const source = readFileSync(new URL("../../../rules/core/window-types.ts", import.meta.url), "utf8");
    const kinds = [...source.matchAll(/kind: "([A-Za-z]+)"/g)].map((match) => match[1]).sort();
    expect(kinds.length).toBeGreaterThan(10);
    expect(Object.keys(OTHER_LINES).sort()).toEqual(kinds);
  });

  it("has a line of what the table asks of the player for each kind too, short and in the imperative", () => {
    expect(Object.keys(YOUR_LINES).sort()).toEqual(Object.keys(OTHER_LINES).sort());
    for (const line of Object.values(YOUR_LINES)) {
      expect(line.length).toBeLessThan(50);
      expect(line.endsWith(".")).toBe(false);
    }
    expect(YOUR_LINES.defense).toBe("Choose a defender");
  });

  it("names the player in every line, in short plain words", () => {
    for (const line of Object.values(OTHER_LINES)) {
      const text = line("Samwise");
      expect(text.startsWith("Waiting for Samwise ")).toBe(true);
      expect(text.length).toBeLessThan(80);
    }
    expect(OTHER_LINES.defense("Sam")).toBe("Waiting for Sam to choose a defender");
  });

  it("reads the asked seat's name at a state, and waits by name when no window is open", () => {
    const state = blankScenario({ seatCount: 2, seed: 1, definition: fixtureDefinition(["stage"]) });
    const asked = { ...state, activeSeat: 1, window: { kind: "defense" as const, enemyId: "e", seat: 1 } };
    expect(otherLine(asked, ["Frodo", "Sam"])).toBe("Waiting for Sam to choose a defender");
    expect(otherLine({ ...asked, window: null }, ["Frodo", "Sam"])).toBe("Waiting for Sam");
    expect(otherLine({ ...asked, window: null }, [])).toBe("Waiting for Player 2");
  });
});
