import { describe, expect, it } from "vitest";

import { TABLES } from "../../ui/words";
import { copiesLine } from "./card-copies";

const w = TABLES.en;

describe("the card screen's line of copies", () => {
  it("says the copies of an encounter card in the scenario, and of a player card in the deck", () => {
    expect(copiesLine({ copies: "3", copiesIn: "encounterDeck" }, w)).toBe("3 total copies in this scenario");
    expect(copiesLine({ copies: "1", copiesIn: "encounterDeck" }, w)).toBe("1 total copy in this scenario");
    expect(copiesLine({ copies: "2", copiesIn: "deck" }, w)).toBe("2 total copies in this deck");
  });

  it("says nothing for a card opened outside a game, or for parameters that are no count", () => {
    expect(copiesLine({}, w)).toBeNull();
    expect(copiesLine({ copies: "0", copiesIn: "deck" }, w)).toBeNull();
    expect(copiesLine({ copies: "many", copiesIn: "deck" }, w)).toBeNull();
    expect(copiesLine({ copies: "3", copiesIn: "elsewhere" }, w)).toBeNull();
  });
});
