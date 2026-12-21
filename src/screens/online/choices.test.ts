// The briefing's choices across the sign-in (docs/brief.md, Screens).
import { describe, expect, it } from "vitest";

import { choicesKeeper } from "./return";
import { keptChoices, readChoices, type BriefingChoices } from "./choices";

const CHOICES: BriefingChoices = { online: true, difficulty: "Nightmare", deckId: "deck-1", ringBearer: "09001", openHands: true, spectators: false, isPublic: true, announce: true };

describe("the briefing's choices", () => {
  it("come back whole through the keeper, once", () => {
    const keeper = choicesKeeper(() => null);
    keeper.keep("a-shadow-of-the-past", keptChoices(CHOICES));
    expect(readChoices(keeper.take("a-shadow-of-the-past"))).toEqual(CHOICES);
    expect(keeper.take("a-shadow-of-the-past")).toBeNull();
  });

  it("read a set kept before the public choice as a private table", () => {
    const { isPublic: _p, announce: _a, ...old } = CHOICES;
    expect(readChoices(old)).toEqual({ ...CHOICES, isPublic: false, announce: false });
    expect(readChoices({ ...old, announce: true })?.announce).toBe(false);
  });

  it("keep the house rule number, and read a set kept before it as the printed number", () => {
    const keeper = choicesKeeper(() => null);
    keeper.keep("a-shadow-of-the-past", keptChoices({ ...CHOICES, difficulty: "Normal", startingResources: 3 }));
    expect(readChoices(keeper.take("a-shadow-of-the-past"))?.startingResources).toBe(3);
    expect(readChoices(keptChoices(CHOICES))).not.toHaveProperty("startingResources");
    expect(readChoices({ ...keptChoices(CHOICES), startingResources: 7 })).not.toHaveProperty("startingResources");
  });

  it("are not read from anything else", () => {
    expect(readChoices(null)).toBeNull();
    expect(readChoices({ ...CHOICES, difficulty: "Hard" })).toBeNull();
    expect(readChoices({ ...CHOICES, deckId: 3 })).toBeNull();
    expect(readChoices({ ...CHOICES, openHands: "yes" })).toBeNull();
    expect(readChoices({ other: true })).toBeNull();
  });
});
