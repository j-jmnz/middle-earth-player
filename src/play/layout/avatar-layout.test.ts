import { readFileSync, writeFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

import type { CardInstance } from "../../rules/core/state.ts";
import type { ZoneEntry } from "../store/selectors.ts";
import { avatarPlayPlan } from "./avatar-play.ts";
import { choices, chooseFor, frameBox, fullStripFits, pieceOf, stripWidth, unitOf, UNIT_MAX, type AvatarOf } from "./avatar-rows.ts";
import { CROWDED_CANVASES, CROWDED_SCALES, crowdedAvatarOf, crowdedTable, slotRows } from "./crowded-table.ts";
import { foldRow, type FoldGroup } from "./row-fold.ts";
import { tableLayout, type LayoutViews } from "./layout.ts";
import { MIN_TARGET } from "./slots.ts";
import { AVATAR_FRAMES } from "../../ui/art/avatar-frames.ts";
import { touch } from "../../ui/ui-scale.ts";

// Rules: none of the rules engine's; the Avatars look's layout (docs/design-system-table.md, Avatars; docs/design-system-table.md, Spacing and the play area's rows).
// A piece's footprint is its frame's box, never narrower than its strip; a hero's frame is 1.41 times an ally's, its opening 1.15 times; a crowded row wraps, takes the small strip, shrinks to the tap floor, then folds.
// Set UPDATE_AVATAR_BASELINE=1 to write the baseline again after a deliberate change to the rules.

const BASELINE = new URL("./crowded-table.avatars.baseline.json", import.meta.url);
const key = (canvas: { width: number; height: number }, scale: number) => `${canvas.width}x${canvas.height}@${scale}`;

const card = (id: string): CardInstance => ({ id, code: `c${id}`, zone: "play", exhausted: false, damage: 0, progress: 0, resources: 0, host: null, attachments: [], committed: false, shadowId: null, face: "up", controller: 0, enteredPlay: 0 });
const entry = (id: string, extra: Partial<CardInstance> = {}): ZoneEntry => ({ card: { ...card(id), ...extra }, attached: [], paired: [], fight: null });
const of: AvatarOf = (c) => (/^h/.test(c.id) ? { kind: "hero", stats: 3 } : /^[ae]/.test(c.id) ? { kind: /^e/.test(c.id) ? "enemy" : "ally", stats: 3 } : null);

// The crowded table with its staging and engagement area emptied, so that the play area has the room an ordinary table gives it, and `play` in it.
function playOnly(play: readonly ZoneEntry[]): { views: LayoutViews; piles: ReturnType<typeof crowdedTable>["piles"] } {
  const { views, piles } = crowdedTable();
  return { views: { ...views, staging: { zone: "staging", seat: 0, entries: [] }, engaged: { zone: "engaged", seat: 0, entries: [] }, play: { zone: "play", seat: 0, entries: play } }, piles };
}
const heroesAndAllies = (allies: number) => [...["h0", "h1", "h2"], ...Array.from({ length: allies }, (_, at) => `a${at}`)].map((id) => entry(id));

describe("the Avatars look's crowded table baseline (crowded-table.avatars.baseline.json)", () => {
  const laid = CROWDED_CANVASES.flatMap((canvas) => CROWDED_SCALES.map((scale) => ({ canvas, scale, layout: (() => { const { views, piles } = crowdedTable(); return tableLayout(canvas.width, canvas.height, views, piles, { scale, avatars: crowdedAvatarOf }); })() })));

  it("lays the crowded Fellowship or Mirkwood table out slot for slot as the baseline holds it", () => {
    const rows = Object.fromEntries(laid.map(({ canvas, scale, layout }) => [key(canvas, scale), slotRows(layout.slots)]));
    if (process.env.UPDATE_AVATAR_BASELINE === "1") writeFileSync(BASELINE, `${JSON.stringify(rows, null, 1)}\n`);
    expect(rows).toEqual(JSON.parse(readFileSync(BASELINE, "utf8")));
  });

  it("folds nothing where the strips and frames fit the table (each canvas at the two smaller UI scales), keeps the play area's pieces at full size where the canvas is wider than the phone (the phone's heroes take the shrink step) and no frame under the tap floor", () => {
    for (const { canvas, scale, layout } of laid.filter((one) => one.scale <= 1)) {
      const unit = unitOf(layout.card.w, scale);
      const avatars = layout.slots.filter((slot) => slot.frame != null);
      expect(avatars.length, key(canvas, scale)).toBeGreaterThan(20);
      for (const slot of avatars) {
        const full = frameBox(slot.frame ?? "ally", unit).w;
        expect(slot.w, `${key(canvas, scale)} ${slot.id}`).toBeLessThanOrEqual(full);
        expect(slot.w, `${key(canvas, scale)} ${slot.id}`).toBeGreaterThanOrEqual(Math.min(full, touch(scale, MIN_TARGET)));
        if (canvas.width > 591 && (slot.zone === "play" || slot.zone === "activeLocation")) expect(slot.w, `${key(canvas, scale)} ${slot.id}`).toBe(full);
      }
      expect(layout.folds, key(canvas, scale)).toEqual([]);
      // Nothing is turned: an avatar is its frame's box, exhausted or not.
      expect(layout.slots.filter((slot) => slot.frame != null && slot.exhausted)).toEqual([]);
    }
  });

  it("stands a hero's opening 1.15 times an ally's (its frame 1.41 times), and heroes first with a wider gap after the last one", () => {
    const { layout } = laid.find((one) => one.canvas.width === 591 && one.scale === 1) as (typeof laid)[number];
    const play = layout.slots.filter((slot) => slot.zone === "play" && slot.kind === "card");
    const heroes = play.filter((slot) => slot.frame === "hero");
    const allies = play.filter((slot) => slot.frame === "ally");
    const opened = (slot: (typeof play)[number] | undefined) => (slot?.w ?? 0) * AVATAR_FRAMES[slot?.frame ?? "ally"].opening.w;
    expect(opened(heroes[0]) / opened(allies[0])).toBeGreaterThan(1.12);
    expect(opened(heroes[0]) / opened(allies[0])).toBeLessThan(1.18);
    expect((heroes[0]?.w ?? 0) / (allies[0]?.w ?? 1)).toBeCloseTo(1.41, 1);
    const gaps = play.slice(1).map((slot, at) => slot.x - ((play[at]?.x ?? 0) + (play[at]?.w ?? 0)));
    expect(Math.max(...gaps.slice(0, 2))).toBeLessThan(gaps[2] ?? 0);
  });

  it("is the Cards look when no avatar look is given: no frame on any slot", () => {
    const { views, piles } = crowdedTable();
    expect(tableLayout(591, 338, views, piles, {}).slots.some((slot) => slot.frame != null)).toBe(false);
  });
});

describe("3 heroes and 12 allies in the play area", () => {
  it("fit a phone in landscape with the small strip, the frames shrunk one step (hero 68, ally 48 points, above the 44 tap floor) and no fold", () => {
    const { views, piles } = playOnly(heroesAndAllies(12));
    const layout = tableLayout(591, 338, views, piles, { avatars: of });
    const play = layout.slots.filter((slot) => slot.zone === "play" && slot.kind === "card");
    expect(play).toHaveLength(15);
    expect(layout.folds).toEqual([]);
    // Two rows: the heroes' row first, and the rest of the allies in a second row under it.
    const firstBottom = Math.max(...play.filter((slot) => slot.frame === "hero").map((slot) => slot.y + slot.h));
    expect(play.filter((slot) => slot.y >= firstBottom)).toHaveLength(play.filter((slot) => slot.frame === "ally" && slot.y >= firstBottom).length);
    expect(play.some((slot) => slot.frame === "ally" && slot.y >= firstBottom)).toBe(true);
    const unit = unitOf(layout.card.w, 1);
    // The heroes' larger frames take the shrink step: the unit goes from 54 to 48, and no frame is under the floor.
    const shrunk = play.find((slot) => slot.frame === "ally")?.w ?? 0;
    expect(shrunk).toBe(48);
    expect(shrunk).toBeLessThan(unit);
    for (const slot of play) {
      expect(slot.w).toBe(frameBox(slot.frame ?? "ally", shrunk).w);
      expect(slot.w).toBeGreaterThanOrEqual(touch(1, MIN_TARGET));
    }
    expect(frameBox("hero", shrunk).w).toBe(68);
    expect(play.filter((slot) => slot.frame === "ally").every((slot) => slot.stripSize === "small")).toBe(true);
    expect(play.filter((slot) => slot.frame === "hero").every((slot) => slot.stripSize === "full")).toBe(true);
    // Nothing overlaps and the rows stay in the play area.
    for (const [at, slot] of play.entries()) {
      const next = play[at + 1];
      if (next && next.y === slot.y) expect(next.x).toBeGreaterThanOrEqual(slot.x + slot.w);
      expect(slot.y + slot.h).toBeLessThanOrEqual(layout.zones.play.y + layout.zones.play.h + 0.5);
    }
  });

  it("need the small strip: with the full strip two rows do not hold them", () => {
    const { views, piles } = playOnly(heroesAndAllies(12));
    const layout = tableLayout(591, 338, views, piles, { avatars: of });
    const unit = unitOf(layout.card.w, 1);
    const area = layout.zones.play;
    const m = { scale: 1, gutter: 8, gap: 6, peek: 10, handMin: 52, mark: 16 };
    const spec = { of, unit, card: layout.card, rowH: frameBox("hero", unit).h, s: 1 };
    const full = avatarPlayPlan(heroesAndAllies(12), area.w, spec, 0, area.h, m);
    expect(full.row.choice).toEqual({ strip: "small", unit: 48 });
    expect(full.overlapped).toBe(false);
    // The full strip is wider than the frame, so a row holds fewer pieces and the third row would not fit.
    expect(stripWidth("full", 3, 1)).toBeGreaterThan(frameBox("ally", unit).w);
  });

  it("on the 844 by 390 canvas keep the heroes' full strip and the allies' small one (frames 80 and 57 points), with no fold", () => {
    const { views, piles } = playOnly(heroesAndAllies(12));
    const layout = tableLayout(844, 390, views, piles, { avatars: of });
    const play = layout.slots.filter((slot) => slot.zone === "play" && slot.kind === "card");
    expect(play.filter((slot) => slot.frame === "hero").every((slot) => slot.stripSize === "full" && slot.w === 80)).toBe(true);
    expect(play.filter((slot) => slot.frame === "ally").every((slot) => slot.stripSize === "small" && slot.w === 57)).toBe(true);
    expect(layout.folds).toEqual([]);
  });
});

describe("3 heroes and 12 allies on the shortest phone (667 by 375, the command column 210 wide)", () => {
  it("use the empty band under the play row for more rows, with the rows a hair apart, and no piece overlaps another", () => {
    const { views, piles } = playOnly(heroesAndAllies(12));
    const layout = tableLayout(457, 375, views, piles, { avatars: of });
    const play = layout.slots.filter((slot) => slot.zone === "play" && slot.kind === "card");
    expect(play).toHaveLength(15);
    expect(layout.folds).toEqual([]);
    expect(new Set(play.map((slot) => slot.y)).size).toBeGreaterThanOrEqual(3);
    for (const [at, slot] of play.entries()) {
      expect(slot.covered).toBeUndefined();
      for (const other of play.slice(at + 1)) {
        const apart = slot.x + slot.w <= other.x + 1e-9 || other.x + other.w <= slot.x + 1e-9 || slot.y + slot.h <= other.y + 1e-9 || other.y + other.h <= slot.y + 1e-9;
        expect(apart, `${slot.id} and ${other.id}`).toBe(true);
      }
      expect(slot.y + slot.h).toBeLessThanOrEqual(layout.zones.play.y + layout.zones.play.h + 0.5);
    }
  });

  it("as the last step overlap the allies in as few rows as the band allows, never the heroes, and draw no strip on a piece a neighbour covers", () => {
    const { views, piles } = playOnly(heroesAndAllies(40));
    const layout = tableLayout(457, 375, views, piles, { avatars: of });
    const play = layout.slots.filter((slot) => slot.zone === "play" && slot.kind === "card");
    const heroes = play.filter((slot) => slot.frame === "hero");
    for (let at = 1; at < heroes.length; at += 1) expect(heroes[at]?.x ?? 0).toBeGreaterThanOrEqual((heroes[at - 1]?.x ?? 0) + (heroes[at - 1]?.w ?? 0));
    expect(heroes.every((slot) => slot.covered === undefined)).toBe(true);
    const allies = play.filter((slot) => slot.frame === "ally");
    expect(allies.some((slot) => slot.covered === true)).toBe(true);
    // Within a row a piece is covered exactly when the next one starts before it ends, and a row's last piece is never covered.
    for (const [at, slot] of allies.entries()) {
      const next = allies[at + 1];
      const over = next != null && next.y === slot.y && next.x < slot.x + slot.w - 1e-9;
      expect(slot.covered === true, `${slot.id}`).toBe(over);
    }
  });

  it("on the table with its staging and engagement rows full, overlap in several rows, not one, and cover no hero", () => {
    const { views, piles } = crowdedTable();
    const play = { zone: "play" as const, seat: 0, entries: heroesAndAllies(30) };
    const layout = tableLayout(457, 375, { ...views, play }, piles, { avatars: (card) => (/^h/.test(card.id) ? { kind: "hero", stats: 3 } : /^a/.test(card.id) ? { kind: "ally", stats: 3 } : crowdedAvatarOf(card)) });
    const slots = layout.slots.filter((slot) => slot.zone === "play" && slot.kind === "card" && slot.frame != null);
    expect(slots).toHaveLength(33);
    expect(new Set(slots.filter((slot) => slot.frame === "ally").map((slot) => slot.y)).size).toBeGreaterThanOrEqual(2);
    expect(slots.some((slot) => slot.covered === true)).toBe(true);
    expect(slots.filter((slot) => slot.frame === "hero").every((slot) => slot.covered === undefined)).toBe(true);
  });
});

describe("the steps of a crowded row, in order", () => {
  it("tries the full strip, the small strip, then the small strip shrunk a point at a time to the floor (never under 44 pt)", () => {
    const list = choices(54, 1);
    expect(list[0]).toEqual({ strip: "full", unit: 54 });
    expect(list[1]).toEqual({ strip: "small", unit: 54 });
    expect(list[2]).toEqual({ strip: "small", unit: 53 });
    expect(list.at(-1)?.unit).toBe(44);
    expect(choices(30, 1)).toHaveLength(2);
    expect(list.slice(1).every((choice) => choice.strip === "small")).toBe(true);
  });

  it("takes no small strip where the full strip is no wider than the frame (a large frame): the small strip would save no room", () => {
    expect(fullStripFits(54, 1)).toBe(false);
    expect(choices(54, 1)[1]).toEqual({ strip: "small", unit: 54 });
    expect(fullStripFits(120, 1)).toBe(true);
    const large = choices(120, 1);
    expect(large[0]).toEqual({ strip: "full", unit: 120 });
    expect(large[1]).toEqual({ strip: "full", unit: 119 });
    expect(large.every((choice) => choice.strip === (fullStripFits(choice.unit, 1) ? "full" : "small"))).toBe(true);
  });

  it("takes the first step that fits, and the floor when none does", () => {
    // Six pieces a unit wide, and the full strip 100 wider in all.
    const natural = (choice: { strip: "full" | "small"; unit: number }) => choice.unit * 6 + (choice.strip === "full" ? 100 : 0);
    expect(chooseFor(54, 1, natural, 424)).toEqual({ strip: "full", unit: 54 });
    expect(chooseFor(54, 1, natural, 423)).toEqual({ strip: "small", unit: 54 });
    expect(chooseFor(54, 1, natural, 300)).toEqual({ strip: "small", unit: 50 });
    expect(chooseFor(54, 1, natural, 100)).toEqual({ strip: "small", unit: 44 });
  });

  it("never makes a piece narrower than its strip, and gives a hero the full strip whatever the choice", () => {
    const small = { strip: "small" as const, unit: 40 };
    const ally = pieceOf({ kind: "ally", stats: 3 }, small, 1);
    expect(ally.box.w).toBe(40);
    expect(ally.width).toBe(Math.ceil(stripWidth("small", 3, 1)));
    expect(pieceOf({ kind: "hero", stats: 3 }, small, 1).strip).toBe("full");
  });

  it("folds only when nothing else is left: a rigid row never squeezes its groups, it folds them", () => {
    const groups: FoldGroup[] = Array.from({ length: 6 }, (_, at) => ({ id: `g${at}`, width: 50, cards: [`g${at}`], rank: 1, pinned: at === 5 }));
    const row = { x: 0, width: 280, gap: 6, target: 44, stackW: 36 };
    // The plain row squeezes to 44 pt steps and keeps all six; the rigid one folds the groups that do not fit a gap apart.
    expect(foldRow(groups, row).stack).toBeNull();
    const rigid = foldRow(groups, { ...row, rigid: true });
    expect(rigid.stack?.cards).toEqual(["g0", "g1"]);
    expect(rigid.xs.filter((x) => x != null)).toHaveLength(4);
    const xs = rigid.xs.filter((x): x is number => x != null);
    for (let at = 1; at < xs.length; at += 1) expect((xs[at] ?? 0) - (xs[at - 1] ?? 0)).toBeGreaterThanOrEqual(56 - 1e-9);
  });

  it("takes the table's card width as the unit, up to UNIT_MAX points at the UI scale", () => {
    expect(unitOf(300, 1)).toBe(UNIT_MAX);
    expect(unitOf(55, 1)).toBe(55);
    expect(unitOf(40, 1)).toBe(40);
    expect(unitOf(300, 1.15)).toBe(Math.round(UNIT_MAX * 1.15));
  });
});
