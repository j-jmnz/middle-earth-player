// What the Android hardware Back does on the table, one layer at a time, topmost first:
//   0. a combat spotlight that is playing: Back skips it (nothing under it is touched);
//   0b. a hand scrub that is open (a finger is down on the hand): Back cancels it, the hand settles back and nothing opens;
//   0c. a peek at the other seat (phase 26): Back ends it, the table shows the acting seat again and nothing else closes;
//   1. the table menu, the dock's More popover or its "i" popover (they share a frame; only one is ever open);
//   2. the card preview;
//   3. the reading layer (the threat panel, the Pauses panel, the table settings, a discard pile's list, the log; reading.ts);
//   4. a sheet the player opened from the table (a payment, a host, an Action; nothing was sent);
//   5. the choice tray, which it folds;
//   6. the other player's window (other-player/window.tsx), which stays through all of these;
//   and only then it leaves the table. A folded tray stays a choice the engine is waiting for; leaving loses nothing because
// every accepted intent is already saved.
export type BackLayers = { spotlightOpen: boolean; scrubOpen: boolean; peekOpen: boolean; menuOpen: boolean; moreOpen: boolean; linesOpen: boolean; previewOpen: boolean; readingOpen: boolean; overlayOpen: boolean; panelOpen: boolean; windowOpen: boolean };

export type BackStep = "skipSpotlight" | "cancelScrub" | "endPeek" | "closeMenu" | "closeMore" | "closeLines" | "closePreview" | "closeReading" | "closeOverlay" | "foldPanel" | "closeWindow" | "leave";

export function backStep(layers: BackLayers): BackStep {
  if (layers.spotlightOpen) return "skipSpotlight";
  if (layers.scrubOpen) return "cancelScrub";
  if (layers.peekOpen) return "endPeek";
  if (layers.menuOpen) return "closeMenu";
  if (layers.moreOpen) return "closeMore";
  if (layers.linesOpen) return "closeLines";
  if (layers.previewOpen) return "closePreview";
  if (layers.readingOpen) return "closeReading";
  if (layers.overlayOpen) return "closeOverlay";
  if (layers.panelOpen) return "foldPanel";
  if (layers.windowOpen) return "closeWindow";
  return "leave";
}

/**
 * Whether a hardware keyboard's Z may run the dock's Undo: the touch path could press it, so nothing is open over the table (a playing
 * spotlight, an open scrub, the menu or a popover, the preview, a reading layer, a sheet opened from the table). A folded or open choice
 * tray, a peek and the other player's window leave the Undo button where it is.
 */
export function undoAllowed(layers: BackLayers): boolean {
  return !(layers.spotlightOpen || layers.scrubOpen || layers.menuOpen || layers.moreOpen || layers.linesOpen || layers.previewOpen || layers.readingOpen || layers.overlayOpen);
}
