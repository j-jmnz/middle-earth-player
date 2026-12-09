// Rules: rr.the-word-choose, rr.then, rr.discard-pile-and-victory-display (data/rules/entries.json). What the tray says when a player card of Mustering of the Rohirrim (305144 to 305154; fan-made) asks: the hero
// Rowan gives a resource to, Lie of the Land's move or stay, Beorning Pony's add or keep and the cards it discarded, and Descendants of Beorn's hero. The sheets are the ones the table draws, read from the
// player-card kit (test/player-cards/motr-kit.ts).
import { describe, expect, it } from "vitest";

import { EFFECTS } from "../../effects/index.ts";
import { legalIntents } from "../../rules/engine/reduce.ts";
import { begin, idsOf, type Run } from "../../../test/harness/scene.ts";
import { attach, destroyed, discarded, play, sendUnledgered } from "../../../test/harness/player-table.ts";
import { BEORN, BEORN2, CARD, CUB, DESCENDANTS, FOE, HAT, HILL, LIE, MARSH, MOUNT, MYSTIC, OSBERA, PONY, RING, ROWAN, SAGE, SCOUT, SIGNPOST, TRINKET, WARRIOR, table, used } from "../../../test/player-cards/motr-kit.ts";

import { sheetFor } from "./sheets.ts";

type Tab = ReturnType<typeof table>;
const sheetOf = (run: Run, tab: Tab) => {
  const names = { card: (id: string) => tab.ctx.cards.get(run.state.cards[id]?.code ?? "")?.name ?? id, line: () => null };
  return sheetFor(run.state, tab.ctx, legalIntents(run.state, tab.ctx), names as never);
};
const labelsOf = (run: Run, tab: Tab) => {
  const sheet = sheetOf(run, tab);
  return sheet?.kind === "pick" ? sheet.options.map((option) => option.label) : [];
};

describe("Rowan (305144:A:2, A:3)", () => {
  it("asks which hero gets the resource", () => {
    const tab = table(EFFECTS, { heroes: [{ code: ROWAN, seat: 0 }, { code: BEORN, seat: 0 }], hand: [{ code: SIGNPOST, seat: 0 }], staging: [HILL] }, 0);
    const run = used(play(begin(tab.state), tab, idsOf(tab, SIGNPOST), idsOf(tab, HILL)), tab, idsOf(tab, ROWAN), "305144:response:1");
    expect(sheetOf(run, tab)).toMatchObject({ kind: "pick", note: expect.stringContaining("Choose a hero to add 1 resource to.") });
  });
});

describe("Lie of the Land (305147:A:2)", () => {
  const scene = () => {
    const tab = table(EFFECTS, { heroes: [{ code: BEORN, seat: 0 }], allies: [{ code: SCOUT, seat: 0 }, { code: LIE, seat: 0 }], staging: [HILL, MARSH] }, 0);
    return attach(tab, [[idsOf(tab, LIE), idsOf(tab, HILL)]]);
  };

  it("words the move and the stay in rows of their own, then asks for the other location", () => {
    const tab = scene();
    const run = used(begin(tab.state), tab, idsOf(tab, LIE), "305147:action:1");
    expect(labelsOf(run, tab)).toEqual(["Choose a location, then attach this card to that card", "Do nothing"]);
    const moved = sendUnledgered(run, { type: "Choose", optionId: "move" }, tab.ctx);
    expect(moved.state.cards[idsOf(tab, LIE)]?.host).toBe(idsOf(tab, MARSH));
  });
});

describe("Beorning Pony (305149:A:2)", () => {
  it("asks for the card to add among the five discarded, in a sentence that names the effect", () => {
    const deck = [CARD, TRINKET, MOUNT, SIGNPOST, RING, FOE].map((code) => ({ code, seat: 0 }));
    const tab = table(EFFECTS, { heroes: [{ code: BEORN, seat: 0 }, { code: SAGE, seat: 0 }], hand: [{ code: PONY, seat: 0 }], playerDeck: deck }, 6);
    const entered = used(play(begin(tab.state), tab, idsOf(tab, PONY)), tab, idsOf(tab, PONY), "305149:response:1");
    expect(labelsOf(entered, tab)).toEqual(["Spend 1 Tactics resource: add a discarded card to hand", "Do nothing"]);
    const asked = sendUnledgered(entered, { type: "Choose", optionId: "add" }, tab.ctx);
    expect(sheetOf(asked, tab)).toMatchObject({ kind: "pick", note: expect.stringContaining("Choose a card discarded by this effect to add to your hand.") });
    expect(labelsOf(asked, tab)).toHaveLength(5);
  });
});

describe("Without My Hat (305154:A:2)", () => {
  it("asks for an attachment of the collection, by name, and says what a title from the deck leads to", () => {
    const tab = table(EFFECTS, { heroes: [{ code: BEORN, seat: 0 }], hand: [{ code: HAT, seat: 0 }], playerDeck: [{ code: TRINKET, seat: 0 }] }, 6);
    const run = play(begin(tab.state), tab, idsOf(tab, HAT));
    expect(sheetOf(run, tab)).toMatchObject({ kind: "pick", note: expect.stringContaining("If no copy of it was in your deck during setup, it is added to your hand") });
    const labels = labelsOf(run, tab);
    expect(labels.length).toBeGreaterThan(1);
    expect(labels).toEqual([...labels].sort((left, right) => left.localeCompare(right)));
  });
});

describe("Descendants of Beorn (305151:A:1)", () => {
  it("asks which Beorning hero takes the resources and says how many it gets", () => {
    const tab = table(EFFECTS, { heroes: [{ code: BEORN, seat: 0 }, { code: BEORN2, seat: 0 }, { code: WARRIOR, seat: 0 }], allies: [{ code: CUB, seat: 0 }], hand: [{ code: DESCENDANTS, seat: 0 }] }, 0);
    const run = used(destroyed(tab.state, tab, idsOf(tab, CUB)), tab, idsOf(tab, DESCENDANTS), "305151:response:1");
    expect(sheetOf(run, tab)).toMatchObject({ kind: "pick", note: expect.stringContaining("Choose a Beorning hero to gain 1 resource for each damage on the ally") });
    expect(labelsOf(run, tab)).toHaveLength(2);
  });
});

describe("Osbera (305145:B:1)", () => {
  it("asks which side she starts on when she enters play, in rows of about 50 characters", () => {
    const base = table(EFFECTS, { heroes: [{ code: MYSTIC, seat: 0 }], hand: [{ code: "01054", seat: 0 }], engaged: [{ code: FOE, seat: 0 }] });
    const { tab } = discarded(base, [[OSBERA, 0]]);
    const run = play(begin(tab.state), tab, idsOf(tab, "01054"));
    const sheet = sheetOf(run, tab);
    expect(sheet).toMatchObject({ note: expect.stringContaining("Choose the side Osbera starts on.") });
    const labels = sheet && "options" in sheet ? sheet.options.map((option) => option.label) : [];
    expect(labels).toEqual(["Enter play on side A (Lore): lowers staging Threat", "Enter play on side B (Tactics): no Restricted"]);
    for (const label of labels) expect(label.length).toBeLessThanOrEqual(50);
  });
});
