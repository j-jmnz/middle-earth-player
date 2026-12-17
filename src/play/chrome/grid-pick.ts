// The pick a dial's grid offers while a question is open (docs/design-system-table.md, The Glittering Caves' table pieces): the tiles of the offered caves and what a tap on them answers, through the tray's own `onTile`, so the answer is the option's id
// and the rows stay the way to pick for a screen reader. A cave question picks on one tap; the Setup's swap on two (the first cave, then a cave next to it), and a tap on the first again lets it go.
import { useState } from "react";

import type { DialGrid } from "../readouts/dials.ts";
import { cavesPick, pickedPair } from "../readouts/eorl/caves-pick.ts";
import type { GridPick } from "./dial-grid.tsx";

const NONE: ReadonlySet<string> = new Set();

/** The grid's pick for the open question's option ids and the ids picked now, or null when the question offers no cave. `then` runs after a pick (the map panel closes to show the row picked). */
export function useGridPick(grid: DialGrid | null | undefined, optionIds: readonly string[], pickedIds: readonly string[], onTile: (id: string) => void, then?: () => void): GridPick | null {
  const [start, setStart] = useState<{ cave: string; key: string } | null>(null);
  const pick = grid ? cavesPick(optionIds, grid.cells.map((cell) => cell.id)) : null;
  if (!grid || !pick) return null;
  const key = pickedIds.join(",");
  const nameOf = (id: string): string => grid.cells.find((cell) => cell.id === id)?.name ?? "this cave";
  if (pick.kind === "cave") {
    const picked = new Set(pickedIds.filter((id) => pick.options.has(id)));
    return {
      offered: new Set(pick.options.keys()),
      picked,
      line: `Tap an outlined ${grid.noun ?? "cave"} to choose it, or choose it in the list.`,
      hint: () => `Chooses this ${grid.noun ?? "cave"}`,
      onPick: (cave) => {
        const option = pick.options.get(cave);
        if (option == null) return;
        onTile(option);
        then?.();
      },
    };
  }
  // A start made before the last pick no longer holds: the rows or the other tile changed the answer.
  const first = start != null && start.key === key ? start.cave : null;
  const next = first != null ? pick.pairs.get(first) : null;
  const offered = first != null && next ? new Set([first, ...next.keys()]) : new Set(pick.pairs.keys());
  const picked = first != null ? new Set([first]) : (() => {
    const pair = pickedPair(pickedIds);
    return pair.length > 0 ? new Set(pair) : NONE;
  })();
  return {
    offered,
    picked,
    line: first != null ? `Now tap a cave next to ${nameOf(first)} to swap them. Tap ${nameOf(first)} again to let it go.` : "Tap a cave to swap, then a cave next to it. Or choose a swap in the list.",
    hint: (cave) => (first == null ? "Starts a swap with this cave" : cave === first ? "Lets this cave go" : `Swaps ${nameOf(first)} with this cave`),
    onPick: (cave) => {
      const option = first != null ? next?.get(cave) : undefined;
      if (first == null || cave === first) setStart(first == null ? { cave, key } : null);
      else if (option != null) {
        setStart(null);
        onTile(option);
        then?.();
      }
    },
  };
}
