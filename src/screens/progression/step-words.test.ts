// The words of a step shown by its name alone (step-words.ts): a Nightmare step says which quests it holds.
import { describe, expect, it } from "vitest";

import { progressionPath } from "../../campaign/progression/paths";
import { wordsNow } from "../../ui/words";
import { bareStepLine } from "./step-words";

const step = (id: string) => progressionPath("original-nightmare").steps.find((one) => one.id === id)!;

describe("the line of a step shown by its name alone", () => {
  it("names the quests of a Nightmare step where another step says its new cards", () => {
    const w = wordsNow();
    const quests = "Passage Through Mirkwood, Journey Along the Anduin, Escape from Dol Guldur";
    expect(bareStepLine({ kind: "nightmare", newCards: 0, step: step("nightmare-core-set") }, w)).toBe(`Nightmare decks · ${quests}`);
    expect(bareStepLine({ kind: "nightmare", newCards: 2, step: step("nightmare-core-set") }, w)).toBe(`Nightmare decks · ${quests} · 2 new player cards`);
    expect(bareStepLine({ kind: "core", newCards: 0, step: step("core-set") }, w)).toBe("Core Set · No new player cards");
  });
});
