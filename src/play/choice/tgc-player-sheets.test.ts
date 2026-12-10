// Rules: rr.the-word-choose, rr.then, rr.discard-pile-and-victory-display (data/rules/entries.json). What the tray says when a player card of The Glittering Caves (304101 to 304110; fan-made) asks: the exhausted character Harlond
// Lookout readies, the allies Lay of the Nauglamír puts into play, the moves of Wandering Spirit and the pay to put the ally beside it into play, the draw or the discard of Legacy of Gondolin. The sheets are the ones the table draws, read from the player-card table kit.
import { describe, expect, it } from "vitest";

import { EFFECTS } from "../../effects/index.ts";
import { legalIntents } from "../../rules/engine/reduce.ts";
import { begin, idsOf, type Run } from "../../../test/harness/scene.ts";
import { destroyed, discarded, exhausted, play, sendUnledgered } from "../../../test/harness/player-table.ts";
import { DELVER, DWARF, ELDER, ELFLING, HOBBIT, LAY, LEGACY, LOOKOUT, LORD, NOLDOR, PLAIN, SPIRIT, table, used } from "../../../test/player-cards/tgc-kit.ts";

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

describe("Harlond Lookout (304103:A:2)", () => {
  it("asks for the exhausted character the player controls to ready", () => {
    const base = table(EFFECTS, { heroes: [{ code: NOLDOR, seat: 0 }, { code: DWARF, seat: 0 }], allies: [{ code: LOOKOUT, seat: 0 }] });
    const tab = exhausted(base, idsOf(base, NOLDOR), idsOf(base, DWARF));
    const run = used(destroyed(tab.state, tab, idsOf(tab, LOOKOUT)), tab, idsOf(tab, LOOKOUT), "304103:response:1");
    expect(sheetOf(run, tab)).toMatchObject({ kind: "pick", note: expect.stringContaining("Choose an exhausted character you control to ready.") });
  });
});

describe("Lay of the Nauglamír (304106:A:2)", () => {
  it("names the kind, the traits and the cost of the allies it puts into play, then the shuffle back", () => {
    const deck = [ELFLING, ELDER, LORD, DELVER, HOBBIT].map((code) => ({ code, seat: 0 }));
    const tab = table(EFFECTS, { heroes: [{ code: NOLDOR, seat: 0 }, { code: PLAIN, seat: 0 }], hand: [{ code: LAY, seat: 0 }], playerDeck: [...deck, ...deck.slice(0, 1)] });
    const asked = play(begin(tab.state), tab, idsOf(tab, LAY));
    expect(sheetOf(asked, tab)).toMatchObject({ kind: "pick", note: expect.stringContaining("Choose up to 2 Noldor or Dwarf allies of cost 2 or less discarded by this effect to put into play") });
    const labels = labelsOf(asked, tab);
    expect(labels.some((label) => label.includes("Elder"))).toBe(true);
    expect(labels.some((label) => label.includes("Lord"))).toBe(false);
    const later = sendUnledgered(asked, { type: "Choose", optionId: "done" }, tab.ctx);
    expect(sheetOf(later, tab)).toMatchObject({ kind: "pick", note: expect.stringContaining("shuffle back into your deck") });
  });
});

describe("Wandering Spirit (304107:A:2)", () => {
  const spirit = () => {
    const base = discarded(table(EFFECTS, { heroes: [{ code: NOLDOR, seat: 0 }] }), [[ELFLING, 0], [SPIRIT, 0], [LORD, 0]]);
    return { tab: base.tab, run: used(begin(base.tab.state), base.tab, base.ids[1] ?? "", "304107:action:1") };
  };

  it("words each move and says how far it goes", () => {
    const { tab, run } = spirit();
    expect(labelsOf(run, tab)).toEqual(["Move it up 1 card in your discard pile", "Move it down 1 card in your discard pile"]);
  });

  it("words the pay and the keep in the second question, the cost in the row", () => {
    const { tab, run } = spirit();
    const asked = sendUnledgered(run, { type: "Choose", optionId: "down1" }, tab.ctx);
    expect(labelsOf(asked, tab)).toEqual(["Spend 1 Spirit resource and remove this card from the game to put the ally beside it into play", "Keep it in your discard pile"]);
  });
});

describe("Legacy of Gondolin (304110:A:3)", () => {
  it("words the draw and the discard", () => {
    const tab = table(EFFECTS, { heroes: [{ code: NOLDOR, seat: 0 }], attached: [{ code: LEGACY, host: NOLDOR }], playerDeck: [{ code: LORD, seat: 0 }, { code: LORD, seat: 0 }] });
    const run = used(begin(tab.state), tab, idsOf(tab, LEGACY), "304110:action:1");
    expect(labelsOf(run, tab)).toEqual(["Draw 1 card", "Discard Legacy of Gondolin"]);
  });
});
