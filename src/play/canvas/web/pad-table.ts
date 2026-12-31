// The drawn table under a gamepad (docs/design-system-table.md, Gamepad): what each button does while the table is in front, for src/ui/web/gamepad/pad-actions.ts, which asks through table-port.ts. The canvas's
// pointer hook registers its cards and their click and right click (hand-gestures.canvaskit.ts), the table screen its key route (screens/table/use-table-back.canvaskit.ts), and the web gate the cards that glow
// (table-canvas.tsx). A button ends in one of those, so the gates of a click and a key hold for the pad. While the table is a list there is no canvas here and its rows are the page's controls.
import { createStore } from "zustand/vanilla";

import { current } from "../../../ui/web/gamepad/controls.ts";
import type { Box } from "../../../ui/web/gamepad/nearest.ts";
import type { Direction, PadButton } from "../../../ui/web/gamepad/pad-state.ts";
import { padActive } from "../../../ui/web/gamepad/pad-store.ts";
import type { Spot, TablePort } from "../../../ui/web/gamepad/table-port.ts";
import { shown } from "../../../ui/web/shown.ts";
import type { TableKey } from "../../../ui/web/table-shortcuts.ts";
import { hitZone, type ZoneRect } from "../../layout/hits.ts";
import type { CardSlot, Rect } from "../../layout/layout.ts";
import { endConfirm, handState } from "./hand-keys.ts";
import { contextTarget } from "./hand-pointer.ts";
import { cursorFor, cursorSpots, HAND_SPOT, type CursorSpot } from "./pad-cursor.ts";

/** The drawn canvas: its slots, its size and what a click, a right click and an online hold do. `shut` while a spotlight plays or a revealed card waits. */
export type PadCanvas = {
  slots: readonly CardSlot[];
  // The zones the open moment asks about: A on one picks it.
  asked?: readonly ZoneRect[];
  width: number;
  height: number;
  shut: () => boolean;
  onTap: (id: string) => void;
  onPreview: (id: string) => void;
  onHoldAt?: (x: number, y: number) => void;
};

/** What stands in front of the table and takes A: a spotlight to skip, a revealed card or a quest advance screen that waits for its Continue. */
export type PadFront = "skip" | "reveal" | "advance" | null;
export type PadRoute = { run: (key: TableKey) => void; front: () => PadFront };

/** Where the cursor's ring stands on the page, or null while it is on no card. */
export const padCursor = createStore<{ id: string | null; box: Box | null }>()(() => ({ id: null, box: null }));

let canvas: PadCanvas | null = null;
let route: PadRoute | null = null;
let glow: ReadonlySet<string> = new Set();

// The table's canvas is the one as tall as the table and as wide or wider (web/on-table.ts).
function canvasElement(): HTMLCanvasElement | null {
  const size = canvas;
  if (size === null) return null;
  const fits = (element: HTMLCanvasElement) => {
    const box = element.getBoundingClientRect();
    return Math.abs(box.height - size.height) <= 1 && box.width >= size.width - 1;
  };
  return [...document.querySelectorAll("canvas")].find(fits) ?? null;
}

// The places the cursor can go to, in page points: none while the canvas is shut, and none under something drawn over it.
function placesNow(): readonly CursorSpot[] {
  if (canvas === null || canvas.shut()) return [];
  const element = canvasElement();
  if (element === null) return [];
  const { left, top } = element.getBoundingClientRect();
  const onPage = (rect: Rect) => ({ x: rect.x + left, y: rect.y + top, w: rect.w, h: rect.h });
  return cursorSpots(canvas.slots, glow, canvas.asked)
    .map(({ id, rect }) => ({ id, rect: onPage(rect) }))
    .filter(({ rect }) => document.elementFromPoint(rect.x + rect.w / 2, Math.min(window.innerHeight - 1, rect.y + rect.h / 2)) === element);
}

function stand(spot: CursorSpot | undefined): void {
  const { id, box } = padCursor.getState();
  if (spot === undefined) {
    if (id !== null) padCursor.setState({ id: null, box: null });
    return;
  }
  const { rect } = spot;
  if (id === spot.id && box !== null && box.x === rect.x && box.y === rect.y && box.w === rect.w && box.h === rect.h) return;
  padCursor.setState({ id: spot.id, box: rect });
}

// A new question whose cards the cursor has not gone to yet: its cards may come with the next layout, and the canvas may be shut when it is asked. A move of the player's own ends the wait.
let asked = false;

/** The cards moved, others glow or the canvas opened: the ring follows its card and goes when its card has left the table; a new question takes it to the first card that glows. */
export function followPad(): void {
  if (!padActive()) return;
  const { id } = padCursor.getState();
  const spots = placesNow();
  // Nothing to stand on while a spotlight plays: the ring waits where it is.
  if (spots.length === 0) return;
  // The hand and a control the player is on keep the pad.
  const free = id !== null || (!handState().keyed && current() === null);
  const lit = asked && free ? spots.find((spot) => spot.id === cursorFor(id, spots, glow)) : undefined;
  if (lit !== undefined && glow.has(lit.id)) {
    asked = false;
    return stand(lit);
  }
  if (id !== null) stand(spots.find((spot) => spot.id === id));
}

/** Registers the drawn canvas as it is now; returns its removal, which leaves the cursor where it stands (the next layout registers at once). */
export function registerPadCanvas(next: PadCanvas): () => void {
  canvas = next;
  followPad();
  return () => {
    if (canvas === next) canvas = null;
  };
}

/** Registers the table screen's key route; returns its removal. */
export function registerPadRoute(next: PadRoute): () => void {
  route = next;
  return () => {
    if (route === next) route = null;
  };
}

/** The cards that glow now. A new question moves the cursor to the first of them. */
export function setPadGlow(next: ReadonlySet<string>): void {
  glow = next;
  asked = next.size > 0;
  followPad();
}

const run = (key: TableKey): true => {
  route?.run(key);
  return true;
};
const hand = (act: "prev" | "next" | "play" | "look" | "close") => run({ kind: "hand", act });

// The card or pile the ring is on, while a click could reach it.
function standing(): CardSlot | undefined {
  const { id } = padCursor.getState();
  if (id === null || !placesNow().some((spot) => spot.id === id)) return undefined;
  return canvas?.slots.find((slot) => slot.id === id);
}

// Whether a click could reach an asked zone.
const reaches = (zone: ZoneRect) => placesNow().some((spot) => spot.id === zone.id);

// What A taps: the card or pile the ring is on, or the asked zone the ring or that card is in, as a click there does.
function tapped(): string | undefined {
  const slot = standing();
  const zones = canvas?.asked ?? [];
  if (slot) return hitZone(zones, slot, slot.x, slot.y) || slot.id;
  return zones.find((zone) => zone.id === padCursor.getState().id && reaches(zone))?.id;
}

/** Picks the zone the open moment asks about when it is the moment's one answer, for a key pressed before anything is picked (use-table-back.canvaskit.ts). */
export function pickLoneZone(): boolean {
  const zone = canvas?.asked?.[0];
  if (!zone || glow.size !== 1 || !glow.has(zone.id) || !reaches(zone)) return false;
  canvas?.onTap(zone.id);
  return true;
}

function pressA(): boolean {
  const front = route?.front() ?? null;
  if (front === "skip") return run({ kind: "escape" });
  // Beside Continue a control the player marked (Stop holding) is what A presses.
  if (front === "reveal" && current() === null) return run({ kind: "primary" });
  const { keyed, confirms } = handState();
  if (keyed) return hand("play");
  // The A after the one that opened a hand card's sheet confirms it, as Enter, Enter does.
  if (confirms) return run({ kind: "confirm" });
  const at = tapped();
  if (at !== undefined) {
    canvas?.onTap(at);
    return true;
  }
  return front === "advance" && current() === null ? run({ kind: "primary" }) : false;
}

// What a right click opens (web/hand-events.ts, context).
function pressY(): boolean {
  if (handState().keyed) return hand("look");
  const slot = standing();
  if (slot === undefined || canvas === null) return false;
  const target = contextTarget(undefined, slot);
  if (canvas.onHoldAt && target.kind !== "preview") canvas.onHoldAt(slot.x + slot.w / 2, slot.y + slot.h / 2);
  else if (target.kind === "pile") canvas.onTap(target.id);
  else if (target.kind === "preview") canvas.onPreview(target.id);
  return true;
}

function press(button: PadButton): boolean {
  switch (button) {
    case "a":
      return pressA();
    case "b":
      return handState().keyed ? hand("close") : run({ kind: "escape" });
    case "x":
      return run({ kind: "primary" });
    case "y":
      return pressY();
    case "lb":
    case "rb":
      endConfirm();
      asked = false;
      stand(undefined);
      return hand(button === "rb" ? "next" : "prev");
    case "view":
      return run({ kind: "undo" });
    // The page's: the button that opens the table menu.
    case "menu":
      return false;
    default: {
      const unreachable: never = button;
      throw new Error(`Unknown button ${String(unreachable)}`);
    }
  }
}

function move(to: Direction): boolean {
  endConfirm();
  asked = false;
  if (!handState().keyed || (to !== "left" && to !== "right")) return false;
  return hand(to === "right" ? "next" : "prev");
}

function enter(spot: CursorSpot): void {
  if (spot.id === HAND_SPOT) {
    stand(undefined);
    hand("next");
    return;
  }
  if (handState().keyed) hand("close");
  stand(spot);
}

const ROOT = '[data-testid="table"]';

/** The table as pad-actions.ts asks it (src/ui/web/gamepad/table-port.ts). */
export const padTable: TablePort = {
  shown: () => {
    const root = document.querySelector(ROOT);
    return root !== null && shown(root);
  },
  press,
  move,
  // The hand is no place to go to from itself.
  spots: () => placesNow().filter((spot) => spot.id !== HAND_SPOT || !handState().keyed).map((spot): Spot => ({ box: spot.rect, enter: () => enter(spot) })),
  at: () => {
    const id = handState().keyed ? HAND_SPOT : padCursor.getState().id;
    return id === null ? null : (placesNow().find((spot) => spot.id === id)?.rect ?? null);
  },
  leave: () => {
    if (handState().keyed) hand("close");
    stand(undefined);
  },
};
