// The words of the waiting room's count, fellowship panel and deck row.
import { describe, expect, it } from "vitest";

import { dealsIn, deckLine, lobbyLine, sphereChip, threatsValue, uniqueSentence } from "./words";
import { wordsNow } from "../../../ui/words";

const seat = (name: string, over: { hasDeck?: boolean; ready?: boolean } = {}) => ({ name, hasDeck: true, ready: false, ...over });

describe("lobbyLine", () => {
  it("tells each seat what holds the table back, and says the count while the room counts", () => {
    const base = { problem: "No Aragorn twice.", seats: [seat("Anna"), seat("Bo")] as const };
    // The free seat tile says it, so the bar adds nothing.
    expect(lobbyLine({ ...base, mine: 0, wait: "seat", seats: [seat("Anna"), null] })).toBeNull();
    expect(lobbyLine({ ...base, mine: 0, wait: "decks", seats: [seat("Anna"), seat("Bo", { hasDeck: false })] })).toBe("Both players need a deck.");
    expect(lobbyLine({ ...base, mine: 0, wait: "ready" })).toBe("Both players need to be ready.");
    expect(lobbyLine({ ...base, mine: 0, wait: "ready", seats: [seat("Anna", { ready: true }), seat("Bo")] })).toBe("Waiting for Bo to be ready.");
    expect(lobbyLine({ ...base, mine: 0, wait: "cards" })).toBe("No Aragorn twice.");
    expect(lobbyLine({ ...base, mine: 1, wait: "decks", seats: [seat("Anna"), seat("Bo", { hasDeck: false })] })).toBe("Pick a deck, then tap I'm ready.");
    expect(lobbyLine({ ...base, mine: 1, wait: "ready", seats: [seat("Anna"), seat("Bo", { ready: true })] })).toBe("Waiting for Anna to be ready.");
    const both = { ...base, wait: null, seats: [seat("Anna", { ready: true }), seat("Bo", { ready: true })] } as const;
    expect(lobbyLine({ ...both, mine: 1 }, 3, wordsNow())).toBe("The table deals in 3 seconds.");
    expect(lobbyLine({ ...both, mine: 0 }, 1, wordsNow())).toBe("The table deals in 1 second.");
    expect(lobbyLine({ ...both, mine: 0 })).toBe("Both players are ready.");
    expect(lobbyLine({ ...base, mine: null, wait: "ready" })).toBeNull();
  });
});

describe("the count and the panel's words", () => {
  it("names the button that stops the deal", () => {
    expect(wordsNow().onUnreadyButton).toBe("Wait, not ready");
    expect(dealsIn(2, wordsNow())).toBe("The table deals in 2 seconds.");
  });

  it("says the spheres, the threats and the unique cards", () => {
    expect(sphereChip("leadership", 1, wordsNow())).toBe("Leadership 1");
    expect(threatsValue(28, 27, wordsNow())).toBe("28 and 27");
    expect(uniqueSentence(["Gandalf"])).toBe("Gandalf is in both decks. Only one copy of each can be in play.");
    expect(uniqueSentence(["Gandalf", "Steward of Gondor"])).toBe("Gandalf and Steward of Gondor are in both decks. Only one copy of each can be in play.");
    expect(uniqueSentence(["A", "B", "C"])).toBe("A, B and C are in both decks. Only one copy of each can be in play.");
  });

  it("says a deck as its spheres and its size", () => {
    expect(deckLine(["spirit", "leadership", "tactics"], 50)).toBe("Spirit · Leadership · Tactics · 50 cards");
    expect(deckLine([], 1)).toBe("1 card");
  });
});
