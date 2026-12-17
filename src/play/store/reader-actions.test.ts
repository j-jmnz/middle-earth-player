import { describe, expect, it } from "vitest";

import { publishReaderActions, readerActionsOf, runReaderAction, subscribeReaderActions } from "./reader-actions";
import { twoHanded } from "./seat-fixture";
import { createTableStore } from "./store";

const { state, ctx } = twoHanded();
const made = () => createTableStore({ ctx, game: state });

describe("the screen reader's actions on a card", () => {
  it("are none for a table that registered none, and the layer's once it does", () => {
    const table = made();
    expect(readerActionsOf(table).of("i1")).toEqual([]);
    const ran: string[] = [];
    publishReaderActions(table, { of: (id) => [{ name: "point", label: `Point at ${id}` }], run: (id, name) => void ran.push(`${id}:${name}`), ofSpot: () => [], runSpot: () => undefined });
    expect(readerActionsOf(table).of("i1")).toEqual([{ name: "point", label: "Point at i1" }]);
    readerActionsOf(table).run("i1", "point");
    expect(ran).toEqual(["i1:point"]);
  });

  it("are the layer's Point at a place on a zone's heading or a pile, none before it registers", () => {
    const table = made();
    expect(readerActionsOf(table).ofSpot("staging")).toEqual([]);
    const ran: string[] = [];
    publishReaderActions(table, { of: () => [], run: () => undefined, ofSpot: (spot) => [{ name: "pointPlace", label: `Point at ${spot}` }], runSpot: (spot, name) => void ran.push(`${spot}:${name}`) });
    expect(readerActionsOf(table).ofSpot("deck:0")).toEqual([{ name: "pointPlace", label: "Point at deck:0" }]);
    readerActionsOf(table).runSpot("deck:0", "pointPlace");
    expect(ran).toEqual(["deck:0:pointPlace"]);
  });

  it("tell a reader of each change, keep one table's apart from another's and go when taken away", () => {
    const [a, b] = [made(), made()];
    let calls = 0;
    const off = subscribeReaderActions(a, () => (calls += 1));
    publishReaderActions(a, { of: () => [{ name: "x", label: "X" }], run: () => undefined, ofSpot: () => [], runSpot: () => undefined });
    publishReaderActions(a, null);
    expect(calls).toBe(2);
    expect(readerActionsOf(a).of("i1")).toEqual([]);
    publishReaderActions(b, { of: () => [{ name: "x", label: "X" }], run: () => undefined, ofSpot: () => [], runSpot: () => undefined });
    expect(calls).toBe(2);
    off();
    publishReaderActions(a, null);
    expect(calls).toBe(2);
  });
});

describe("running a reader's action", () => {
  it("opens the card for Show card and leaves the registered actions to the layer", () => {
    const calls: string[] = [];
    const extra = { of: () => [], run: (id: string, name: string) => void calls.push(`run ${id}:${name}`), ofSpot: () => [], runSpot: () => undefined };
    runReaderAction("show", "i1", (id) => void calls.push(`show ${id}`), extra);
    runReaderAction("point", "i1", (id) => void calls.push(`show ${id}`), extra);
    expect(calls).toEqual(["show i1", "run i1:point"]);
  });
});
