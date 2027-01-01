// The table's buttons on a gamepad (pad-table.ts): each runs the key's route or the click's tap, by what stands in front.
import { afterAll, afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import type { TableKey } from "../../../ui/web/table-shortcuts.ts";
import type { CardSlot } from "../../layout/layout.ts";
import { registerHand, registerHandGate, runHand } from "./hand-keys.ts";
import { followPad, padCursor, padTable, pickLoneZone, registerPadCanvas, registerPadRoute, setPadGlow, type PadFront } from "./pad-table.ts";
import { setPadActive } from "../../../ui/web/gamepad/pad-store.ts";

const slot = (id: string, over: Partial<CardSlot> = {}): CardSlot => ({ id, code: id, zone: "stagingArea", kind: "card", x: 0, y: 0, w: 60, h: 84, exhausted: false, faceDown: false, landscape: false, resources: 0, damage: 0, progress: 0, tilt: 0, count: 0, committed: false, ...over }) as CardSlot;
const SLOTS = [slot("orc"), slot("troll", { x: 80 }), slot("pile", { kind: "pile", x: 160 }), slot("h1", { zone: "hand", y: 300 })];

let marked: unknown = null;
// The table binds the controls when it loads, so it loads fresh here and leaves no copy to the worker's next file.
vi.hoisted(() => vi.resetModules());
vi.mock("../../../ui/web/gamepad/controls.ts", () => ({ current: () => marked }));

let ran: string[] = [];
let front: PadFront = null;
let shut = false;
const offs: (() => void)[] = [];

beforeEach(() => {
  // The table's canvas, 100 pt right of the page's edge, is what every point hits.
  const canvas = { getBoundingClientRect: () => ({ left: 100, top: 0, width: 800, height: 400 }) };
  vi.stubGlobal("window", { innerHeight: 400, innerWidth: 900 });
  vi.stubGlobal("document", { querySelector: () => null, querySelectorAll: (selector: string) => (selector === "canvas" ? [canvas] : []), elementFromPoint: () => canvas, activeElement: null, documentElement: { toggleAttribute: () => true } });
  vi.stubGlobal("HTMLElement", class {});
  ran = [];
  front = null;
  shut = false;
  setPadActive(true);
  setPadGlow(new Set());
  offs.push(
    registerPadCanvas({ slots: SLOTS, width: 800, height: 400, shut: () => shut, onTap: (id) => ran.push(`tap ${id}`), onPreview: (id) => ran.push(`look ${id}`) }),
    registerPadRoute({ run: (key: TableKey) => ran.push(key.kind === "hand" ? `hand ${key.act}` : key.kind), front: () => front }),
  );
});

afterEach(() => {
  padTable.leave();
  offs.splice(0).forEach((off) => off());
  setPadActive(false);
  vi.unstubAllGlobals();
});
afterAll(() => vi.resetModules());

const go = (index: number) => padTable.spots()[index]?.enter();

describe("the table on a gamepad", () => {
  it("stands on a card in page points, taps it with A and shows it with Y; a pile opens with both", () => {
    go(1);
    expect(padCursor.getState()).toEqual({ id: "troll", box: { x: 180, y: 0, w: 60, h: 84 } });
    expect(padTable.press("a")).toBe(true);
    padTable.press("y");
    expect(padCursor.getState().id).toBe("troll");
    go(2);
    padTable.press("y");
    expect(ran).toEqual(["tap troll", "look troll", "tap pile"]);
  });

  it("goes to a zone the moment asks about, and A picks it", () => {
    offs.push(registerPadCanvas({ slots: SLOTS, asked: [{ id: "staging", zone: "staging", x: 0, y: 0, w: 400, h: 100 }], width: 800, height: 400, shut: () => false, onTap: (id) => ran.push(`tap ${id}`), onPreview: () => undefined }));
    setPadGlow(new Set(["staging"]));
    expect(padCursor.getState()).toEqual({ id: "staging", box: { x: 100, y: 0, w: 400, h: 100 } });
    padTable.press("a");
    expect(ran).toEqual(["tap staging"]);
  });

  it("picks the zone with A on a card that stands in it, as a click does, and nothing where a click cannot reach", () => {
    const slots = [slot("orc", { zone: "staging" }), slot("ally", { zone: "play", y: 200 })];
    let covered = false;
    offs.push(registerPadCanvas({ slots, asked: [{ id: "staging", zone: "staging", x: 0, y: 0, w: 400, h: 100 }], width: 800, height: 400, shut: () => covered, onTap: (id) => ran.push(`tap ${id}`), onPreview: () => undefined }));
    padTable.spots().find((spot) => spot.box.y === 0 && spot.box.w === 60)?.enter();
    padTable.press("a");
    padTable.spots().find((spot) => spot.box.y === 200)?.enter();
    padTable.press("a");
    expect(ran).toEqual(["tap staging", "tap ally"]);
    setPadGlow(new Set(["staging"]));
    expect(padCursor.getState().id).toBe("staging");
    covered = true;
    expect(padTable.press("a")).toBe(false);
    expect(pickLoneZone()).toBe(false);
    expect(ran).toHaveLength(2);
  });

  it("picks a lone zone for a key, and leaves a moment with another answer alone", () => {
    offs.push(registerPadCanvas({ slots: SLOTS, asked: [{ id: "seat:0", zone: "play", x: 0, y: 0, w: 400, h: 100 }], width: 800, height: 400, shut: () => false, onTap: (id) => ran.push(`tap ${id}`), onPreview: () => undefined }));
    setPadGlow(new Set(["seat:0", "seat:1"]));
    expect(pickLoneZone()).toBe(false);
    setPadGlow(new Set(["seat:0"]));
    expect(pickLoneZone()).toBe(true);
    expect(ran).toEqual(["tap seat:0"]);
  });

  it("runs X, View and B through the keys' route, and leaves Menu to the page", () => {
    padTable.press("x");
    padTable.press("view");
    padTable.press("b");
    expect(padTable.press("menu")).toBe(false);
    expect(ran).toEqual(["primary", "undo", "escape"]);
  });

  it("skips a spotlight and continues a revealed card with A, whatever the cursor is on", () => {
    go(0);
    front = "skip";
    padTable.press("a");
    front = "reveal";
    padTable.press("a");
    expect(ran).toEqual(["escape", "primary"]);
  });

  it("taps nothing while the canvas is shut", () => {
    go(0);
    shut = true;
    expect(padTable.press("a")).toBe(false);
    expect(padTable.spots()).toEqual([]);
    expect(ran).toEqual([]);
  });

  it("raises the hand by going to it, and works its card while a key holds it", () => {
    go(3);
    expect(ran).toEqual(["hand next"]);
    let keyed = true;
    offs.push(registerHandGate(() => true), registerHand({ ready: () => true, keyed: () => keyed, open: () => keyed, run: () => (keyed = false) }));
    expect(padTable.move("right")).toBe(true);
    expect(padTable.move("up")).toBe(false);
    padTable.press("y");
    padTable.press("a");
    expect(ran.slice(1)).toEqual(["hand next", "hand look", "hand play"]);
    // The route runs the play, whose sheet the next A confirms; a move ends that.
    runHand("play");
    padTable.press("a");
    expect(ran.at(-1)).toBe("confirm");
    padTable.move("left");
    go(0);
    padTable.press("a");
    expect(ran.at(-1)).toBe("tap orc");
  });

  it("goes to the first card a new question lights", () => {
    go(0);
    setPadGlow(new Set(["troll"]));
    expect(padCursor.getState().id).toBe("troll");
  });

  it("goes to a lit card that comes with the next layout, or once the canvas opens", () => {
    go(0);
    setPadGlow(new Set(["wolf"]));
    expect(padCursor.getState().id).toBe("orc");
    shut = true;
    const slots = [...SLOTS, slot("wolf", { x: 240 })];
    offs.push(registerPadCanvas({ slots, width: 800, height: 400, shut: () => shut, onTap: () => undefined, onPreview: () => undefined }));
    expect(padCursor.getState().id).toBe("orc");
    shut = false;
    followPad();
    expect(padCursor.getState().id).toBe("wolf");
  });

  it("leaves the cursor where the player moved it after a question", () => {
    go(0);
    setPadGlow(new Set(["wolf"]));
    padTable.move("left");
    offs.push(registerPadCanvas({ slots: [...SLOTS, slot("wolf", { x: 240 })], width: 800, height: 400, shut: () => false, onTap: () => undefined, onPreview: () => undefined }));
    expect(padCursor.getState().id).toBe("orc");
  });

  it("presses a control the player marked beside a revealed card's Continue", () => {
    front = "reveal";
    marked = {};
    expect(padTable.press("a")).toBe(false);
    marked = null;
    expect(padTable.press("a")).toBe(true);
    expect(ran).toEqual(["primary"]);
  });
});
