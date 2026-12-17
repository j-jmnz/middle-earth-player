import { describe, expect, it } from "vitest";

import type { OnlineStore } from "../../../campaign/online";
import type { Prepared } from "../../../play/store/prepared";
import { twoHanded } from "../../../play/store/seat-fixture";
import { createTableStore } from "../../../play/store/store";
import { pointCard, pointSpot, readerActions, runRow, type Acts } from "./layer-actions";
import type { PreparedHolder } from "./prepared";

const { state, ctx } = twoHanded();

function rig(allowed: boolean, held: Prepared | null = null) {
  const calls: string[] = [];
  const store = { point: (at: string) => (calls.push(`point ${at}`), allowed), pointSpot: (spot: string) => (calls.push(`spot ${spot}`), allowed) } as unknown as OnlineStore;
  const holder = { set: (next: Prepared | null) => void calls.push(`set ${JSON.stringify(next)}`) } as unknown as PreparedHolder;
  const acts: Acts = { store, table: createTableStore({ ctx, game: state }), holder, held, round: 3, sent: (at) => void calls.push(`echo ${at}`), refused: () => void calls.push("refused") };
  return { calls, acts };
}

describe("a Point of this player's", () => {
  it("shows its echo when it went, at a card and at a place", () => {
    const { calls, acts } = rig(true);
    pointCard(acts, "i1");
    pointSpot(acts, "deck:0");
    expect(calls).toEqual(["point c:i1", "echo c:i1", "spot deck:0", "echo deck:0"]);
  });

  it("says it did not go when the sender refused it, and shows no echo", () => {
    const { calls, acts } = rig(false);
    pointCard(acts, "i1");
    pointSpot(acts, "staging");
    expect(calls).toEqual(["point c:i1", "refused", "spot staging", "refused"]);
  });
});

describe("the rows that prepare an answer", () => {
  it("set the answer for this round, take a card in and out of the commit, and clear it", () => {
    const { calls, acts } = rig(true);
    runRow(acts, "i1", "defend");
    runRow(acts, "i1", "commit");
    runRow(acts, "i1", "clear");
    expect(calls).toEqual(['set {"kind":"defend","cardId":"i1","round":3}', 'set {"kind":"commit","cardIds":["i1"],"round":3}', "set null"]);
    const held = rig(true, { kind: "commit", cardIds: ["i1"], round: 3 });
    runRow(held.acts, "i1", "uncommit");
    expect(held.calls).toEqual(["set null"]);
  });
});

describe("the actions a screen reader has", () => {
  it("point at a zone or a pile by name, through the same Point", () => {
    const { calls, acts } = rig(true);
    const actions = readerActions(acts, state, ctx, 0, false, ["Aragorn", "Gimli"]);
    expect(actions.ofSpot("staging")).toEqual([{ name: "pointPlace", label: "Point at the staging area" }]);
    expect(actions.ofSpot("deck:0")).toEqual([{ name: "pointPlace", label: "Point at your deck" }]);
    expect(actions.ofSpot("deck:1")).toEqual([{ name: "pointPlace", label: "Point at Gimli's deck" }]);
    actions.runSpot("encounterDeck", "pointPlace");
    expect(calls).toEqual(["spot encounterDeck", "echo encounterDeck"]);
  });

  it("keep the card actions: no View the card, none on a card in a hand", () => {
    const { acts } = rig(true);
    const actions = readerActions(acts, state, ctx, 0, false, ["Aragorn", "Gimli"]);
    const table = Object.values(state.cards).find((card) => card.zone !== "hand");
    const hand = Object.values(state.cards).find((card) => card.zone === "hand");
    expect(actions.of(table?.id ?? "").map((one) => one.name)).toContain("point");
    expect(actions.of(table?.id ?? "").map((one) => one.name)).not.toContain("view");
    expect(actions.of(hand?.id ?? "")).toEqual([]);
  });
});
