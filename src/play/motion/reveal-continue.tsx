// The Continue under a revealed card that waits for a tap (docs/design-system-table.md, Motion, Reveal; After each reveal set to Wait for a
// tap): the player reads the card at full size for as long as they want, then the run moves on to the next card (reveal-steps.ts). A view
// over the canvas, not a drawing on it, so it is a real button for a keyboard and a screen reader. Only the button takes a touch.
import { View } from "react-native";

import { SecondaryButton } from "../../ui/buttons.tsx";
import { touch, useUiScale } from "../../ui/ui-scale.ts";
import type { RevealWait } from "./reveal.ts";

/** The button's height, in Medium's points (the secondary's; touch() keeps it at least 44 pt). */
export const CONTINUE_H = 44;

/** About the button's width, in Medium's points: the table keeps this much room for it beside the card. */
export const CONTINUE_W = 110;

/**
 * The words the button says to a screen reader: the card and what it did (its line, which the canvas draws and a reader cannot reach), which
 * card of the run it is, and what the tap does.
 */
export function continueLabel(wait: RevealWait, line: string): string {
  const said = line === "" ? "" : `${line}. `;
  const last = wait.index + 1 >= wait.count;
  return `${said}Revealed card ${wait.index + 1} of ${wait.count}. ${last ? "Continue." : "Continue to the next card."}`;
}

/**
 * Beside the shown card: its left edge at `x`, its foot at `foot` (the card's foot, or above the line where the line covers it), so it covers none of the card and its line. A
 * secondary, not a primary: the dock's primary still answers the rules, and the two must not look like one action. The web's Space presses it
 * while it shows (reveal-wait-store.ts).
 */
export function RevealContinue({ wait, line, x, foot, onPress }: { wait: RevealWait; line: string; x: number; foot: number; onPress: () => void }) {
  const s = useUiScale();
  return (
    <View pointerEvents="box-none" style={{ position: "absolute", left: x, top: foot - touch(s, CONTINUE_H), flexDirection: "row" }}>
      <SecondaryButton label="Continue" tone="bone" onPress={onPress} accessibilityLabel={continueLabel(wait, line)} testID="reveal-continue" />
    </View>
  );
}
