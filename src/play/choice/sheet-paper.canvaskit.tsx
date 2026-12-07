// A choice row on the web and the desktop: the phone's Tile (sheet-paper.tsx, unchanged; metro.config.js serves this file in its place on the web platform only),
// with a right click that reads the card as the phone's long press does (docs/design-system-table.md, Pointer and keys). The rows of the choice tray, of the quest
// advance screen and of a pile's list are such rows, and their cards are not drawn on the table's canvas, so the table's own right click never reaches them.
// The rest of the file is the phone's, as it is.
import type { ComponentProps, MouseEvent, ReactNode } from "react";
import { View, type ViewProps } from "react-native";

import { Tile as PhoneTile } from "./sheet-paper";

export { SheetCornersContext, SheetFrame, Stats, Why, type SheetCorners } from "./sheet-paper";

// react-native-web hands a View's `onContextMenu` to the element; React Native's types do not name it.
type WebViewProps = ViewProps & { onContextMenu?: (event: MouseEvent) => void };
const WebView = View as unknown as (props: WebViewProps) => ReactNode;

/**
 * The phone's row. A right click on a row whose long press reads a card opens that card (the browser's own menu does not open); a row with no card keeps
 * the browser's menu. A finger's long press, which Chromium also sends as a right click, is the Pressable's: it stops that event before it gets here.
 */
export function Tile(props: ComponentProps<typeof PhoneTile>) {
  const read = props.onLongPress;
  return (
    <WebView
      collapsable={false}
      onContextMenu={
        read
          ? (event) => {
              event.preventDefault();
              read();
            }
          : undefined
      }
    >
      <PhoneTile {...props} />
    </WebView>
  );
}
