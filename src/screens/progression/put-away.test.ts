// Archive, Restore and Delete of a progression (put-away.ts), and where History lists it after each (libraryJourneys).
import { afterEach, beforeEach, describe, expect, it } from "vitest";

import { PATH } from "../../campaign/progression/test-kit";
import { TABLES } from "../../ui/words";
import { progressionStore } from "../data/progression-store";
import { deckListsStore } from "../deck/deck-lists-store";
import { libraryJourneys } from "../history/read";
import { getToast } from "../kit/toast";
import type { Journey } from "./hub";
import { deleteProgression, putAwayProgression } from "./put-away";

const w = TABLES.en;
const held = (id: string) => {
  const found = progressionStore.getState().progressions.find((item) => item.id === id);
  if (!found) throw new Error(`no progression ${id}`);
  return found;
};

beforeEach(() => {
  progressionStore.getState().add({ id: "p1", path: PATH, sagas: false, deckList: "l1" });
  progressionStore.getState().add({ id: "p2", path: PATH, sagas: false, deckList: "l2" });
});
afterEach(() => progressionStore.getState().hydrate([]));

describe("putting a progression away", () => {
  it("archives at once, and Undo in the toast brings it back as it was", () => {
    const before = progressionStore.getState().progressions;
    putAwayProgression(held("p1"), w);
    expect(held("p1").archivedAt).toBeTypeOf("number");
    expect(held("p2").archivedAt).toBeUndefined();
    expect(getToast()?.text).toBe("Archived Progression");
    getToast()?.undo?.();
    expect(progressionStore.getState().progressions).toEqual(before);
  });

  it("restores an archived one, and Undo archives it again at the time it had", () => {
    progressionStore.getState().archive("p1", 7);
    putAwayProgression(held("p1"), w);
    expect(held("p1").archivedAt).toBeUndefined();
    expect(getToast()?.text).toBe("Restored Progression");
    getToast()?.undo?.();
    expect(held("p1").archivedAt).toBe(7);
  });

  it("deletes it with its deck list", () => {
    deckListsStore.getState().add("l1", "Progression", "c", false);
    deleteProgression(held("p1"));
    expect(progressionStore.getState().progressions.map((item) => item.id)).toEqual(["p2"]);
    expect(deckListsStore.getState().lists.some((list) => list.id === "l1")).toBe(false);
  });
});

describe("the progressions History lists", () => {
  it("follow the store after the read: archived, restored, renamed and deleted", () => {
    const games = { open: null, newest: null, last: null, at: 0 };
    const read: Journey[] = [
      { progression: held("p1"), standing: null, games, heroes: [], at: 10 },
      { progression: held("p2"), standing: null, games, heroes: [], at: 20 },
    ];
    const ids = () => {
      const { live, archived } = libraryJourneys(read, progressionStore.getState().progressions);
      return [live.map((item) => item.id), archived.map((item) => item.id)];
    };
    expect(ids()).toEqual([["p2", "p1"], []]);
    progressionStore.getState().archive("p2", 1);
    expect(ids()).toEqual([["p1"], ["p2"]]);
    progressionStore.getState().archive("p1", 2);
    expect(ids()).toEqual([[], ["p1", "p2"]]);
    progressionStore.getState().rename("p1", "My run");
    expect(libraryJourneys(read, progressionStore.getState().progressions).archived[0]?.journey.progression.name).toBe("My run");
    progressionStore.getState().remove("p1");
    expect(ids()).toEqual([[], ["p2"]]);
  });
});
