// The dock's buttons by key on the web and the desktop (docs/design-system-table.md, Pointer and keys): Space is the primary, 1 to 9 the other answers in order
// (src/ui/web/table-shortcuts.ts). The web's copy of the dock's buttons (buttons.canvaskit.tsx) registers its press here, so a key runs the press a click runs, with its
// arming, its pause and its sound; the latest dock mounted is the one the keys reach (the quest advance screen's over the table's). Each keyed button wears a small label
// with its key while the Key labels setting is on (src/ui/web/key-prefs.ts) and the keys reach its dock; the label takes no press and no room, so the buttons keep
// their size and place.
import { useEffect, useEffectEvent, useState, type ReactNode } from "react";
import { View } from "react-native";
import { useStore } from "zustand";

import { usePadActive } from "../../../../ui/web/gamepad/pad-store.ts";
import { keyPrefs } from "../../../../ui/web/key-prefs.ts";
import type { Dock, DockButton } from "../../table-choice.ts";
import { dockButton, dockKeys, registerDock, spaceFits, type DockSlot } from "./dock-slots.ts";
import { RING_OFFSET, RING_WIDTH } from "../../../../ui/focus-ring-style.ts";
import { CONTROL_RADIUS } from "../../../../ui/radius.ts";
import { textSize, useUiScale } from "../../../../ui/ui-scale.ts";
import { useTableTokens } from "../../../../ui/use-table-tokens.ts";
import { Text } from "../../../../ui/text.tsx";
import { useWords } from "../../../../ui/words/index.ts";

/** Registers the dock's buttons for the keys while the dock is mounted; true while the keys reach this dock, so it wears its key labels. */
export function useDockKeys(dock: Dock, press: (button: DockButton) => void): boolean {
  // Read through an effect event: the dock registers once, and a key reads the moment's buttons as they are now.
  const onKey = useEffectEvent((slot: DockSlot) => {
    const button = dockButton(dock, slot);
    if (button) press(button);
    return button != null;
  });
  const [token] = useState(() => ({}));
  useEffect(() => registerDock((slot) => onKey(slot), token), [token]);
  return useStore(dockKeys, (state) => state.top === token && !state.covered);
}

// The room a focus ring takes outside its control (focus-ring-style.ts): a corner label starts below the primary's ring, which the answers' row sits under by its
// margin (6 pt, or 4 on a dense dock; buttons.canvaskit.tsx).
const ANSWER_MARGIN = 6;
const DENSE_MARGIN = 4;
/**
 * A button with its key's label: in the primary's right end (`word`, only while the word leaves it room), or over an answer's top right corner, clear of the
 * primary's focus ring and gone while the answer itself holds focus, so no ring is covered. No label while the shortcuts or the labels are off, or the keys do not
 * reach this dock (`here`).
 */
export function KeyHint({ label, here, corner = false, dense = false, word, children }: { label: string | null; here: boolean; corner?: boolean; dense?: boolean; word?: string; children: ReactNode }) {
  const t = useTableTokens();
  const s = useUiScale();
  const w = useWords();
  // While a gamepad is in use the primary wears X, its button, and the other answers, which the cursor goes to, wear nothing.
  const pad = usePadActive();
  const keyed = useStore(keyPrefs, (state) => state.prefs.hints && (pad || state.prefs.shortcuts));
  const worn = pad && label != null ? (corner ? null : w.padKeys.x) : label;
  const [width, setWidth] = useState(0);
  const [focused, setFocused] = useState(false);
  const room = word == null || spaceFits(word, width, s);
  const shown = keyed && here && worn != null && room && !(corner && focused);
  const top = RING_WIDTH + RING_OFFSET - (dense ? DENSE_MARGIN : ANSWER_MARGIN);
  const place = corner ? { top: top * s, right: -4 * s } : { top: 0, bottom: 0, right: 10 * s, justifyContent: "center" as const };
  return (
    <View style={{ position: "relative" }} onLayout={(event) => setWidth(event.nativeEvent.layout.width)} onFocus={() => setFocused(true)} onBlur={() => setFocused(false)}>
      {children}
      {shown ? (
        <View pointerEvents="none" aria-hidden testID={`key-hint-${worn}`} style={{ position: "absolute", ...place }}>
          <View style={{ borderRadius: CONTROL_RADIUS, borderWidth: 1 * s, borderColor: t.hairline, backgroundColor: t.raised, paddingHorizontal: 5 * s, minWidth: 18 * s, alignItems: "center" }}>
            <Text style={{ fontSize: textSize(s, pad ? 13 : 10), lineHeight: (pad ? 18 : 14) * s, color: pad ? t.bone : t.muted }}>{worn}</Text>
          </View>
        </View>
      ) : null}
    </View>
  );
}
