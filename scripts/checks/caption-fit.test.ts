// Rules: docs/design-system-table.md (Top bar). Every scenario's dials and seat marks pass `fitsCaption` (src/play/chrome/top-bar-layout.ts) on the table a scenario starts with, one seat and two, and
// with a full deck: a caption that does not fit is cut at 667 x 375. Three Vengeance of Mordor reviews found a cut caption (The City of Ulfast, Challenge of the Wainriders, Under the Ash Mountains).
// It reads the table at its start, so a caption that grows with a count (a deck at 3 digits, a damage at 10) is a reading for the scenario's own table test; this catches the label and `short` a
// scenario writes. A dial that is listed below shows its whole label and shrinks to fit (`captionOf`), with the reason; a new finding fails the test and a listed one that fits now is stale.
import { describe, expect, it } from "vitest";

import { PLAYABLE_SCENARIOS } from "../../src/campaign/playable.ts";
import { captionOf, fitsCaption } from "../../src/play/chrome/top-bar-layout.ts";
import { scenarioDials, seatMarks } from "../../src/play/readouts/scenario-dials.ts";
import { tableFromLayout, type Layout } from "../../test/harness/scene-kit.ts";

const SHRINKS: Readonly<Record<string, string>> = {
  "the-stewards-fear: Underworld": "A one-word label with no \" · \" and no `short`: the caption shows whole and shrinks to fit (table-chrome.tsx).",
  "assault-on-osgiliath: Controlled": "A one-word label with no \" · \" and no `short`: the caption shows whole and shrinks to fit (table-chrome.tsx).",
};

const FILLER = Array.from({ length: 40 }, () => "filler");
const LAYOUTS: readonly Layout[] = [{ seats: 1 }, { seats: 2 }, { seats: 2, deckOf: FILLER }];

function misfits(): string[] {
  const found = new Set<string>();
  for (const id of PLAYABLE_SCENARIOS) {
    for (const layout of LAYOUTS) {
      const made = tableFromLayout(id, layout);
      const nameOf = (code: string) => made.cards.get(code)?.name ?? code;
      const items: readonly { label: string; short?: string }[] = [...scenarioDials(made.state, made.ctx, nameOf), ...seatMarks(made.state, made.ctx)];
      for (const item of items) if (!fitsCaption(captionOf(item.label, item.short))) found.add(`${id}: ${item.label}`);
    }
  }
  return [...found].sort();
}

describe("the captions of the dials and seat marks", () => {
  it("fit the dial's caption, except the listed ones that shrink", () => {
    const found = misfits();
    expect(found.filter((entry) => SHRINKS[entry] == null), "a caption that does not fit: give the dial a `short`").toEqual([]);
    expect(Object.keys(SHRINKS).filter((entry) => !found.includes(entry)), "stale entries").toEqual([]);
  }, 120_000);
});
