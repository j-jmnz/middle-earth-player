import { describe, expect, it } from "vitest";

import { addProgression, archiveProgression, nextProgressionName, parseProgressions, progressionOf, progressionsRow, removeProgression, renameProgression, restoreProgression, skipStep, PROGRESSION_NAME_MAX } from "./row.ts";
import { PATH, progression } from "./test-kit.ts";

describe("the saved row", () => {
  it("is no progression when there is no row or it does not read", () => {
    expect(parseProgressions(null)).toEqual([]);
    expect(parseProgressions({ progressions: "x" })).toEqual([]);
    expect(parseProgressions({ nope: 1 })).toEqual([]);
    // One item a build cannot read does not take the others with it.
    const good = progression({ id: "good" });
    const kept = parseProgressions({ progressions: [{ id: "bad", name: 3 }, good, "junk", { ...good, id: "newer", sagas: "maybe" }] });
    expect(kept.map((item) => item.id)).toEqual(["good"]);
  });

  it("reads back what it wrote, a duplicate id once and a blank name as Progression", () => {
    const list = [progression({ id: "a", name: "First" }), progression({ id: "b", name: "Second", skipped: ["o"], sagas: true, cards: "cycle", start: "b" })];
    expect(parseProgressions(progressionsRow(list))).toEqual(list);
    const read = parseProgressions({ progressions: [{ ...list[0], name: "  " }, { ...list[0], name: "Again" }] });
    expect(read).toHaveLength(1);
    expect(read[0]?.name).toBe("Progression");
  });

  it("keeps a path id it does not know", () => {
    const row = progressionsRow(addProgression([], { id: "a", path: { ...PATH, id: "a-later-path" }, sagas: false, deckList: "l" }));
    expect(parseProgressions(row)[0]?.path).toBe("a-later-path");
    expect(progressionsRow(parseProgressions(row))).toEqual(row);
  });

  it("reads a row saved before the choice of how the cards open as pack by pack", () => {
    const { cards, ...old } = progression({ id: "old" });
    expect(cards).toBe("pack");
    expect(parseProgressions({ progressions: [old] })).toEqual([progression({ id: "old" })]);
  });

  it("keeps when a progression was archived, and reads a time that is not one as not archived", () => {
    const list = [progression({ id: "a", archivedAt: 5 }), progression({ id: "b" })];
    expect(parseProgressions(progressionsRow(list))).toEqual(list);
    expect(parseProgressions({ progressions: [{ ...list[0], archivedAt: "yesterday" }] })).toEqual([progression({ id: "a" })]);
  });

  it("cuts a long name", () => {
    const [one] = parseProgressions({ progressions: [{ ...progression(), name: "x".repeat(100) }] });
    expect(one?.name).toHaveLength(PROGRESSION_NAME_MAX);
  });
});

describe("the changes a screen makes", () => {
  it("names the first Progression and the next Progression 2, the first name not in use", () => {
    expect(nextProgressionName([])).toBe("Progression");
    const one = addProgression([], { id: "a", path: PATH, sagas: false, deckList: "l1" });
    expect(one[0]?.name).toBe("Progression");
    const two = addProgression(one, { id: "b", path: PATH, sagas: true, deckList: "l2" });
    expect(two[1]?.name).toBe("Progression 2");
    expect(removeProgression(two, "a").length).toBe(1);
    expect(nextProgressionName(removeProgression(two, "a"))).toBe("Progression");
  });

  it("starts at the first step, or at a step of the path, and keeps the choices", () => {
    expect(addProgression([], { id: "a", path: PATH, sagas: true, deckList: "l" })[0]).toEqual({ id: "a", name: "Progression", path: "test", sagas: true, cards: "pack", start: "a", skipped: [], deckList: "l" });
    expect(addProgression([], { id: "a", path: PATH, sagas: false, start: "c", deckList: "l" })[0]?.start).toBe("c");
    expect(addProgression([], { id: "a", path: PATH, sagas: false, start: "nowhere", deckList: "l" })[0]?.start).toBe("a");
    expect(addProgression([], { id: "a", path: PATH, sagas: false, cards: "cycle", deckList: "l" })[0]?.cards).toBe("cycle");
  });

  it("archives one progression and restores it as it was; any other change leaves the list as it was", () => {
    const list = [progression({ id: "a", skipped: ["o"] }), progression({ id: "b" })];
    const archived = archiveProgression(list, "a", 7);
    expect(archived).toEqual([{ ...list[0], archivedAt: 7 }, list[1]]);
    expect(archiveProgression(archived, "a", 9)).toBe(archived);
    expect(archiveProgression(list, "nope", 7)).toBe(list);
    expect(restoreProgression(archived, "a")).toEqual(list);
    expect(restoreProgression(list, "a")).toBe(list);
  });

  it("leaves the list as it was for an id already in use", () => {
    const list = addProgression([], { id: "a", path: PATH, sagas: false, deckList: "l" });
    expect(addProgression(list, { id: "a", path: PATH, sagas: false, deckList: "l" })).toBe(list);
  });

  it("renames, trimmed, and leaves the list as it was for a blank name or an unknown id", () => {
    const list = [progression({ id: "a" })];
    expect(renameProgression(list, "a", "  My   run ")[0]?.name).toBe("My run");
    expect(renameProgression(list, "a", "   ")).toBe(list);
    expect(renameProgression(list, "zzz", "x")).toBe(list);
  });

  it("deletes one progression and leaves the others", () => {
    const list = [progression({ id: "a" }), progression({ id: "b" })];
    expect(removeProgression(list, "a").map((item) => item.id)).toEqual(["b"]);
    expect(removeProgression(list, "zzz")).toBe(list);
    expect(progressionOf(list, "b")?.id).toBe("b");
  });

  it("skips an optional step and brings it back, and refuses any other step", () => {
    const list = [progression({ id: "a" })];
    const skipped = skipStep(list, PATH, "a", "o", true);
    expect(skipped[0]?.skipped).toEqual(["o"]);
    expect(skipStep(skipped, PATH, "a", "o", true)).toBe(skipped);
    expect(skipStep(skipped, PATH, "a", "o", false)[0]?.skipped).toEqual([]);
    expect(skipStep(list, PATH, "a", "b", true)).toBe(list);
    expect(skipStep(list, PATH, "a", "nowhere", true)).toBe(list);
    expect(skipStep(list, PATH, "zzz", "o", true)).toBe(list);
  });

  it("cannot skip a step before the progression's start", () => {
    const list = [progression({ id: "a", start: "c" })];
    expect(skipStep(list, PATH, "a", "o", true)).toBe(list);
  });

  it("never changes the list it was given", () => {
    const list = Object.freeze([progression({ id: "a" })]);
    expect(() => skipStep(list, PATH, "a", "o", true)).not.toThrow();
    expect(list[0]?.skipped).toEqual([]);
  });
});
