// The table's names for its places (src/play/layout/spots.ts) and the protocol's closed list (`SPOTS`) are one list: a spot the canvas names must pass the room's schema, and the schema names no spot the table has no word for.
import { describe, expect, it } from "vitest";

import { SPOTS, type Spot as ProtocolSpot } from "../../../campaign/online/protocol";
import type { Spot as TableSpot } from "../../../play/layout/spots";
import { placeName, type PlaceWord } from "../../../play/words/online/signals";

type Same<A, B> = [A] extends [B] ? ([B] extends [A] ? true : never) : never;
const same: Same<TableSpot, ProtocolSpot> = true;

describe("the places of the table", () => {
  it("are the same list on the table and in the protocol", () => {
    expect(same).toBe(true);
  });

  it("each have words, and the seat's own read as yours", () => {
    for (const spot of SPOTS) {
      const [word, seat] = spot.split(":");
      expect(placeName(word as PlaceWord, seat === undefined ? null : { name: "Gimli", mine: seat === "0" })).not.toContain("undefined");
    }
    expect(placeName("engaged", { name: "Gimli", mine: false })).toBe("Gimli's engagement area");
    expect(placeName("discard", { name: "Gimli", mine: true })).toBe("your discard pile");
    expect(placeName("encounterDeck", null)).toBe("the encounter deck");
    expect(placeName("threat", { name: "Gimli", mine: true })).toBe("your threat dial");
    expect(placeName("threat", { name: "Gimli", mine: false })).toBe("Gimli's threat dial");
  });
});
