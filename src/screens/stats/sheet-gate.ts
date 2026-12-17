// When the first-open statistics sheet shows, and with which parts (docs/architecture.md, Statistics). Pure, so a test reads the rule. The sheet is for a signed-out player only: a signed-in player sees none and
// the count signal goes from their first open. A player who never saw it and never sent a signal is told both parts; one who sent while signed in and signed out later is asked only about the games. It is
// shown once, a moment after the app opens, never over another sheet or the table, and any answer, the scrim and Back included, ends it for good.
import type { StatsRecord } from "./record";

export type SheetKind = "both" | "games";

export type GateInput = {
  /** The stats server is live and this is a release build. */
  enabled: boolean;
  /** The stored record was read. */
  loaded: boolean;
  /** The account record was read. */
  known: boolean;
  signedIn: boolean;
  record: StatsRecord;
  onTable: boolean;
  /** Another sheet is open, or the first-launch pictures question is about to be. */
  otherSheet: boolean;
  /** The pause after opening has passed. */
  ready: boolean;
};

export function sheetKind(input: GateInput): SheetKind | null {
  const { record } = input;
  if (!input.enabled || !input.loaded || !input.known || !input.ready || input.signedIn || input.onTable || input.otherSheet) return null;
  if (record.shown || record.gamesAnswered) return null;
  return record.lastDay === null ? "both" : "games";
}
