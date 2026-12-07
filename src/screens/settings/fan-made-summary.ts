// The Storage row's line on Settings' first page in a build that downloads fan-made pictures (docs/design-system.md, Pictures on this device): the title and the state of the downloads. One string from one
// selector, so a change that leaves the words alone renders nothing. Null where the build has no queue, and the row keeps the platform's line.
import { createStore } from "zustand/vanilla";
import { useStore } from "zustand";

import type { CategoryId } from "../../play/chrome/settings-catalog";
import { FAN_MADE_FILES } from "../images/fan-made/list";
import { NO_FILES, storageSummary } from "../images/fan-made/plan";
import type { FanMadeState } from "../images/fan-made/run";
import { fanMadeQueue } from "../images/fan-made/session";

const INERT = createStore<FanMadeState>()(() => ({ scanned: false, held: NO_FILES, runs: {} }));
const STORE = fanMadeQueue ? fanMadeQueue.store : INERT;
const HAS_QUEUE = fanMadeQueue !== null;

export function useFanMadeSummary(): string | null {
  const line = useStore(STORE, (state) => storageSummary(FAN_MADE_FILES, state));
  return HAS_QUEUE ? line : null;
}

/** The Storage row's own line where the build has one; another category's row, or a build with no queue, keeps the catalog's line. */
export const storageDetail = (id: CategoryId, line: string | null): string | null => (id === "storage" ? line : null);
