// The landscape table's page. It bleeds: the view inside insets itself (barTop, view.tsx), so the top inset is not added twice (user
// report, 2026-10-30). The table's columns set its controls' widths at every window size (ParentWidth, use-size-class.ts).
import type { ComponentProps, ReactNode } from "react";

import { ParentWidth } from "../../ui/use-size-class";
import { Screen } from "../kit/chrome";

export function TableFrame({ onKeyDown, children }: { onKeyDown: ComponentProps<typeof Screen>["onKeyDown"]; children: ReactNode }) {
  return (
    <ParentWidth>
      <Screen testID="table" scene="table" bleed onKeyDown={onKeyDown}>
        {children}
      </Screen>
    </ParentWidth>
  );
}
