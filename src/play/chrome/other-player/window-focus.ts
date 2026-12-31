// Where a keyboard's focus goes with the other player's window in a browser (docs/design-system-table.md, The other player's window): into the window when a key opened it, and back to what opened it when
// it closes under the focus. A click moves nothing, and a phone has no such focus.
import { useEffect, type ComponentRef, type RefObject } from "react";
import type { View } from "react-native";

export function useWindowFocus(ref: RefObject<ComponentRef<typeof View> | null>): void {
  useEffect(() => {
    if (typeof document === "undefined") return;
    const opener = document.activeElement;
    if (!(opener instanceof HTMLElement) || !opener.matches(":focus-visible")) return;
    ref.current?.focus();
    return () => {
      const now = document.activeElement;
      if ((now == null || now === document.body) && opener.isConnected) opener.focus();
    };
  }, [ref]);
}
