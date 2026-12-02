// The frame the web app's two sheets share (install-sheet.tsx, android-sheet.tsx; docs/design-system.md, Install steps): a paper sheet on the stale sheet's frame, shown when its hook says it is open
// and never on a table. The scrim and Back answer with the sheet's quiet answer, so a third sheet is a footer, a body and a writer, not another copy of this.
import { usePathname } from "expo-router";
import type { ReactNode } from "react";

import { PaperSheet } from "../kit/chrome";
import { SheetModal } from "../kit/sheet-modal";
import { isTableRoute } from "../update/ribbon-place";
import { webPrefsStore, type WebPrefs } from "./prefs";

/** The writer of a sheet's answer: stores it in the web app's row. */
export const answerWith = (change: Partial<WebPrefs>) => () => webPrefsStore.getState().update(change);

type Props = {
  /** The sheet's open hook said yes. */
  open: boolean;
  /** The quiet answer: Back and the scrim give it. */
  onClose: () => void;
  /** What a screen reader hears on the scrim: the quiet button's own label. */
  closeLabel: string;
  title: string;
  footer: ReactNode;
  children: ReactNode;
};

export function WebSheet({ open, onClose, closeLabel, title, footer, children }: Props) {
  const path = usePathname();
  if (!open || isTableRoute(path)) return null;
  return (
    <SheetModal visible onRequestClose={onClose} scrimLabel={closeLabel}>
      <PaperSheet title={title} footer={footer}>
        {children}
      </PaperSheet>
    </SheetModal>
  );
}
