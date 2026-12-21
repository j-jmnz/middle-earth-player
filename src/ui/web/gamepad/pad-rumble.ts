// The table's haptics on a gamepad (src/ui/web/haptics.canvaskit.ts): how strong and how long each one shakes the pad. Short and weak, in the order of the phone's ticks: a token is the lightest and a strike the
// firmest. Only while the pad is the input in use, so a pad on the desk does not answer a mouse.
import { tableSettings } from "../../table-settings.ts";
import { rumble } from "./pad-loop.ts";
import { padActive } from "./pad-store.ts";

export type PadTick = "armed" | "sent" | "refused" | "land" | "token" | "impact" | "decision";

export const RUMBLES: Readonly<Record<PadTick, { strength: number; ms: number }>> = {
  token: { strength: 0.15, ms: 20 },
  armed: { strength: 0.2, ms: 25 },
  land: { strength: 0.25, ms: 30 },
  sent: { strength: 0.35, ms: 45 },
  decision: { strength: 0.45, ms: 60 },
  refused: { strength: 0.5, ms: 110 },
  impact: { strength: 0.6, ms: 70 },
};

/** Shakes the pad for a tick, under the Vibration setting. */
export function rumbleFor(tick: PadTick): void {
  if (!padActive() || !tableSettings.getState().settings.haptics) return;
  const { strength, ms } = RUMBLES[tick];
  rumble(strength, ms);
}
