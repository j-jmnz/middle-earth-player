// The table's layers on the web and the desktop (table-layers.tsx is the phone's; metro.config.js serves this file in its place on the web platform only): the same layers, with the log
// docked under them in the wide window's trailing side margin where the fit leaves room (log-dock.tsx; docs/design-system-table.md, Wide window). The dock comes first, so a reading
// panel's scrim and the spotlight's darkness lie over it, and the card preview and the menu, which the view draws after these layers, stand above it.
import type { ComponentProps } from "react";
import { useStore } from "zustand";

import { keyPrefs } from "../../../ui/web/key-prefs.ts";
import { LOG_DOCK_GAP, logDockWidth, tableFit } from "../../../ui/web/table-fit.ts";
import { TableLayers as PhoneTableLayers } from "../table-layers.tsx";
import { LogDock } from "./log-dock.tsx";

export function TableLayers(props: ComponentProps<typeof PhoneTableLayers>) {
  const on = useStore(keyPrefs, (state) => state.prefs.fit);
  const { side } = tableFit(props.screen.width, props.screen.height, on);
  const width = logDockWidth(side);
  return (
    <>
      {width > 0 ? (
        // The insets the layers get hold the margin already (fit-frame.tsx), so the window's own right inset is what is left of them.
        <LogDock store={props.store} logNames={props.logNames} top={props.barBottom} bottom={Math.max(props.insets.bottom, LOG_DOCK_GAP)} right={props.insets.right - side + LOG_DOCK_GAP} width={width} />
      ) : null}
      <PhoneTableLayers {...props} />
    </>
  );
}
