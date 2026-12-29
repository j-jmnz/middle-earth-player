import { afterEach, describe, expect, it, vi } from "vitest";

import { fixtureDefinition } from "../../rules/core/test-fixture.ts";
import { blankScenario, withSeat } from "../../rules/core/state.ts";

import { askedSeat, dialSpeech, dialTap, handHidden, keptPeek, NO_DRAG, NO_HIGHLIGHT, NO_TARGETS, peekSeat, peekWords, seatDial } from "./peek.ts";
import { onScrubCancel, scrubMoved, scrubOpen } from "../canvas/scrub-open.ts";
import { twoHanded } from "./seat-fixture.ts";
import { createTableStore } from "./store.ts";
import { peekTo } from "./use-peek.ts";

// The peek at the other seat (phase 26; docs/brief.md, Table): a view only. The acting seat, the intents and the save never change.
const { state, ctx } = twoHanded();
const solo = blankScenario({ seatCount: 1, seed: 1, definition: fixtureDefinition(["stage"]) });

describe("peekSeat", () => {
  it("is a seat other than the acting one, in a game of two", () => {
    expect(peekSeat(state, 1)).toBe(1);
    expect(peekSeat({ ...state, activeSeat: 1 }, 0)).toBe(0);
  });

  it("is null for no seat, the acting seat (the way back), a seat outside the game and any seat of a solo game", () => {
    expect(peekSeat(state, null)).toBeNull();
    expect(peekSeat(state, 0)).toBeNull();
    expect(peekSeat(state, 2)).toBeNull();
    expect(peekSeat(state, -1)).toBeNull();
    expect(peekSeat(solo, 0)).toBeNull();
    expect(peekSeat(solo, 1)).toBeNull();
  });
});

describe("a tap on a dial", () => {
  it("peeks at a seat that is not shown, and opens the panel of the seat that is", () => {
    expect(dialTap(state, null, 1)).toEqual({ kind: "peek", seat: 1 });
    expect(dialTap(state, null, 0)).toEqual({ kind: "panel" });
    // Peeking at seat 1: its dial is the one shown, so it opens its panel; the acting seat's dial is the way back.
    expect(dialTap(state, 1, 1)).toEqual({ kind: "panel" });
    expect(dialTap(state, 1, 0)).toEqual({ kind: "peek", seat: null });
  });

  it("always opens the panel in a solo game, which has one dial and no peek", () => {
    expect(dialTap(solo, null, 0)).toEqual({ kind: "panel" });
    expect(dialTap(solo, null, 1)).toEqual({ kind: "panel" });
  });
});

describe("the seat that wears the acting mark (issue 745)", () => {
  const role = (game: typeof state, home: number, viewed: number | null, seat: number) => seatDial(game.seatCount, home, viewed, seat, false, game.ally, askedSeat(game)).role;

  it("is the seat asked, in local play and at an online table for the player who waits, the one asked and a spectator", () => {
    const second = { ...state, activeSeat: 1 };
    // Local play: the table draws the seat asked.
    expect([role(second, 1, null, 0), role(second, 1, null, 1)]).toEqual([null, "acting"]);
    // Online, home is the player's own seat (a spectator's is the first): the mark is on the seat asked all the same.
    expect([role(second, 0, null, 0), role(second, 0, null, 1)]).toEqual([null, "acting"]);
    expect([role(state, 0, null, 0), role(state, 0, null, 1)]).toEqual(["acting", null]);
  });

  it("wears both marks while an online player looks at the seat asked, and says so", () => {
    const second = { ...state, activeSeat: 1 };
    expect([role(second, 0, 1, 0), role(second, 0, 1, 1)]).toEqual([null, "both"]);
    expect([role(state, 0, 1, 0), role(state, 0, 1, 1)]).toEqual(["acting", "viewing"]);
    expect(dialSpeech("Threat", 33, "Gimli", "both")).toBe("Threat 33, Gimli, acting, viewing");
  });

  it("keeps the tap hints of the seats that are shown and not shown, whoever is asked", () => {
    expect(seatDial(2, 0, null, 0, false, undefined, 1).hint).toBeNull();
    expect(seatDial(2, 0, null, 1, false, undefined, 1).hint).toBe("Shows Player 2's cards");
  });

  it("is nobody once the game is over, for a seat that is out and in a solo game", () => {
    expect(askedSeat({ ...state, lost: true })).toBeNull();
    expect(askedSeat({ ...state, stageCleared: true })).toBeNull();
    expect(askedSeat(withSeat(state, 0, { ...state.seats[0], eliminated: true }))).toBeNull();
    expect(role(solo, 0, null, 0)).toBeNull();
  });
});

describe("the dials' roles and words", () => {
  it("names the acting seat and the seat viewed, and leaves a seat that is neither bare", () => {
    expect(seatDial(2, 0, null, 0).role).toBe("acting");
    expect(seatDial(2, 0, null, 1).role).toBeNull();
    expect(seatDial(2, 0, 1, 0).role).toBe("acting");
    expect(seatDial(2, 0, 1, 1).role).toBe("viewing");
    expect(seatDial(3, 0, 2, 1).role).toBeNull();
    expect(dialSpeech("Threat", 28, "P1", "acting")).toBe("Threat 28, P1, acting");
    expect(dialSpeech("Threat", 33, "P2", "viewing")).toBe("Threat 33, P2, viewing");
    expect(dialSpeech("Threat", 33, "P2", null)).toBe("Threat 33, P2");
    expect(dialSpeech("Threat", 20, "Threat", null)).toBe("Threat 20");
    expect(dialSpeech("Threat", 41, "P2", "acting", true)).toBe("Threat 41, P2, first player, acting");
    expect(dialSpeech("Threat", 41, "P2", null, true)).toBe("Threat 41, P2, first player");
  });

  it("hints what a tap on a dial that is not shown does, and keeps the panel's hint on the one that is", () => {
    expect(seatDial(2, 0, null, 1).hint).toBe("Shows Player 2's cards");
    expect(seatDial(2, 0, 1, 0).hint).toBe("Shows Player 1's cards");
    expect(seatDial(2, 0, null, 0).hint).toBeNull();
    expect(seatDial(2, 0, 1, 1).hint).toBeNull();
  });

  it("gives a solo dial no role and no peek hint", () => {
    expect(seatDial(1, 0, null, 0)).toEqual({ role: null, hint: null });
  });
});

describe("the banner words", () => {
  it("say whose area this is and who is acting, with the way back", () => {
    expect(peekWords(state, 1)).toEqual({ text: "Viewing Player 2 · Player 1 is acting", back: "Back to Player 1" });
    expect(peekWords({ ...state, activeSeat: 1 }, 0)).toEqual({ text: "Viewing Player 1 · Player 2 is acting", back: "Back to Player 2" });
  });

  it("say an eliminated seat is out of the game", () => {
    const out = withSeat(state, 1, { ...state.seats[1], eliminated: true });
    expect(peekWords(out, 1)).toEqual({ text: "Player 2 is out of the game", back: "Back to Player 1" });
  });

  it("are none when the table shows the acting seat", () => {
    expect(peekWords(state, null)).toBeNull();
    expect(peekWords(state, 0)).toBeNull();
    expect(peekWords(solo, 1)).toBeNull();
  });
});

describe("Open hands at an online table", () => {
  it("leaves the other player's hand undrawn unless the table's option is on, and hides nothing in local play", () => {
    expect(handHidden(0, 1, false)).toBe(true);
    expect(handHidden(0, 1, true)).toBe(false);
    expect(handHidden(0, 0, false)).toBe(false);
    expect(handHidden(null, 1, false)).toBe(false);
    expect(handHidden(null, 0, true)).toBe(false);
  });

  it("says in the peek banner that the hand is open, only while the option is on", () => {
    const names = ["Aragorn", "Gimli"];
    // Open hands off: the hand is not drawn, so the banner says how many cards it holds.
    expect(peekWords(state, 1, 0, names)).toEqual({ text: "Viewing Gimli's area \u00B7 Gimli's hand \u00B7 3 cards", back: "Back to your area" });
    expect(peekWords(state, 1, 0, names, false)?.text).toBe("Viewing Gimli's area \u00B7 Gimli's hand \u00B7 3 cards");
    expect(peekWords(state, 1, 0, names, true)).toEqual({ text: "Viewing Gimli's area \u00B7 Open hands", back: "Back to your area" });
    // Local play names no home seat, and its banner is the same with the flag on.
    expect(peekWords(state, 1, undefined, undefined, true)?.text).toBe("Viewing Player 2 \u00B7 Player 1 is acting");
  });

  it("hides both hands from a spectator unless the option is on, and names the home seat in the way back", () => {
    expect(handHidden(0, 0, false, true)).toBe(true);
    expect(handHidden(0, 1, false, true)).toBe(true);
    expect(handHidden(0, 0, true, true)).toBe(false);
    expect(handHidden(0, 1, true, true)).toBe(false);
    const names = ["Aragorn", "Gimli"];
    expect(peekWords(state, 1, 0, names, false, true)).toEqual({ text: "Viewing Gimli's area \u00B7 Gimli's hand \u00B7 3 cards", back: "Back to Aragorn's area" });
  });

  it("keeps the option as UI-only state: it moves nothing in the game and a repeat changes nothing", () => {
    const store = createTableStore({ ctx, game: state });
    expect(store.getState().openHands).toBe(false);
    const before = store.getState();
    store.getState().setOpenHands(true);
    expect(store.getState().openHands).toBe(true);
    expect(store.getState().game).toBe(before.game);
    const now = store.getState();
    store.getState().setOpenHands(true);
    expect(store.getState()).toBe(now);
  });
});

describe("while peeking the canvas marks nothing", () => {
  it("has no glow, no pick, no mark and no dim, nothing to drag and no drop target", () => {
    expect(NO_HIGHLIGHT.tappable.size + NO_HIGHLIGHT.picked.size + NO_HIGHLIGHT.marks.size + NO_HIGHLIGHT.muted.size).toBe(0);
    expect(NO_HIGHLIGHT.dimOthers).toBe(false);
    expect(NO_HIGHLIGHT.share).toBeNull();
    expect(NO_DRAG).toEqual([]);
    expect(NO_TARGETS).toEqual([]);
  });
});

describe("the table store's viewed seat", () => {
  it("is null when the table opens, and a peek sets only it", () => {
    const store = createTableStore({ ctx, game: state });
    expect(store.getState().viewedSeat).toBeNull();
    const before = store.getState().game;
    store.getState().peek(1);
    expect(store.getState().viewedSeat).toBe(1);
    // Nothing of the game moved, and nobody else's turn came.
    expect(store.getState().game).toBe(before);
    expect(store.getState().game.activeSeat).toBe(0);
    expect(store.getState().history).toHaveLength(0);
    store.getState().peek(null);
    expect(store.getState().viewedSeat).toBeNull();
  });

  it("takes no peek at the acting seat, a seat outside the game or in a solo game", () => {
    const store = createTableStore({ ctx, game: state });
    store.getState().peek(0);
    expect(store.getState().viewedSeat).toBeNull();
    store.getState().peek(2);
    expect(store.getState().viewedSeat).toBeNull();
    const alone = createTableStore({ ctx, game: solo });
    alone.getState().peek(1);
    expect(alone.getState().viewedSeat).toBeNull();
  });

  it("ends when Undo goes back to an earlier state (the next-state cases are in table-choice.test.ts)", () => {
    const store = createTableStore({ ctx, game: state });
    expect(store.getState().dispatch({ type: "Pass" })).toBe(true);
    store.getState().peek(0);
    expect(store.getState().viewedSeat).toBe(0);
    expect(store.getState().undo()).toBe(true);
    expect(store.getState().viewedSeat).toBeNull();
  });
});

describe("a peek while a hand scrub is open", () => {
  afterEach(() => {
    onScrubCancel(null);
    scrubMoved(-1, false);
  });

  it("cancels the scrub first, and nothing is sent", () => {
    const store = createTableStore({ ctx, game: state });
    const cancel = vi.fn();
    onScrubCancel(cancel);
    scrubMoved(0, true, true);
    expect(scrubOpen()).toBe(true);
    const before = store.getState().game;
    peekTo(store, 1);
    expect(cancel).toHaveBeenCalledTimes(1);
    expect(scrubOpen()).toBe(false);
    expect(store.getState().viewedSeat).toBe(1);
    expect(store.getState().game).toBe(before);
  });

  it("leaves a scrub alone when the shown seat does not change", () => {
    const store = createTableStore({ ctx, game: state });
    const cancel = vi.fn();
    onScrubCancel(cancel);
    scrubMoved(0, true, true);
    peekTo(store, 0);
    peekTo(store, null);
    expect(cancel).not.toHaveBeenCalled();
    expect(scrubOpen()).toBe(true);
  });

  it("is cancelled again when the peek ends while it is open", () => {
    const store = createTableStore({ ctx, game: state });
    store.getState().peek(1);
    const cancel = vi.fn();
    onScrubCancel(cancel);
    scrubMoved(1, true, true);
    peekTo(store, null);
    expect(cancel).toHaveBeenCalledTimes(1);
    expect(store.getState().viewedSeat).toBeNull();
  });
});

// What a move that comes in does to the peek (docs/design-system-table.md, Peeking at the other seat): local play ends it, an online table keeps it.
describe("keptPeek", () => {
  const at = { online: true, spectating: false, viewed: 1, waited: true, waits: false, back: false };

  it("ends the peek in local play", () => {
    expect(keptPeek({ ...at, online: false })).toBeNull();
  });

  it("keeps the look through every move at an online table", () => {
    expect(keptPeek(at)).toBe(1);
    expect(keptPeek({ ...at, viewed: null })).toBeNull();
  });

  it("brings the player back only when the setting is on and the decision comes to them", () => {
    expect(keptPeek({ ...at, back: true })).toBeNull();
    expect(keptPeek({ ...at, back: true, waited: false })).toBe(1);
    expect(keptPeek({ ...at, back: true, waits: true })).toBe(1);
  });

  it("keeps a spectator's look whatever the setting", () => {
    expect(keptPeek({ ...at, spectating: true, back: true })).toBe(1);
  });
});
