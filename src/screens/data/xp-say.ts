// What the Spend XP view says (campaign/xp-view.ts, XpWords), filled from the words table; the campaign layer imports no UI.
import type { XpWords } from "../../campaign/xp-view";
import type { Words } from "../../ui/words";

export function xpSay(w: Words): XpWords {
  return {
    level: (level) => w.xpLevel({ level }),
    upgraded: w.xpUpgraded,
    ofBoxes: (marked, boxes) => w.xpOfBoxes({ marked, boxes }),
    after: (scenario) => w.xpAfter({ scenario }),
    noUpgraded: w.xpNoUpgraded,
    pending: (picked) => w.xpPending({ picked }),
    boxesOf: (boxes) => w.xpBoxesOf({ boxes }),
    noneLeft: w.xpNoneLeft,
    toSpend: (left) => w.xpToSpend({ left }),
    picked: (picked, left) => w.xpPicked({ picked, left }),
    markedLabel: (name, marked, boxes) => w.xpMarkedLabel({ name, marked, boxes }),
    gained: (gained, unspent) => w.xpGainedLine({ gained, unspent }),
  };
}
