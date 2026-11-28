// The dock's buttons by key on the web and the desktop (docs/design-system-table.md, Pointer and keys): Space is the primary, 1 to 9 the other answers in order
// (src/ui/web/table-shortcuts.ts). The web's copy of the dock's buttons (buttons.canvaskit.tsx) registers its press here, so a key runs the press a click runs, with its
// arming, its pause and its sound; the latest dock mounted is the one the keys reach (the quest advance screen's over the table's). Each keyed button wears a small label
// with its key while the Key labels setting is on (src/ui/web/key-prefs.ts); the label takes no press and no room, so the buttons keep their size and place.
import { useEffect, useEffectEvent, type ReactNode } from "react";
import { View } from "react-native";
import { useStore } from "zustand";

import { keyPrefs } from "../../../../ui/web/key-prefs.ts";
import type { Dock, DockButton } from "../../table-choice.ts";
import { dockButton, registerDock, type DockSlot } from "./dock-slots.ts";
import { CONTROL_RADIUS } from "../../../../ui/radius.ts";
import { useUiScale } from "../../../../ui/ui-scale.ts";
import { useTableTokens } from "../../../../ui/use-table-tokens.ts";
import { Text } from "../../../../ui/text.tsx";

/** Registers the dock's buttons for the keys while the dock is mounted. */
export function useDockKeys(dock: Dock, press: (button: DockButton) => void): void {
  // Read through an effect event: the dock registers once, and a key reads the moment's buttons as they are now.
  const onKey = useEffectEvent((slot: DockSlot) => {
    const button = dockButton(dock, slot);
    if (button) press(button);
    return button != null;
  });
  useEffect(() => registerDock((slot) => onKey(slot)), []);
}

/** A button with its key's label: in the primary's right end, or over an answer's top right corner. No label while the shortcuts or the labels are off. */
export function KeyHint({ label, corner = false, children }: { label: string | null; corner?: boolean; children: ReactNode }) {
  const t = useTableTokens();
  const s = useUiScale();
  const shown = useStore(keyPrefs, (state) => state.prefs.shortcuts && state.prefs.hints);
  const place = corner ? { top: -6 * s, right: -4 * s } : { top: 0, bottom: 0, right: 10 * s, justifyContent: "center" as const };
  return (
    <View style={{ position: "relative" }}>
      {children}
      {shown && label != null ? (
        <View pointerEvents="none" aria-hidden testID={`key-hint-${label}`} style={{ position: "absolute", ...place }}>
          <View style={{ borderRadius: CONTROL_RADIUS, borderWidth: 1 * s, borderColor: t.hairline, backgroundColor: t.raised, paddingHorizontal: 5 * s, minWidth: 18 * s, alignItems: "center" }}>
            <Text style={{ fontSize: 10 * s, lineHeight: 14 * s, color: t.muted }}>{label}</Text>
          </View>
        </View>
      ) : null}
    </View>
  );
}
