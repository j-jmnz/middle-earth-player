// A card that is played into a zone and on no card (ledger lines 05017:A:1, 19062:A:1, 10124:A:1; issue #765): its place is picked by a tap in the outlined zone, as a drop there
// picks it, and the choice opens no tray.
import { describe, expect, it } from "vitest";

import { idOf, tableFromLayout } from "../../../test/harness/scene-kit.ts";
import { legalIntents } from "../../rules/engine/reduce.ts";
import { boardUnlit, highlightKeys, highlightOf } from "../canvas/highlight-of.ts";
import { cursorSpots } from "../canvas/web/pad-cursor.ts";
import { isDimmed, type PieceContext } from "../canvas/table-piece.ts";
import { crowdedTable } from "../layout/crowded-table.ts";
import { hitZone, inZone, type ZoneRect } from "../layout/hits.ts";
import { tableLayout, type CardSlot } from "../layout/layout.ts";
import { onTableFor } from "../store/selectors.ts";
import { playSheet } from "./bar-sheets.ts";
import type { SheetNames } from "./sheet-types.ts";
import { choiceFor, dockFor, onTheTable, tap } from "./table-choice.ts";
import { withZones, zonePicks, zoneRects } from "./zone-pick.ts";

const names: SheetNames = { card: (id) => id, line: () => null, text: () => null };

function playing(code: string, seats: 1 | 2 = 1) {
  const made = tableFromLayout("passage-through-mirkwood", { seats, hand: [{ code, seat: 0 }], phase: "Planning", heroResources: 5, heroes: [{ code: "01012", resources: 5 }], staging: ["01099"] }, { extra: [code, "01012"] });
  const legal = legalIntents(made.state, made.ctx);
  const cardId = idOf(made.state, code);
  const sheet = playSheet(made.state, made.ctx, legal, names, cardId);
  if (sheet?.kind !== "pick") throw new Error(`${code} asks no place`);
  const table = { game: made.state, ctx: made.ctx, legal, names };
  const onTable = withZones(sheet, onTableFor(made.state, 0));
  return { sheet, table, onTable };
}

describe("a zone as the answer", () => {
  it("answers a Trap on the table: the staging area is the option, and a pick of it opens the payment", () => {
    const { sheet, table, onTable } = playing("05017");
    expect(zonePicks(sheet)).toEqual([{ id: "staging", zone: "staging" }]);
    expect(onTheTable(sheet, onTable)).toBe(true);
    const picked = tap(sheet, null, "staging", table);
    expect(picked.kind === "open" && picked.sheet.kind === "distribute" && picked.sheet.purpose).toMatchObject({ kind: "play", hostId: "staging" });
    const dock = dockFor(sheet, choiceFor(sheet, null), table, { overlay: true, passLegal: true, surface: "table" });
    expect(dock.why).toBe("Tap the outlined area.");
  });

  it("lights the player's own play area for a Trap played there", () => {
    const { sheet, table, onTable } = playing("19062");
    const highlight = highlightOf(highlightKeys({ game: table.game, seat: 0, sheet, choice: choiceFor(sheet, null), panel: boardUnlit(false, sheet, onTable) }));
    expect(highlight.zones).toEqual([{ id: "seat:0", zone: "play" }]);
  });

  it("keeps the tray for another player's threat dial, which is no zone of the table, and still lights the player's own", () => {
    const { sheet, onTable } = playing("10124", 2);
    expect(sheet.options.map((item) => item.id)).toEqual(["seat:0", "seat:1"]);
    expect(zonePicks(sheet)).toEqual([{ id: "seat:0", zone: "play" }]);
    expect(onTheTable(sheet, onTable)).toBe(false);
    expect(boardUnlit(true, sheet, onTable)).toBe(false);
  });

  it("names the place in the note when it is the only one", () => {
    expect(playing("05017", 2).sheet.note).toBe("It goes into the staging area.");
    expect(playing("19062").sheet.note).toBe("It goes into your play area.");
    expect(playing("10124").sheet.note).toBe("It goes on your threat dial. Your play area stands for it.");
    expect(playing("10124", 2).sheet.note).toBe("Choose where to play it.");
  });

  it("asks an attachment's cards as before", () => {
    const { sheet, table } = playing("01041");
    expect(sheet.options.length).toBeGreaterThan(0);
    expect(zonePicks(sheet)).toEqual([]);
    expect(dockFor(sheet, choiceFor(sheet, null), table, { overlay: true, passLegal: true, surface: "table" }).why).toBe("Tap a glowing card to choose it.");
  });
});

describe("a tap in an asked zone", () => {
  const staging: ZoneRect = { id: "staging", zone: "staging", x: 100, y: 0, w: 400, h: 100 };
  const slot = (over: Partial<CardSlot>) => ({ id: "c", zone: "staging", kind: "card", x: 110, y: 10, w: 60, h: 84, ...over }) as CardSlot;

  it("picks the zone on its empty ground and on a card that stands in it", () => {
    expect(hitZone([staging], undefined, 300, 50)).toBe("staging");
    expect(hitZone([staging], slot({}), 120, 50)).toBe("staging");
  });

  it("picks it on every card of a crowded row, and outlines the part that runs on under the command column", () => {
    const { views, piles } = crowdedTable();
    const layout = tableLayout(760, 700, views, piles, { column: 300, reach: 1 });
    const zones = zoneRects(layout, [{ id: "staging", zone: "staging" }]);
    const row = layout.slots.filter((item) => inZone(item, "staging"));
    expect(row.some((item) => item.kind === "card" && item.x + item.w > layout.zones.staging.x + layout.zones.staging.w)).toBe(true);
    for (const item of row) {
      expect(hitZone(zones, item, item.x + item.w / 2, item.y + item.h - 2), item.id).toBe("staging");
      if (item.kind === "card") expect(item.x + item.w, item.id).toBeLessThanOrEqual((zones[0]?.x ?? 0) + (zones[0]?.w ?? 0) + 0.01);
    }
  });

  it("counts no card of the other player's half and none attached to a deck, which dim and keep their own tap", () => {
    const highlight = { tappable: new Set(), muted: new Set(), picked: new Map(), dimOthers: true, zones: [{ id: "seat:0", zone: "play" }] };
    const ctx = { highlight, targetIds: new Set(), beating: new Set(), looking: false } as unknown as PieceContext;
    const play: ZoneRect = { id: "seat:0", zone: "play", x: 0, y: 0, w: 400, h: 100 };
    for (const [over, mine] of [[{}, true], [{ other: true }, false], [{ onDeck: true }, false]] as const) {
      const item = slot({ zone: "play", ...over });
      expect(isDimmed(item, ctx)).toBe(!mine);
      expect(hitZone([play], item, 120, 50)).toBe(mine ? "seat:0" : "");
    }
  });

  it("leaves a pile, a card of another zone and a point outside to their own tap", () => {
    expect(hitZone([staging], slot({ kind: "pile" }), 120, 50)).toBe("");
    expect(hitZone([staging], slot({ zone: "hand" }), 120, 50)).toBe("");
    expect(hitZone([staging], undefined, 300, 150)).toBe("");
    expect(hitZone([], undefined, 300, 50)).toBe("");
  });

  it("is the gamepad cursor's first place", () => {
    expect(cursorSpots([slot({})], new Set(["staging"]), [staging])[0]).toEqual({ id: "staging", rect: { x: 100, y: 0, w: 400, h: 100 } });
  });
});
