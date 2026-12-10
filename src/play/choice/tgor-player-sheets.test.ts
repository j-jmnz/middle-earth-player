// Rules: rr.the-word-choose, rr.then (data/rules/entries.json). What the tray says when a player card of The Gap of Rohan (303071 to 303083; fan-made) asks: each sentence names what the printed line names (the Bree character Nob
// readies, the Mount or Pony card Bob finds, the Item attachment Half-pint puts on the deck, the hero A Stout Heart's player pays from). The sheets are the ones the table draws, read from the player-card table kit.
import { describe, expect, it } from "vitest";

import { EFFECTS } from "../../effects/index.ts";
import { legalIntents } from "../../rules/engine/reduce.ts";
import { begin, idsOf, type Run } from "../../../test/harness/scene.ts";
import { atDefense, discarded, exhausted, fillers, passAll, play, sendUnledgered } from "../../../test/harness/player-table.ts";
import { BOB, BOOST, BREEHERO, BRUTE, HALFPINT, HOBBIT, ITEM, ITEM2, MOUNT, NOB, PONYALLY, STOUT, WARDEN, paymentsOf, table, used } from "../../../test/player-cards/tgor-kit.ts";

import { sheetFor } from "./sheets.ts";

type Tab = ReturnType<typeof table>;
const sheetOf = (run: Run, tab: Tab) => {
  const names = { card: (id: string) => tab.ctx.cards.get(run.state.cards[id]?.code ?? "")?.name ?? id, line: () => null };
  return sheetFor(run.state, tab.ctx, legalIntents(run.state, tab.ctx), names as never);
};

describe("Nob (303072:A:2)", () => {
  it("asks for the Bree character to ready after an Item attachment is drawn", () => {
    const tab = table(EFFECTS, { heroes: [{ code: NOB, seat: 0 }, { code: BREEHERO, seat: 0 }], playerDeck: [{ code: ITEM, seat: 0 }, ...fillers("card", 2)] });
    const tired = exhausted(tab, idsOf(tab, BREEHERO));
    const asked = used(begin(tired.state), tired, idsOf(tab, NOB), "303072:action:1");
    expect(sheetOf(asked, tab)).toMatchObject({ kind: "pick", note: expect.stringContaining("Choose a Bree character to ready.") });
  });
});

describe("Bob (303074:A:1)", () => {
  it("asks for the Mount or Pony card to add to the hand", () => {
    const tab = table(EFFECTS, { heroes: [{ code: HOBBIT, seat: 0 }], hand: [{ code: BOB, seat: 0 }], playerDeck: [{ code: MOUNT, seat: 0 }, { code: PONYALLY, seat: 0 }, ...fillers("card", 2)] });
    const played = play(begin(tab.state), tab, idsOf(tab, BOB));
    const asked = used(played, tab, idsOf(tab, BOB), "303074:response:1");
    expect(sheetOf(asked, tab)).toMatchObject({ kind: "pick", note: expect.stringContaining("Choose a Mount or Pony card from your deck to add to your hand.") });
  });
});

describe("Half-pint (303076:A:2)", () => {
  it("asks for the Item attachment to put on top of the deck", () => {
    const base = table(EFFECTS, { heroes: [{ code: BREEHERO, seat: 0 }], attached: [{ code: HALFPINT, host: BREEHERO }], playerDeck: fillers("card", 2) });
    const dropped = discarded(base, [[ITEM, 0], [ITEM2, 0]]);
    const tab = { ...dropped.tab, state: { ...dropped.tab.state, phase: "Refresh" as const, boundaryPhase: "Refresh" as const, mode: "refresh" as const, window: { kind: "pass" as const } } };
    const asked = used(begin(tab.state), tab, idsOf(base, HALFPINT), "303076:action:1");
    expect(sheetOf(asked, tab)).toMatchObject({ kind: "pick", note: expect.stringContaining("Choose an Item attachment from your discard pile to put on top of your deck.") });
  });
});

describe("A Stout Heart (303081:A:1)", () => {
  it("names the hero the attack damaged in the answer that pays", () => {
    const tab = table(EFFECTS, { heroes: [{ code: BREEHERO, seat: 0 }, { code: WARDEN, seat: 0 }], hand: [{ code: STOUT, seat: 0 }], engaged: [{ code: BRUTE, seat: 0 }], deck: [BOOST, BOOST], playerDeck: fillers("card", 3) });
    let run = sendUnledgered(atDefense(tab), { type: "Undefended", heroId: idsOf(tab, BREEHERO) }, tab.ctx);
    run = passAll(used(run, tab, idsOf(tab, STOUT), "303081:response:1", paymentsOf(run, tab, idsOf(tab, STOUT))), tab.ctx, { responses: true });
    const asked = sheetOf(run, tab);
    const labels = asked?.kind === "pick" ? asked.options.map((option) => option.label) : [];
    expect(labels).toContain("Pay 1 resource from Bree Hero to lower your threat by 3");
    expect(labels).toContain("Keep the resource");
  });
});
