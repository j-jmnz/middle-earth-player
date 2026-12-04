// The Stops panel's rows (stop-groups.ts): every window once, in round order, each with a title and a note.
import { describe, expect, it } from "vitest";

import { STOP_POINTS } from "../../ui/table-settings.ts";
import { markedStop, stopHint, stopRows } from "./stop-groups.ts";

describe("stop groups", () => {
  it("lists the 13 windows once each, in the order STOP_POINTS keeps", () => {
    expect(stopRows().map((row) => row.id)).toEqual([...STOP_POINTS]);
    expect(STOP_POINTS).toHaveLength(13);
  });

  it("gives every row a title and a note from the rail", () => {
    for (const row of stopRows()) {
      expect(row.title).not.toBe(row.id);
      expect(row.note.length).toBeGreaterThan(0);
    }
  });

  it("names the phase and the attack step in what a screen reader hears", () => {
    const rows = stopRows();
    expect(stopHint(rows.find((row) => row.id === "damage")!)).toMatch(/^Combat, enemy attacks\. /);
    expect(stopHint(rows.find((row) => row.id === "strike")!)).toMatch(/^Combat, your attacks\. /);
    expect(stopHint(rows.find((row) => row.id === "3.3")!)).toMatch(/^Quest\. /);
  });

  it("marks a window only when it is one of the 13", () => {
    expect(markedStop("5.3")).toBe("5.3");
    expect(markedStop("planning")).toBeNull();
    expect(markedStop(null)).toBeNull();
  });
});
