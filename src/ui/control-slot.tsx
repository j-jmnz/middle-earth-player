// Where a control stands (docs/design-system.md, Tablets): outside compact a button or a filling Segmented is as wide as its words,
// unless a parent that sets its width (an action bar, a primary plate, the briefing's bar, the table) says to fill it.
import { createContext, type ReactNode } from "react";

import type { ControlSlot } from "./size-class.ts";

export const ControlSlotContext = createContext<ControlSlot>("page");

/** Everything inside keeps the width its parent gives it, at every window size. */
export function ParentWidth({ children }: { children: ReactNode }) {
  return <ControlSlotContext.Provider value="parent">{children}</ControlSlotContext.Provider>;
}
