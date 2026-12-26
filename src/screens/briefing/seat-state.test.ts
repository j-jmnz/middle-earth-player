import { describe, expect, it } from "vitest";

import { briefingBurglarOn, briefingMirrorOn, burglarChoice, burglarOffered, keptBurglar, mirrorOffered, seatFolded, seatRowFold, seatState, type SeatStateInput } from "./seat-state";

const deck = { id: "d1", heroes: ["h1", "h2", "h3"] };
const base: SeatStateInput = { seeded: "ready", deck, fallen: [], nameOf: (code) => `Hero ${code}`, readiness: new Map([["d1", { ready: true, text: "" }]]), short: null, missingRingBearer: false };

describe("a briefing seat's folded state", () => {
  it("says Ready, or the short line, for a deck that can be dealt", () => {
    expect(seatState(base)).toEqual({ text: "Ready", attention: false });
    expect(seatState({ ...base, short: "47 of 50 cards" })).toEqual({ text: "47 of 50 cards", attention: false });
  });

  it("needs attention with no deck, a deck that is not ready, a fallen hero or no Ring-bearer", () => {
    expect(seatState({ ...base, deck: null })).toEqual({ text: "No deck yet", attention: true });
    expect(seatState({ ...base, readiness: new Map([["d1", { ready: false, text: "Needs a hero" }]]) })).toEqual({ text: "Needs a hero", attention: true });
    expect(seatState({ ...base, readiness: new Map() })).toEqual({ text: "Not ready", attention: true });
    expect(seatState({ ...base, fallen: ["h2"] })).toEqual({ text: "Hero h2 fell: choose a new hero", attention: true });
    expect(seatState({ ...base, fallen: ["h1", "h3"] }).text).toBe("Hero h1, Hero h3 fell: choose new heroes");
    expect(seatState({ ...base, missingRingBearer: true })).toEqual({ text: "Needs a Ring-bearer", attention: true });
  });

  it("asks nothing while the starter decks load", () => {
    expect(seatState({ ...base, seeded: "pending", deck: null })).toEqual({ text: "Loading", attention: false });
  });

  it("opens a seat that needs attention whatever its stored fold", () => {
    expect(seatFolded(true, seatState(base))).toBe(true);
    expect(seatFolded(true, seatState({ ...base, deck: null }))).toBe(false);
    expect(seatFolded(false, seatState(base))).toBe(false);
  });
});

describe("a small phone's seat row", () => {
  const ready = seatState(base);
  const row = { picked: false, changing: false, listOpen: false, hasDecks: true, stored: true, state: seatState({ ...base, deck: null }) };

  it("keeps the list of an empty seat folded until its row is tapped", () => {
    expect(seatRowFold(row)).toEqual({ folded: true, toggles: true });
    expect(seatRowFold({ ...row, listOpen: true })).toEqual({ folded: false, toggles: true });
  });

  it("shows the way out at once where no deck is saved", () => {
    expect(seatRowFold({ ...row, hasDecks: false })).toEqual({ folded: false, toggles: false });
  });

  it("follows a picked deck's stored fold, also for a deck the editor hands back while the list was open", () => {
    expect(seatRowFold({ ...row, picked: true, state: ready })).toEqual({ folded: true, toggles: true });
    expect(seatRowFold({ ...row, picked: true, listOpen: true, state: ready })).toEqual({ folded: true, toggles: true });
    expect(seatRowFold({ ...row, picked: true, stored: false, state: ready })).toEqual({ folded: false, toggles: true });
  });

  it("stays open, with nothing to fold, while the deck is changed or needs the player", () => {
    expect(seatRowFold({ ...row, picked: true, changing: true, state: ready })).toEqual({ folded: false, toggles: false });
    expect(seatRowFold({ ...row, picked: true, state: seatState({ ...base, missingRingBearer: true }) })).toEqual({ folded: false, toggles: false });
  });
});

describe("a waiting room's Master Burglar (503071:A:2)", () => {
  it("is offered only when both seats are seated and read the deck field", () => {
    expect(burglarOffered([true, true], 2)).toBe(true);
    expect(burglarOffered([true, false], 2)).toBe(false);
    expect(burglarOffered([true], 1)).toBe(false);
    expect(burglarOffered(undefined, 2)).toBe(false);
  });
});

describe("a briefing's Master Burglar control (503071:A:2)", () => {
  it("is absent in a build that shows no fan-made content", () => {
    expect(burglarChoice(false, ["h1"], null, () => {})).toBeUndefined();
    expect(burglarChoice(true, ["h1"], undefined, () => {})).toMatchObject({ heroes: ["h1"], value: null });
  });
});

describe("a seat's Master Burglar hero (503071:A:2)", () => {
  it("stays while the seat plays the hero and goes when a swap or another deck takes it out", () => {
    expect(keptBurglar("h1", ["h1", "h2"])).toBe("h1");
    expect(keptBurglar("h1", ["h9", "h2"])).toBeNull();
    expect(keptBurglar(null, ["h1"])).toBeNull();
  });
});

describe("a briefing's Master Burglar at an Online table (503071:A:2)", () => {
  it("is on only for a local table in a build with fan-made content, so the briefing never sends the field online", () => {
    expect(briefingBurglarOn(true, false)).toBe(true);
    expect(briefingBurglarOn(true, true)).toBe(false);
    expect(briefingBurglarOn(false, false)).toBe(false);
    expect(burglarChoice(briefingBurglarOn(true, true), ["h1"], "h1", () => {})).toBeUndefined();
  });
});

describe("the Mirror log's control (alep.the-mirror-of-galadriel-earning-a-boon)", () => {
  it("shows in a waiting room only when both seats read the deck field", () => {
    expect(mirrorOffered([true, true], 2)).toBe(true);
    expect(mirrorOffered([true, false], 2)).toBe(false);
    expect(mirrorOffered(undefined, 2)).toBe(false);
  });

  it("shows on the standalone briefing of The Mirror of Galadriel in a build with fan-made content, and not at an online table", () => {
    expect(briefingMirrorOn(true, false, "the-mirror-of-galadriel")).toBe(true);
    expect(briefingMirrorOn(false, false, "the-mirror-of-galadriel")).toBe(false);
    expect(briefingMirrorOn(true, true, "the-mirror-of-galadriel")).toBe(false);
    expect(briefingMirrorOn(true, false, "alep-the-hobbit")).toBe(false);
  });
});
