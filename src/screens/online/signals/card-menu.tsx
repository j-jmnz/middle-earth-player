// The card menu of an online table (docs/design-system-table.md, Live signals): a long press on a card of the table opens the table's popover beside it with View the card and Point at this card, and, on a character of this
// player's own while the other player decides, the rows that prepare an answer. It stands to the right of the card, or to its left near the right edge, and inside the canvas.
import { useRef } from "react";

import type { MenuRow } from "../../../play/store/signal-facts";
import { ROW_WORDS } from "../../../play/words/online/signals";
import { PopoverFrame, PopoverRow, type PopoverRowItem, type PressableRef } from "../../../ui/popover-frame";
import type { Rect } from "../../../play/layout/layout";
import { menuPlace } from "./menu-place";
import { useUiScale } from "../../../ui/ui-scale";
import { useWords } from "../../../ui/words";

const WIDTH = 236;
const ROW_HEIGHT = 52;

const ITEMS: Readonly<Record<Exclude<MenuRow, "pointPlace">, PopoverRowItem>> = {
  view: { testID: "card-menu-view", label: ROW_WORDS.view },
  point: { testID: "card-menu-point", label: ROW_WORDS.point },
  defend: { testID: "card-menu-defend", label: ROW_WORDS.defend },
  commit: { testID: "card-menu-commit", label: ROW_WORDS.commit },
  uncommit: { testID: "card-menu-uncommit", label: ROW_WORDS.uncommit },
  openPile: { testID: "card-menu-open-pile", label: ROW_WORDS.openPile },
  clear: { testID: "card-menu-clear", label: ROW_WORDS.clear, tone: "accent" },
  takeEnemy: { testID: "card-menu-say-takeEnemy", label: ROW_WORDS.takeEnemy },
  canDefend: { testID: "card-menu-say-canDefend", label: ROW_WORDS.canDefend },
  needHelp: { testID: "card-menu-say-needHelp", label: ROW_WORDS.needHelp },
  leaveIt: { testID: "card-menu-say-leaveIt", label: ROW_WORDS.leaveIt },
};

export function CardMenu({ rect, rows, pointLabel, frame, onRow, onClose }: { rect: Rect | null; rows: readonly MenuRow[]; pointLabel?: string; frame: { width: number; height: number }; onRow: (row: MenuRow) => void; onClose: () => void }) {
  const s = useUiScale();
  const w = useWords();
  const first = useRef<PressableRef>(null);
  const width = WIDTH * s;
  const height = rows.length * ROW_HEIGHT * s + 24 * s;
  const place = rect ? menuPlace(rect, frame, width, height) : { left: 0, top: 0, origin: "left top" };
  return (
    <PopoverFrame
      open={rect !== null}
      place={{ left: place.left, top: place.top }}
      width={width}
      origin={place.origin}
      ids={{ layer: "card-menu-layer", scrim: "card-menu-scrim", popover: "card-menu" }}
      closeLabel={w.onCloseCardMenu}
      focusRef={first}
      onClose={onClose}
    >
      {rows.map((row, at) => (
        <PopoverRow key={row} item={row === "pointPlace" ? { testID: "card-menu-point-place", label: pointLabel ?? "" } : ITEMS[row]} rowRef={at === 0 ? first : undefined} onPress={() => onRow(row)} />
      ))}
    </PopoverFrame>
  );
}
