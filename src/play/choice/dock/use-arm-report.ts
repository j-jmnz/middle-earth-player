// Tells the table (an online table's armed signal, docs/design-system-table.md, Live signals) which dock button is armed: the button when it arms, null when the player acts, another button arms, the wait ends or the dock goes.
// The two-tap state itself stays in the buttons; this only reports it, so local play (no `onArm`) reports nothing.
import { useEffect, useEffectEvent } from "react";

import type { DockButton } from "../table-choice.ts";

export function useArmReport(armed: DockButton | null, onArm: ((button: DockButton | null) => void) | undefined): void {
  const report = useEffectEvent((on: boolean) => onArm?.(on ? armed : null));
  const key = armed?.testID ?? null;
  useEffect(() => {
    report(key !== null);
  }, [key]);
  useEffect(() => () => report(false), []);
}
