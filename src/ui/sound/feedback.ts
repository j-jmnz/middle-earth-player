// Feedback that is both a haptic and a sound at the same moment (docs/design-system-table.md, Haptics and Sound).
import { tickDecision, tickRefused } from "../haptics.ts";
import { playSound } from "./sound.ts";

/** The reducer refused an intent, the table refused a play it cannot pay for, or an unplayable card was let go: the reject tick and the error sound. */
export function refusedFeedback(): void {
  tickRefused();
  playSound("ui.error");
}

/** A decision came to the player at an online table (Settings, Online play: Sound for my decision, Haptic for my decision): the tick and the notice sound, each only where its own switch is on. The Vibration and Sound effects switches still hold. */
export function decisionFeedback(on: { sound: boolean; haptic: boolean }): void {
  if (on.haptic) tickDecision();
  if (on.sound) playSound("ui.notice");
}
