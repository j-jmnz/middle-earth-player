// The table menu's line of a game dealt for a progression (heading.ts): the step the game is of.
import { describe, expect, it } from "vitest";

import { headingOf } from "./heading";

const w = { progBriefingEyebrow: ({ name, step }: { name: string; step: string }) => `${name} · ${step}` };
const head = (path: string, difficulty: "Normal" | "Nightmare") => headingOf({ name: "P", path }, "passage-through-mirkwood", difficulty, w);

describe("the heading of a progression's game", () => {
  it("names the Nightmare step for a game at Nightmare, and the quest's own step otherwise or on a path with no Nightmare step", () => {
    expect(head("original-nightmare", "Nightmare")).toBe("P · Core Set Nightmare Decks");
    expect(head("original-nightmare", "Normal")).toBe("P · Core Set");
    expect(head("original", "Nightmare")).toBe("P · Core Set");
  });
});
