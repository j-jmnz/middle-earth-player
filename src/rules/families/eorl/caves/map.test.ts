import { describe, expect, it } from "vitest";

import { idOf, tableFromLayout } from "../../../../../test/harness/scene-kit.ts";
import { allReachable, caveOfSeat, connected, connectedTo, distance, inLeftHalf, movedThisRound, neighbors, swapCells, within } from "./map.ts";

// Rules: alep.cave, alep.caves-adjacent-connected, alep.caves-map-setup; ledger lines 304130:A:1 to 304141:A:2 and the borders of the caves (docs/scenarios/oaths-of-the-rohirrim/the-glittering-caves.md, Data from the pictures).
// The default layout is the cave codes in order: Fork Dead-End Tunnel Jewelled / Vast Crossroads Dark-Pit Locked-Door / Secret Guarded Stairwell Opening.
const open = (caves = {}) => tableFromLayout("the-glittering-caves", { stage: "304142", caves } as never);
const id = (made: ReturnType<typeof open>, code: string): string => idOf(made.state, code);

describe("the Caves Map geometry", () => {
  it("holds twelve caves in 4 columns by 3 rows, in zone cavesMap", () => {
    const made = open();
    expect(made.state.caves?.cells).toHaveLength(12);
    expect(made.state.cards[id(made, "304130")]?.zone).toBe("cavesMap");
  });

  it("names orthogonal neighbours, never diagonals", () => {
    const made = open();
    const caves = made.state.caves!;
    expect(neighbors(caves, id(made, "304130")).sort()).toEqual([id(made, "304131"), id(made, "304134")].sort());
    expect(neighbors(caves, id(made, "304135"))).toHaveLength(4);
    expect(distance(caves, id(made, "304130"), id(made, "304135"))).toBe(2);
    expect(distance(caves, id(made, "304130"), id(made, "304141"))).toBe(5);
  });

  it("connects two adjacent caves only when both faces show a path on the shared border", () => {
    const made = open();
    const link = (a: string, b: string): boolean => connected(made.state, made.cards, id(made, a), id(made, b));
    expect(link("304130", "304131")).toBe(true); // Fork E, Dead End W
    expect(link("304131", "304132")).toBe(false); // Dead End has no E border
    expect(link("304132", "304133")).toBe(true); // Tunnel E, Jewelled Cavern W
    expect(link("304132", "304136")).toBe(false); // Tunnel has no S border
    expect(link("304130", "304135")).toBe(false); // diagonal: not adjacent
    expect(connectedTo(made.state, made.cards, id(made, "304130")).sort()).toEqual([id(made, "304131"), id(made, "304134")].sort());
  });

  it("reads the left half as columns 1 and 2", () => {
    const made = open();
    const caves = made.state.caves!;
    expect([inLeftHalf(caves, id(made, "304131")), inLeftHalf(caves, id(made, "304132")), inLeftHalf(caves, id(made, "304138"))]).toEqual([true, false, true]);
  });

  it("tests that every cave is reachable from the top-left cave through connected caves", () => {
    const made = open();
    expect(allReachable(made.state, made.cards)).toBe(false);
    // A fixed pseudo-random order of the twelve caves reaches a connected map within a few thousand tries.
    let seed = 7;
    const next = (): number => {
      seed = (seed * 1103515245 + 12345) % 2147483648;
      return seed;
    };
    const codes = Array.from({ length: 12 }, (_, at) => String(304130 + at));
    let found: string[] | null = null;
    for (let tries = 0; tries < 20000 && !found; tries += 1) {
      const order = [...codes];
      for (let at = order.length - 1; at > 0; at -= 1) {
        const other = next() % (at + 1);
        [order[at], order[other]] = [order[other]!, order[at]!];
      }
      if (allReachable(open({ cells: order }).state, made.cards)) found = order;
    }
    expect(found).not.toBeNull();
  });

  it("swaps two caves in the grid and nothing else: a token stays on its cave card", () => {
    const made = open({ at: ["304130"] });
    const caves = made.state.caves!;
    const swapped = swapCells(caves, id(made, "304130"), id(made, "304131"));
    expect(swapped.cells[0]).toBe(id(made, "304131"));
    expect(swapped.cells[1]).toBe(id(made, "304130"));
    expect(swapped.at).toEqual(caves.at);
    expect(distance(swapped, id(made, "304130"), id(made, "304131"))).toBe(1);
  });

  it("finds caves within two grid steps, and the cave and moved state of a seat", () => {
    const made = open({ at: ["304135"], movedIn: [1] });
    expect(within(made.state.caves!, id(made, "304130"), 2)).toHaveLength(5);
    expect(caveOfSeat(made.state, 0)).toBe(id(made, "304135"));
    expect(movedThisRound({ ...made.state, round: 1 }, 0)).toBe(true);
    expect(movedThisRound({ ...made.state, round: 2 }, 0)).toBe(false);
  });
});
