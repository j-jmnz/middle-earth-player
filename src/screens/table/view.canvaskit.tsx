// The table on the web and the desktop (view.tsx is the phone's, unchanged; metro.config.js serves this file in its place on the web platform only): the same view inside the
// wide-window frame (web/fit-frame.tsx), which draws a large window's table larger and as one centred block (docs/design-system-table.md, Wide window).
import type { ComponentProps } from "react";

import { TableView as PhoneTableView } from "./view.tsx";
import { FitFrame } from "./web/fit-frame";

export type { OpenedTable, TableNav } from "./view.tsx";

export function TableView(props: ComponentProps<typeof PhoneTableView>) {
  return (
    <FitFrame>
      <PhoneTableView {...props} />
    </FitFrame>
  );
}
