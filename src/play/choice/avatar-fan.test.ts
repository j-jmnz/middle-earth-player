import { describe, expect, it } from "vitest";

import { legalIntents } from "../../rules/engine/reduce.ts";
import { updateCard } from "../../rules/core/state.ts";
import { moveCard } from "../../rules/core/zones.ts";
import { idOf, tableFromLayout } from "../../../test/harness/scene-kit.ts";
import { avatarStats } from "../cards/avatar/avatar-stats.ts";
import { fanSlots, fannedOf } from "../layout/avatar-fan.ts";
import { hitSlot, hitBounds } from "../layout/hits.ts";
import { tableLayout, type LayoutViews, type PileViews } from "../layout/layout.ts";
import { footingOf } from "../canvas/avatars/use-avatar-of.ts";
import { PILES, TABLE_ZONES, onTableFor, pileSelector, secondPilesOf, zoneSelector } from "../store/selectors.ts";
import { zoneFactsOf } from "../store/zone-facts.ts";
import { attachedOnAvatar, fanTap } from "../canvas/avatars/avatar-fan-tap.ts";
import { sheetFor } from "./sheets.ts";
import { pickResult } from "./pick-route.ts";
import { dockFor, tappable, type TapContext } from "./table-choice.ts";
import { windowSheet } from "./bar-sheets.ts";

// Rules: rr.attachment-cards, rr.shadow-effects (data/rules/entries.json). The Avatars look draws an attachment as a diamond on its host and a face-down shadow card as
// a disc on its enemy (docs/plans/avatar-table-view.md, Attachments, shadow cards and tokens). A moment that asks about an attachment is answered in two taps:
// the first on the host opens its attachments as a row over it, the second on one of them picks it, through the same pick a card of the table gets.
// Scene: Passage Through Mirkwood in the Planning phase, Steward of Gondor (01026, an Action) on the first hero, a Forest Spider (01096) engaged.

const SCENARIO = "passage-through-mirkwood";
const STEWARD = "01026";
const names = { card: (id: string) => id, line: () => null };

const PLAYER_CARDS = [STEWARD, "02002", "02051", "02026", "01034"];

function scene(extra: Parameters<typeof tableFromLayout>[1] = {}) {
  const made = tableFromLayout(SCENARIO, { phase: "Planning", attached: [{ code: STEWARD, to: "dh1" }], hand: [], ...extra }, { extra: PLAYER_CARDS });
  const host = idOf(made.state, "dh1");
  const steward = idOf(made.state, STEWARD);
  const legal = legalIntents(made.state, made.ctx);
  const sheet = sheetFor(made.state, made.ctx, legal, names) ?? windowSheet(made.state, made.ctx, legal, names);
  return { ...made, host, steward, legal, sheet };
}

// The layout the Avatars look draws, each hero and enemy an avatar.
function laid(made: Pick<ReturnType<typeof scene>, "ctx" | "state">, state = made.state, width = 844, height = 390) {
  const facts = zoneFactsOf(made.ctx.cards);
  const views = Object.fromEntries(TABLE_ZONES.map((zone) => [zone, zoneSelector(zone, 0, facts)(state)])) as unknown as LayoutViews;
  const piles = Object.fromEntries([...PILES, ...secondPilesOf(state)].map((pile) => [pile, pileSelector(pile, 0)(state)])) as unknown as PileViews;
  const of = (card: { id: string }) => footingOf(avatarStats(state, made.ctx, card.id));
  return { views, layout: tableLayout(width, height, views, piles, { scale: 1, avatars: of }) };
}

describe("a moment that asks about an attachment, in the Avatars look", () => {
  it("is answered in two taps: the host opens its attachments, the attachment picks the answer", () => {
    const made = scene();
    const asked = tappable(made.sheet);
    expect(asked.has(made.steward)).toBe(true);
    expect(asked.has(made.host)).toBe(false);
    const attached = (id: string): boolean => attachedOnAvatar(made.state, made.ctx, id);
    // The attachment is on the table with its host (so the choice is not listed on paper); the Cards look keeps it off it.
    expect(onTableFor(made.state, 0, undefined, attached)(made.steward)).toBe(true);
    expect(onTableFor(made.state, 0)(made.steward)).toBe(false);
    // The row is laid out over the host after the table: one disc, a full 44 pt target, found by a tap on its middle.
    const { views, layout } = laid(made);
    const entry = views.play.entries.find((one) => one.card.id === made.host);
    expect(entry).toBeDefined();
    const hostSlot = layout.slots.find((slot) => slot.id === made.host);
    expect(hostSlot?.frame).toBe("hero");
    expect(layout.slots.some((slot) => slot.id === made.steward), "no peek under the avatar").toBe(false);
    const row = fanSlots(hostSlot ?? layout.slots[0]!, entry ? fannedOf(entry) : [], layout.width, 1);
    expect(row.map((slot) => slot.id)).toEqual([made.steward]);
    const disc = row[0]!;
    expect(hitBounds(disc).w).toBeGreaterThanOrEqual(44);
    expect(hitBounds(disc).h).toBeGreaterThanOrEqual(44);
    const reachable = [...layout.slots, ...row];
    expect(reachable[hitSlot(reachable, disc.x + disc.w / 2, disc.y + disc.h / 2)]?.id).toBe(made.steward);
    // First tap: the host, which the moment does not ask about, opens the row. Second tap: the attachment, which `pickResult` answers as it does a card of the table.
    expect(fanTap(made.state, asked, made.host, null, attached)).toBe("open");
    expect(fanTap(made.state, asked, made.host, made.host, attached)).toBe("close");
    expect(fanTap(made.state, asked, made.steward, made.host, attached)).toBe("go");
    expect(fanTap(made.state, asked, "someone-else", made.host, attached)).toBe("drop");
    const table: TapContext = { game: made.state, ctx: made.ctx, legal: made.legal, names };
    const dock = dockFor(made.sheet, { key: made.sheet.key, ids: [], shares: [] }, table, { overlay: false, passLegal: true, surface: "table", single: false, stopPass: null, stopWord: null, free: new Set() });
    expect(pickResult(made.sheet, null, made.steward, table, dock).kind).not.toBe("none");
  });

  it("opens no row for a host whose attachments the moment does not ask about", () => {
    const made = scene();
    const attached = () => true;
    expect(fanTap(made.state, new Set(), made.host, null, attached)).toBe("go");
  });
});

describe("the attachments of an avatar in the layout", () => {
  it("lays the row out over its host, each disc a tap target wide apart and inside the canvas", () => {
    const made = scene({ attached: [{ code: STEWARD, to: "dh1" }, { code: "02002", to: "dh1" }, { code: "02051", to: "dh1" }, { code: "02026", to: "dh1" }] });
    const { views, layout } = laid(made, made.state, 320, 390);
    const entry = views.play.entries.find((one) => one.card.id === made.host);
    const hostSlot = layout.slots.find((slot) => slot.id === made.host);
    const row = fanSlots(hostSlot!, entry ? fannedOf(entry) : [], layout.width, 1);
    expect(row).toHaveLength(4);
    for (const slot of row) {
      expect(slot.underRow).toBe(true);
      expect(slot.x).toBeGreaterThanOrEqual(0);
      expect(slot.x + slot.w).toBeLessThanOrEqual(layout.width);
    }
    const xs = row.map((slot) => slot.x + slot.w / 2);
    for (let at = 1; at < xs.length; at += 1) {
      // On one row discs are 44 pt apart; a wrapped row stands above its neighbour.
      const sameRow = row[at]!.y === row[at - 1]!.y;
      const apart = sameRow ? xs[at]! - xs[at - 1]! : row[at]!.y - row[at - 1]!.y;
      expect(Math.abs(apart)).toBeGreaterThanOrEqual(44 - 1e-9);
    }
    // Every disc is found by a tap on its middle, and a tap in a gap between two rows finds none of them.
    const reachable = [...layout.slots, ...row];
    for (const slot of row) expect(reachable[hitSlot(reachable, slot.x + slot.w / 2, slot.y + slot.h / 2)]?.id).toBe(slot.id);
  });

  it("takes no room for the attachments under an avatar and draws no peek for them", () => {
    const made = scene({ attached: [{ code: STEWARD, to: "dh1" }, { code: "02002", to: "dh1" }] });
    const bare = scene();
    const withTwo = laid(made).layout;
    const withOne = laid(bare).layout;
    expect(withTwo.slots.filter((slot) => slot.kind === "attachment")).toEqual([]);
    expect(withTwo.zones.play).toEqual(withOne.zones.play);
    expect(withTwo.zones.engaged).toEqual(withOne.zones.engaged);
  });
});

describe("the shadow cards of an enemy in the Avatars look", () => {
  // A face-down shadow card (a hand card moved under the enemy) and a face-up one.
  function shadowed(faceUp: boolean) {
    const made = tableFromLayout(SCENARIO, { phase: "Combat", engaged: ["01096"], hand: ["01034"] }, { extra: PLAYER_CARDS });
    const enemy = idOf(made.state, "01096");
    const shadow = idOf(made.state, "01034");
    const state = updateCard(moveCard(made.state, shadow, { zone: "shadow", enemyId: enemy }), shadow, { face: faceUp ? "up" : "down" });
    return { made, enemy, shadow, state };
  }

  it("counts the face-down shadow cards in the enemy's disc and draws no card for them", () => {
    const { made, enemy, shadow, state } = shadowed(false);
    expect(avatarStats(state, made.ctx, enemy)?.shadows).toBe(1);
    const { layout } = laid(made, state);
    expect(layout.slots.some((slot) => slot.id === shadow)).toBe(false);
  });

  it("keeps a face-up shadow card a card beside the enemy and counts it in no disc", () => {
    const { made, enemy, shadow, state } = shadowed(true);
    expect(avatarStats(state, made.ctx, enemy)?.shadows).toBe(0);
    const { layout } = laid(made, state);
    const beside = layout.slots.find((slot) => slot.id === shadow);
    expect(beside?.kind).toBe("shadow");
    const host = layout.slots.find((slot) => slot.id === enemy);
    expect(beside?.x).toBeGreaterThanOrEqual((host?.x ?? 0) + (host?.w ?? 0));
  });
});
