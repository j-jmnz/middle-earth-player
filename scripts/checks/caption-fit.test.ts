// Rules: docs/design-system-table.md (Top bar). Every scenario's dials and seat marks pass `fitsCaption` (src/play/chrome/top-bar-layout.ts) on the tables a reviewer looks at: the table a scenario starts with (one seat, two,
// two with a 40-card deck) and each moment of its test/scenarios/<id>/screens.ts. A caption that does not fit is cut at 667 x 375, and a seat mark whose caption is only "P1" while its label says more hides its count.
// It cannot see a caption that grows with a count no moment reaches (a damage at 10): that is a reading for the scenario's own table test. A finding fails the test; a listed one that is no finding is stale.
import { describe, expect, it } from "vitest";

import { PLAYABLE_SCENARIOS } from "../../src/campaign/playable.ts";
import { captionOf, fitsCaption } from "../../src/play/chrome/top-bar-layout.ts";
import { scenarioDials, seatMarks } from "../../src/play/readouts/scenario-dials.ts";
import { scenariosWithScreens, screensOf } from "../../test/harness/screens.ts";
import type { Layout } from "../../test/harness/scene-kit.ts";
import { sceneTable } from "../game/scene-source.ts";

// A finding with the reason it stays. Empty when every caption fits.
const LISTED: Readonly<Record<string, string>> = {
  // The printed name of the set-aside deck (10 letters, one over the budget): a short word ("Deck", "Under") reads as the player's deck or the cards under a location; the caption shrinks to about 0.9 (`minimumFontScale` 0.8).
  "the-stewards-fear: Underworld": "the printed deck name, shown whole and shrunk to fit",
};

const FILLER = Array.from({ length: 40 }, () => "filler");
const START: readonly Layout[] = [{ seats: 1 }, { seats: 2 }, { seats: 2, deckOf: FILLER }];

type Item = { label: string; short?: string };

function findingsOf(id: string, layout: Layout): string[] {
  const made = sceneTable(id, layout);
  const nameOf = (code: string) => made.cards.get(code)?.name ?? code;
  const dials: readonly Item[] = scenarioDials(made.state, made.ctx, nameOf);
  const marks: readonly Item[] = seatMarks(made.state, made.ctx);
  const found: string[] = [];
  for (const item of [...dials, ...marks]) {
    const caption = captionOf(item.label, item.short);
    if (!fitsCaption(caption)) found.push(`${id}: ${item.label}`);
  }
  // A seat mark whose caption is the bare seat ("P1") while the label holds more.
  for (const item of marks) if (/^P\d+$/.test(captionOf(item.label, item.short)) && item.label !== captionOf(item.label, item.short)) found.push(`${id}: ${item.label} (caption is the seat only)`);
  return found;
}

describe("the captions of the dials and seat marks", () => {
  it("fit the dial's caption on each start table and each screen moment", async () => {
    const found = new Set<string>();
    for (const id of PLAYABLE_SCENARIOS) for (const layout of START) for (const entry of findingsOf(id, layout)) found.add(entry);
    for (const id of scenariosWithScreens()) for (const moment of await screensOf(id)) for (const entry of findingsOf(id, moment.layout)) found.add(entry);
    const list = [...found].sort();
    expect(list.filter((entry) => LISTED[entry] == null), "a caption that does not fit: give the dial a `short`").toEqual([]);
    expect(Object.keys(LISTED).filter((entry) => !list.includes(entry)), "stale entries").toEqual([]);
  }, 300_000);
});
