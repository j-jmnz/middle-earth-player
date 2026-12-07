// Rules: alep.loot-piles (data/rules/entries.json). The cards of a loot pile under an engaged enemy are one counted peek, however many lie there, so a long pile never pushes the heroes off the screen (Ambush at Erelas); an attachment peeks as before.
import { describe, expect, it } from "vitest";

import type { CardInstance } from "../../rules/core/state.ts";

import { tableLayout, type LayoutViews, type PileViews } from "./layout.ts";
import { PILES, TABLE_ZONES, type PileView, type ZoneEntry, type ZoneView } from "../store/selectors.ts";

const card = (id: string, zone: CardInstance["zone"], extra: Partial<CardInstance> = {}): CardInstance => ({
  id, code: `c${id}`, zone, exhausted: false, damage: 0, progress: 0, resources: 0, host: null, attachments: [], committed: false, shadowId: null, face: "up", controller: 0, enteredPlay: 0, ...extra,
});
const entry = (c: CardInstance, attached: CardInstance[] = []): ZoneEntry => ({ card: c, attached, paired: [], fight: null });
const pileCards = (host: string, count: number) => Array.from({ length: count }, (_, at) => card(`${host}l${at}`, "under", { host, controller: null, loot: true, owner: at % 2 }));

function layout(engaged: ZoneEntry[], stacks = false) {
  const zones: Record<string, readonly ZoneEntry[]> = { questStage: [entry(card("stage", "questStage"))], staging: [entry(card("s0", "staging"))], engaged, play: [entry(card("p0", "play"))], hand: [entry(card("h0", "hand"))] };
  const views = Object.fromEntries(TABLE_ZONES.map((zone) => [zone, { zone, seat: 0, entries: zones[zone] ?? [] } satisfies ZoneView])) as unknown as LayoutViews;
  const piles = Object.fromEntries(PILES.map((pile) => [pile, { pile, seat: 0, ids: ["x"], top: null } satisfies PileView])) as unknown as PileViews;
  return tableLayout(667, 375, views, piles, { stacks });
}

describe("a loot pile under an engaged enemy", () => {
  it("is one counted peek, the last card placed, and takes no more room than one card", () => {
    const long = layout([entry(card("e", "engaged"), pileCards("e", 6))]);
    const under = long.slots.filter((slot) => slot.kind === "attachment");
    expect(under).toHaveLength(1);
    expect(under[0]).toMatchObject({ id: "el5", stack: 6, loot: true });
    const one = layout([entry(card("e", "engaged"), pileCards("e", 1))]);
    expect(one.slots.filter((slot) => slot.kind === "attachment")).toHaveLength(1);
    expect(one.slots.find((slot) => slot.kind === "attachment")?.stack).toBeUndefined();
    expect(long.zones.play.y).toBe(one.zones.play.y);
  });

  it("leaves the attachments of an enemy peeking each, with the pile counted beside them", () => {
    const attachment = card("a", "attached", { host: "e" });
    const mixed = layout([entry(card("e", "engaged"), [attachment, ...pileCards("e", 3)])]);
    const under = mixed.slots.filter((slot) => slot.kind === "attachment");
    expect(under.map((slot) => slot.id)).toEqual(["a", "el2"]);
    expect(under.map((slot) => slot.stack)).toEqual([undefined, 3]);
  });

  it("peeks every attachment as before when none is a loot card", () => {
    const attached = ["a", "b", "c"].map((id) => card(id, "attached", { host: "e" }));
    expect(layout([entry(card("e", "engaged"), attached)]).slots.filter((slot) => slot.kind === "attachment")).toHaveLength(3);
  });
});
