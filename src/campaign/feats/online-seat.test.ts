// Which seat a feat reads on an online run (docs/architecture.md, Run facts): what the player chose (a deck, the heroes) is read from the seat this device played, how the game went from the game.
import { describe, expect, it } from "vitest";

import { earnedIn } from "../../../test/harness/feats/cases.ts";
import { known } from "../../../test/harness/feats/runs.ts";
import { ownSeats } from "../run-facts/run-setup.ts";

const SEATS = [
  { deckId: "deck-a", prebuilt: true, packs: null },
  { deckId: "deck-b", prebuilt: false, packs: null },
];

const online = (own: 0 | 1, over = {}) => known({ seatCount: 2, heroes: [["h-lead-1", "h-lead-2"], ["h-tact-1", "h-tact-2"]], threats: [30, 32], ...over }, {}, { seats: SEATS, own });

describe("ownSeats", () => {
  it("is the seat a device played, or every seat when the run has none", () => {
    expect(ownSeats(["a", "b"], { own: 1 })).toEqual(["b"]);
    expect(ownSeats(["a", "b"], { own: 0 })).toEqual(["a"]);
    expect(ownSeats(["a", "b"], {})).toEqual(["a", "b"]);
    expect(ownSeats(["a"], { own: 1 })).toEqual(["a"]);
  });
});

describe("feats on an online run", () => {
  it("read the player's own heroes: only Leadership heroes is earned by the seat that held them, not by the other", () => {
    expect(earnedIn([online(0)])).toContain("banner-of-leadership");
    expect(earnedIn([online(1)])).not.toContain("banner-of-leadership");
    expect(earnedIn([online(1)])).toContain("edge-of-tactics");
  });

  it("read the player's own deck: Gathering of the Company needs that seat's deck to be changed", () => {
    expect(earnedIn([online(0)])).not.toContain("gathering-of-the-company");
    expect(earnedIn([online(1)])).toContain("gathering-of-the-company");
  });

  it("count the player's own heroes for Back Again: an earlier win with the other player's heroes does not bar it", () => {
    const earlier = online(0, { id: "r1" });
    const later = online(1, { id: "r2" });
    expect(earnedIn([earlier, later])).toContain("back-again");
    const same = online(0, { id: "r3" });
    expect(earnedIn([earlier, same])).not.toContain("back-again");
  });
});
