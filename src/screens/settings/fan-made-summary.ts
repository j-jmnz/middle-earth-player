// The Storage row's line on Settings' first page in a build that downloads pictures (docs/design-system.md, Pictures on this device): the title and the state of the downloads, the official pictures' where the
// build downloads them (they are what the player waits for), else the fan-made pictures'. One string from one
// selector, so a change that leaves the words alone renders nothing. Null where the build has no queue, and the row keeps the platform's line.
import { createStore } from "zustand/vanilla";
import { useStore } from "zustand";

import type { CategoryId } from "../../play/chrome/settings-catalog";
import { FAN_MADE_FILES } from "../images/fan-made/list";
import { NO_FILES, storageSummary } from "../images/fan-made/plan";
import type { FanMadeState } from "../images/fan-made/run";
import { fanMadeQueue } from "../images/fan-made/session";
import { OFFICIAL_QUEUE_FILES, officialQueue } from "../images/official/session";
import { OFFICIAL_TITLE } from "../images/official/words";

const INERT = createStore<FanMadeState>()(() => ({ scanned: false, held: NO_FILES, runs: {} }));
const QUEUE = officialQueue ?? fanMadeQueue;
const STORE = QUEUE ? QUEUE.store : INERT;
const HAS_QUEUE = QUEUE !== null;
const FILES = officialQueue ? OFFICIAL_QUEUE_FILES : FAN_MADE_FILES;
const TITLE = officialQueue ? OFFICIAL_TITLE : undefined;
// The first-launch sheet's Later points here, so the row says the official pictures are not on the device.
const EMPTY = officialQueue ? "Not downloaded" : "";

export function useFanMadeSummary(): string | null {
  const line = useStore(STORE, (state) => storageSummary(FILES, state, TITLE, EMPTY));
  return HAS_QUEUE ? line : null;
}

/** The Storage row's own line where the build has one; another category's row, or a build with no queue, keeps the catalog's line. */
export const storageDetail = (id: CategoryId, line: string | null): string | null => (id === "storage" ? line : null);
