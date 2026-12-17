// What this player's hand shows, sent (docs/design-system-table.md, Live signals): the source joins the table store's pick, the canvas's resting finger and drag (`attention.ts`), the pointer's hover and the card open large into
// one view, and gives it to the online store's sender, which sends it on change only, about ten a second at most, and not while the app is hidden. It runs outside React, so a drag's samples render nothing here. A spectator
// has no source: it sends none. When the table goes, the empty view is shown, so the other player's mark ends at once.
import type { OnlineStore } from "../../../campaign/online";
import { EMPTY_VIEW } from "../../../campaign/online/protocol";
import type { Attention } from "../../../play/store/attention";
import type { TableStore } from "../../../play/store/store";

import { viewOf } from "./view-of";

export interface ViewSource {
  hover(id: string | null): void;
  open(id: string | null): void;
  /** Starts listening and shows the view now; returns the stop. */
  start(): () => void;
}

export function createViewSource(table: TableStore, attention: Attention, online: Pick<OnlineStore, "show">): ViewSource {
  let hover: string | null = null;
  let open: string | null = null;
  const push = () => {
    const now = table.getState();
    online.show(viewOf(now.game, { selected: now.selected, rest: attention.rested(), hover, open, drag: attention.dragged() }, now.openHands));
  };
  return {
    hover(id) {
      if (id === hover) return;
      hover = id;
      push();
    },
    open(id) {
      if (id === open) return;
      open = id;
      push();
    },
    start() {
      const offs = [table.subscribe(push), attention.subscribe(push)];
      push();
      return () => {
        for (const off of offs) off();
        online.show(EMPTY_VIEW);
      };
    },
  };
}
