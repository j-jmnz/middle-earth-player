// The drawn table as the gamepad reaches it (docs/design-system-table.md, Gamepad): the table's cards are no elements of the page, so the table's web gate registers what the pad does there
// (src/play/canvas/web/pad-table.ts) and pad-actions.ts asks it first while the table is on screen. One table at a time; the latest mounted is the one asked.
import type { Box } from "./nearest.ts";
import type { Direction, PadButton } from "./pad-state.ts";

/** A place of the table the cursor can stand on: its box on the page and what standing there does. */
export type Spot = { box: Box; enter: () => void };

export type TablePort = {
  /** Whether the table is the screen in front. */
  shown: () => boolean;
  /** A press of a button; true when the table took it. */
  press: (button: PadButton) => boolean;
  /** A direction the table takes for itself (an open hand); true when it did. */
  move: (to: Direction) => boolean;
  /** The cards and piles the cursor can go to now. */
  spots: () => readonly Spot[];
  /** Where the cursor stands, or null when it is on no card. */
  at: () => Box | null;
  /** The cursor left the cards for a control. */
  leave: () => void;
};

const ports: TablePort[] = [];

/** Registers the table; returns its removal. */
export function registerTable(port: TablePort): () => void {
  ports.push(port);
  return () => {
    const at = ports.lastIndexOf(port);
    if (at >= 0) ports.splice(at, 1);
  };
}

/** The table in front, or null on any other screen. */
export function shownTable(): TablePort | null {
  const top = ports.at(-1);
  return top?.shown() === true ? top : null;
}
