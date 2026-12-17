// What an online table adds to the table's view (src/screens/online/table-view.tsx): its dock request, its one line, the Resign question, and the live signals over the canvas. Types only.
import type { ReactNode } from "react";

import type { DockButton } from "../../play/choice/table-choice";
import type { SpotRect } from "../../play/layout/spots";
import type { ResignWords } from "./use-menu-row";

/** A request of the other player (a Resign) put to the player in the dock, or the player's own request that waits: the dock's title, its buttons and what a press of one does. */
export type OnlineRequest = {
  title: string;
  primary: DockButton | null;
  secondary: readonly DockButton[];
  answer: (button: DockButton) => void;
  /** A line under the title in the dock's muted tone. */
  note?: string;
  /** A line under the title in the danger tone (the table stopped). */
  problem?: string;
  why?: string; // Why the primary does not answer: it is drawn dimmed with this line above it (a reminder that went or cannot go).
};

/** What an online table adds (src/screens/online/table-view.tsx): the dock's one line while the player cannot decide (the other player's decision, or why no move can go), the Resign question of the menu, and a request of a Resign that waits for an answer. */
export type OnlineBits = {
  line: string | null; resign: ResignWords; request: OnlineRequest | null; hands: (row: "hands" | "spectators") => void;
  /** The live signals over the canvas (src/screens/online/signals): drawn in the canvas's frame; `open` is the card shown large now, `view` opens one, `tap` does what a tap on a card or a pile does (it opens a pile's list). */
  layer?: (frame: { top: number; width: number; height: number; open: string | null; view: (id: string) => void; tap: (id: string) => void }) => ReactNode;
  /** The player armed a two-tap dock button (or it went, null): the other player is told. */
  arm?: (button: DockButton | null) => void;
  /** A long press on a card of the table: true when the card menu took it. */
  hold?: (id: string) => boolean;
  /** What stands beside the menu button in the top bar (src/screens/online): the Watching and spectator chips and the Chat pill. `pillWidth` is its width in points at Medium, which the bar leaves room for. */
  pill?: ReactNode;
  pillWidth?: number;
  /** The banner of a lost connection (src/screens/online/connection/banner.tsx), drawn over the band `bannerRoom` (points at Medium) that the table keeps above the top bar while it shows; it is given the top inset. */
  banner?: (top: number) => ReactNode;
  bannerRoom?: number;
  /** The line over the dock's dimmed buttons while the connection is down: no answer can be sent, so the dock's buttons are dimmed with it. Null while they can send. */
  offline?: string | null;
  /** A transient line at the head of the dock's words (the chat's preview of a new line). */
  above?: ReactNode;
  /** Since your last move (src/screens/online/since): the sheet over the table, given what the table asks of the player now (the dock's title, or the other player's decision), which only the table's view knows. */
  since?: (ask: string) => ReactNode;
  /** The online table's quiet lines (src/screens/online/table-overlay.tsx), drawn over the table and under the card preview and the quest advance screen, so no line covers a card shown large. */
  overlay?: ReactNode;
  /** The seat threat dials as places a Point can name (the bar's `onDialBoxes`, converted by `dialSpots`): `publish` keeps their rects, `hold` is a long press on a seat's dial (a spectator has none). */
  dials?: { publish: (spots: readonly SpotRect[]) => void; hold?: (seat: number) => void };
};
