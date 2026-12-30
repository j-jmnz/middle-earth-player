// Where a table key goes on the web and the desktop (table-key-route.ts): every branch, so no key runs twice or reaches a dock a click could not.
import { describe, expect, it } from "vitest";

import { routeKey, tableOpen, type KeyMoment } from "./table-key-route.ts";
import type { BackLayers } from "../../../play/chrome/back.ts";

const closed: BackLayers = { spotlightOpen: false, scrubOpen: false, peekOpen: false, menuOpen: false, moreOpen: false, linesOpen: false, previewOpen: false, readingOpen: false, overlayOpen: false, panelOpen: false, windowOpen: false };
const moment = (change: Partial<KeyMoment> = {}, layers: Partial<BackLayers> = {}): KeyMoment => ({ relayed: true, sheetOpen: false, advance: { shown: false, asks: false }, ...change, layers: { ...closed, ...layers } });
const space = { kind: "primary" } as const;
const one = { kind: "button", index: 0 } as const;

describe("routeKey", () => {
  it("hands Escape and Undo to the phone's handler, relayed or not", () => {
    expect(routeKey({ kind: "escape" }, moment({ relayed: false }))).toEqual({ kind: "phone" });
    expect(routeKey({ kind: "undo" }, moment())).toEqual({ kind: "phone" });
  });

  it("runs Space, a number and ? only as the relay sends them, so a control's own key never runs twice", () => {
    expect(routeKey(space, moment({ relayed: false }))).toBeNull();
    expect(routeKey({ kind: "help" }, moment({ relayed: false }))).toBeNull();
    expect(routeKey(space, moment())).toEqual({ kind: "dock", slot: "primary" });
    expect(routeKey(one, moment())).toEqual({ kind: "dock", slot: 0 });
    expect(routeKey({ kind: "help" }, moment())).toEqual({ kind: "help" });
  });

  it("opens the Log panel on L on the dock's terms, and closes it while it is the layer Back would close", () => {
    const log = { kind: "log" } as const;
    expect(routeKey(log, moment({ relayed: false }))).toBeNull();
    expect(routeKey(log, moment())).toEqual({ kind: "log" });
    expect(routeKey(log, moment({ sheetOpen: true }))).toBeNull();
    for (const layer of ["spotlightOpen", "menuOpen", "previewOpen", "readingOpen"] as const) expect(routeKey(log, moment({}, { [layer]: true }))).toBeNull();
    expect(routeKey(log, moment({ logOpen: true }, { readingOpen: true }))).toEqual({ kind: "log" });
    expect(routeKey(log, moment({ logOpen: true }, { readingOpen: true, previewOpen: true }))).toBeNull();
  });

  it("opens the Pauses panel on S only as relayed, and on the dock's terms", () => {
    const stops = { kind: "stops" } as const;
    expect(routeKey(stops, moment({ relayed: false }))).toBeNull();
    expect(routeKey(stops, moment())).toEqual({ kind: "stops" });
    expect(routeKey(stops, moment({ sheetOpen: true }))).toBeNull();
    expect(routeKey(stops, moment({ advance: { shown: true, asks: false } }))).toBeNull();
    for (const layer of ["spotlightOpen", "scrubOpen", "menuOpen", "moreOpen", "linesOpen", "previewOpen", "readingOpen"] as const) expect(routeKey(stops, moment({}, { [layer]: true }))).toBeNull();
    // S closes the Pauses panel while it is the open reading panel and nothing stands over it.
    expect(routeKey(stops, moment({ pausesOpen: true }, { readingOpen: true }))).toEqual({ kind: "stops" });
    expect(routeKey(stops, moment({ pausesOpen: true }, { readingOpen: true, menuOpen: true }))).toBeNull();
  });

  it("runs nothing while the shortcut list or a Stops layer is open, Undo included", () => {
    for (const key of [space, one, { kind: "undo" } as const, { kind: "escape" } as const]) expect(routeKey(key, moment({ sheetOpen: true }))).toBeNull();
  });

  it("keeps the dock's keys from a layer over the table, but not from a question's own overlay or the tray", () => {
    for (const layer of ["spotlightOpen", "scrubOpen", "menuOpen", "moreOpen", "linesOpen", "previewOpen", "readingOpen"] as const) expect(routeKey(space, moment({}, { [layer]: true }))).toBeNull();
    expect(routeKey(one, moment({}, { overlayOpen: true }))).toEqual({ kind: "dock", slot: 0 });
    expect(routeKey(space, moment({}, { panelOpen: true, windowOpen: false }))).toEqual({ kind: "dock", slot: "primary" });
  });

  it("makes Space the quest advance screen's Progress, its dock's keys while the stage asks, and nothing under a preview over it", () => {
    const advance = { shown: true, asks: false };
    expect(routeKey(space, moment({ advance }))).toEqual({ kind: "progress" });
    expect(routeKey(one, moment({ advance }))).toBeNull();
    expect(routeKey(one, moment({ advance: { shown: true, asks: true } }))).toEqual({ kind: "dock", slot: 0 });
    expect(routeKey(space, moment({ advance: { shown: true, asks: true } }, { previewOpen: true }))).toBeNull();
  });

  it("makes Space a waiting revealed card's Continue, and keeps the numbers from the dock under it", () => {
    expect(routeKey(space, moment({ revealWaits: true }))).toEqual({ kind: "reveal" });
    expect(routeKey(one, moment({ revealWaits: true }))).toBeNull();
    expect(routeKey(space, moment({ revealWaits: true }, { previewOpen: true }))).toBeNull();
    expect(routeKey(space, moment({ revealWaits: true, relayed: false }))).toBeNull();
    expect(routeKey(space, moment({ revealWaits: false }))).toEqual({ kind: "dock", slot: "primary" });
  });

  it("runs the hand's keys where the table's dock keys run, and nowhere else", () => {
    const next = { kind: "hand", act: "next" } as const;
    expect(routeKey(next, moment())).toEqual({ kind: "hand", act: "next" });
    expect(routeKey(next, moment({}, { overlayOpen: true }))).toEqual({ kind: "hand", act: "next" });
    expect(routeKey(next, moment({ relayed: false }))).toBeNull();
    expect(routeKey(next, moment({}, { previewOpen: true }))).toBeNull();
    expect(routeKey(next, moment({ advance: { shown: true, asks: true } }))).toBeNull();
  });

  it("closes a card preview on an arrow up or down as Escape does, relayed or not, and does nothing with no preview", () => {
    const unlook = { kind: "unlook" } as const;
    expect(routeKey(unlook, moment({}, { previewOpen: true }))).toEqual({ kind: "back" });
    expect(routeKey(unlook, moment({ relayed: false }, { previewOpen: true }))).toEqual({ kind: "back" });
    expect(routeKey(unlook, moment())).toBeNull();
    expect(routeKey(unlook, moment({}, { overlayOpen: true }))).toBeNull();
    // A layer over the preview is what Escape would close first.
    expect(routeKey(unlook, moment({}, { previewOpen: true, menuOpen: true }))).toBeNull();
    expect(routeKey(unlook, moment({ sheetOpen: true }, { previewOpen: true }))).toBeNull();
  });

  it("runs a hand's look (Up on a hovered card) over the table, and nothing under a Stops layer or a preview", () => {
    const look = { kind: "hand", act: "look" } as const;
    expect(routeKey(look, moment())).toEqual({ kind: "hand", act: "look" });
    expect(routeKey(look, moment({ sheetOpen: true }))).toBeNull();
    expect(routeKey(look, moment({}, { previewOpen: true }))).toBeNull();
    expect(routeKey({ kind: "unlook" }, moment({ sheetOpen: true }))).toBeNull();
    expect(routeKey({ kind: "stops" }, moment({}, { previewOpen: true }))).toBeNull();
  });

  it("opens the table to its hand's keys only where the route would run them", () => {
    expect(tableOpen(moment())).toBe(true);
    expect(tableOpen(moment({}, { overlayOpen: true }))).toBe(true);
    expect(tableOpen(moment({}, { readingOpen: true }))).toBe(false);
    expect(tableOpen(moment({ advance: { shown: true, asks: false } }))).toBe(false);
  });

  it("confirms the sheet the hand's Enter opened only while it is open over the table", () => {
    const confirm = { kind: "confirm" } as const;
    expect(routeKey(confirm, moment({}, { overlayOpen: true }))).toEqual({ kind: "confirm" });
    expect(routeKey(confirm, moment())).toBeNull();
    expect(routeKey(confirm, moment({ relayed: false }, { overlayOpen: true }))).toBeNull();
    expect(routeKey(confirm, moment({}, { overlayOpen: true, previewOpen: true }))).toBeNull();
  });
});
