// The Continue under a revealed card that waits for a tap (docs/design-system-table.md, Motion, Reveal; After each reveal set to Wait for a
// tap): the player reads the card at full size for as long as they want, then the run moves on to the next card (reveal-steps.ts). A view
// over the canvas, not a drawing on it, so it is a real button for a keyboard and a screen reader. Only the button takes a touch.
import { View } from "react-native";

import { PrimaryButton } from "../../ui/buttons.tsx";
import type { RevealWait } from "./reveal.ts";

/** The button's height, in Medium's points (the compact primary's). */
export const CONTINUE_H = 44;

/** The words the button says to a screen reader: which card of the run waits, and what the tap does. */
export function continueLabel(wait: RevealWait): string {
  const last = wait.index + 1 >= wait.count;
  return last ? `Continue. Revealed card ${wait.index + 1} of ${wait.count}, the last` : `Continue to the next revealed card. Card ${wait.index + 1} of ${wait.count}`;
}

/** Centred on `x` under the shown card, its top at `top`. */
export function RevealContinue({ wait, x, top, onPress }: { wait: RevealWait; x: number; top: number; onPress: () => void }) {
  return (
    <View pointerEvents="box-none" style={{ position: "absolute", left: 0, top, width: x * 2, alignItems: "center" }}>
      <PrimaryButton label="Continue" compact onPress={onPress} accessibilityLabel={continueLabel(wait)} testID="reveal-continue" />
    </View>
  );
}
