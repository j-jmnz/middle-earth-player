import { describe, expect, it } from "vitest";

import { BOOKLETS_GROUP, bytesOf, campaignGroup, deckGroup, groupKind, groupName, MUSIC_GROUP, keysOfCode, keysOfCodes, missingOf, offlineBriefingLine, progressOf, removableKeys, roomFor, ROOM_MARGIN, scenarioCodes, setupWords, sizeWords, statusWords } from "./plan";

const MAP = new Set(["a", "a.B", "a.scene", "b", "c"]);
const has = (key: string) => MAP.has(key);

describe("what a scenario, a campaign and a deck fetch", () => {
  it("names a card's side B and scene only where the map has them", () => {
    expect(keysOfCode("a", has)).toEqual(["a", "a.B", "a.scene"]);
    expect(keysOfCode("b", has)).toEqual(["b"]);
    expect(keysOfCode("zz", has)).toEqual([]);
  });

  it("lists each key once in the order the codes come", () => {
    expect(keysOfCodes(["b", "a", "b"], has)).toEqual(["b", "a", "a.B", "a.scene"]);
  });

  it("reads a scenario's stages, campaign card, encounter cards with their backs and Nightmare cards", () => {
    const codes = scenarioCodes({ stages: ["s1", "s2"], campaignCard: "cc", cards: [{ code: "e1", back: "e1b" }, { code: "e2" }], nightmare: { cards: [{ code: "n1" }], questCards: ["q1"] } });
    expect(codes).toEqual(["s1", "s2", "cc", "e1", "e1b", "e2", "n1", "q1"]);
  });
});

describe("the groups", () => {
  it("names a campaign's and a deck's by id, and the music's and the booklets' by their kind", () => {
    expect(groupKind(campaignGroup("c"))).toBe("campaign");
    expect(groupKind(deckGroup("7"))).toBe("deck");
    expect(groupName(deckGroup("7"))).toBe("7");
    expect(groupKind(MUSIC_GROUP)).toBe("music");
    expect(groupKind(BOOKLETS_GROUP)).toBe("booklets");
    expect(groupKind("musical")).toBeNull();
  });
});

describe("what is on the device and what is left", () => {
  const held = new Set(["a", "b"]);

  it("lists the keys not held and their bytes", () => {
    const keys = ["a", "c", "a.B"];
    expect(missingOf(keys, held)).toEqual(["c", "a.B"]);
    expect(bytesOf(missingOf(keys, held), (key) => (key === "c" ? 100 : null), 7)).toBe(107);
  });

  it("counts progress as the whole percent held", () => {
    expect(progressOf(["a", "b", "c"], held)).toEqual({ total: 3, held: 2, percent: 66 });
    expect(progressOf([], held).percent).toBe(100);
  });

  it("words the status: ready, no room, running, a share kept, stopped, nothing", () => {
    const some = progressOf(["a", "c"], held);
    expect(statusWords(progressOf(["a", "b"], held), false, false, "none")).toBe("Ready offline");
    expect(statusWords(some, true, true, "kept")).toBe("No room for the pictures");
    expect(statusWords(some, true, false, "kept")).toBe("Pictures 50%");
    expect(statusWords(some, false, false, "kept")).toBe("Pictures 50%");
    expect(statusWords(some, false, false, "stopped")).toBe("Pictures 50%, stopped");
    // Pictures held only because another campaign shares them are no download of this one.
    expect(statusWords(some, false, false, "none")).toBe("");
    expect(statusWords(progressOf(["c"], held), false, false, "kept")).toBe("");
  });

  it("says how many cards will be drawn as text, and nothing when all are here", () => {
    expect(offlineBriefingLine(["a", "c", "zz"], has, held)).toBe("You are offline. 1 card will be drawn as text.");
    expect(offlineBriefingLine(["c", "a.B"], (key) => key !== "zz", new Set())).toBe("You are offline. 2 cards will be drawn as text.");
    expect(offlineBriefingLine(["a", "b"], has, held)).toBe("");
  });
});

describe("room and Remove", () => {
  it("fits a download only when it and the margin are under the free room", () => {
    expect(roomFor(10, { usage: 0, quota: 10 + ROOM_MARGIN })).toEqual({ fits: true });
    expect(roomFor(10, { usage: 1, quota: 10 + ROOM_MARGIN })).toEqual({ fits: false, needed: 10, free: 10 + ROOM_MARGIN - 1 });
    expect(roomFor(10, { usage: 5, quota: 1 })).toEqual({ fits: false, needed: 10, free: 0 });
  });

  it("trusts a browser that gives no estimate", () => {
    expect(roomFor(1e12, null)).toEqual({ fits: true });
    expect(roomFor(1e12, {})).toEqual({ fits: true });
  });

  it("deletes only the pictures no other kept group uses", () => {
    expect(removableKeys(["a", "b", "c"], [["b"], ["c", "d"]])).toEqual(["a"]);
    expect(removableKeys(["a"], [])).toEqual(["a"]);
  });
});

describe("sizeWords", () => {
  it("reads megabytes and gigabytes", () => {
    expect(sizeWords(10)).toBe("Under 1 MB");
    expect(sizeWords(30 * 1024 * 1024)).toBe("30 MB");
    expect(sizeWords(1.1 * 1024 * 1024 * 1024)).toBe("1.1 GB");
  });
});

describe("setupWords", () => {
  const half = progressOf(["a", "b"], new Set(["a"]));
  const none = progressOf(["a", "b"], new Set());

  it("never says Pictures again under the Pictures heading", () => {
    for (const progress of [half, none, progressOf(["a"], new Set(["a"]))]) for (const keep of ["none", "kept", "stopped"] as const) expect(setupWords(progress, false, true, true, keep)).not.toMatch(/pictures/i);
  });

  it("says Ready offline for the whole campaign and First scenarios ready offline for what was asked", () => {
    expect(setupWords(progressOf(["a", "b"], new Set(["a", "b"])), true, false, true, "kept")).toBe("Ready offline");
    expect(setupWords(half, true, false, true, "kept")).toBe("First scenarios ready offline");
  });

  it("says Not downloaded yet. while nothing was asked for, else the share on the device", () => {
    expect(setupWords(none, false, false, true, "none")).toBe("Not downloaded yet.");
    expect(setupWords(half, false, true, true, "kept")).toBe("50% on this device");
    expect(setupWords(half, false, false, true, "stopped")).toBe("50% on this device, stopped");
  });

  it("says the download waits for the network when one is wanted offline", () => {
    expect(setupWords(half, false, true, false, "kept")).toBe("50% on this device. The download waits for the network.");
    expect(setupWords(none, false, true, false, "kept")).toBe("0% on this device. The download waits for the network.");
    expect(setupWords(half, false, false, false, "stopped")).toBe("50% on this device, stopped");
  });
});
