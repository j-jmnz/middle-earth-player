// Rules: rr.the-word-choose, rr.action, rr.exhausted (data/rules/entries.json). What the tray says when a player card of Blood in the Isen (306182 to 306191; fan-made) asks: the two answers of Elessar and of Gilraen's setup. The sheets are the ones the table draws, read from the player-card table kit.
import { describe, expect, it } from "vitest";

import { EFFECTS } from "../../effects/index.ts";
import { legalIntents } from "../../rules/engine/reduce.ts";
import { idsOf, type Run } from "../../../test/harness/scene.ts";
import { combat, fillers, passAll, sendUnledgered } from "../../../test/harness/player-table.ts";
import { BRUTE, CARD, DUNEDAIN, DUNEDAIN2, ELESSAR, GALLY, GILRAEN, NOBLE, SHADE, started, table, used } from "../../../test/player-cards/biti-kit.ts";

import { sheetFor } from "./sheets.ts";

type Tab = ReturnType<typeof table>;
const sheetOf = (run: Run, tab: { ctx: Tab["ctx"] }) => {
  const names = { card: (id: string) => tab.ctx.cards.get(run.state.cards[id]?.code ?? "")?.name ?? id, line: () => null };
  return sheetFor(run.state, tab.ctx, legalIntents(run.state, tab.ctx), names as never);
};
const labelsOf = (run: Run, tab: { ctx: Tab["ctx"] }) => {
  const sheet = sheetOf(run, tab);
  return sheet?.kind === "pick" ? sheet.options.map((option) => option.label) : [];
};

describe("Elessar (306185:A:2)", () => {
  it("words the ready and the Defense answers for the defending ally", () => {
    const tab = table(EFFECTS, { heroes: [{ code: NOBLE, seat: 0 }], allies: [{ code: GALLY, seat: 0 }], attached: [{ code: ELESSAR, host: NOBLE }], engaged: [{ code: BRUTE, seat: 0 }], deck: [SHADE, SHADE], playerDeck: fillers(CARD, 3) });
    const defended = sendUnledgered(passAll(combat(tab.state, tab), tab.ctx), { type: "DeclareDefender", defenderId: idsOf(tab, GALLY) }, tab.ctx);
    const run = used(defended, tab, idsOf(tab, ELESSAR), "306185:action:1");
    expect(labelsOf(run, tab)).toEqual(["Ready it", "It gets +1 Defense"]);
  });
});

describe("Gilraen Setup (306182:A:1)", () => {
  it("words the gift of Willpower and the keep", () => {
    const state = started(EFFECTS, [GILRAEN, DUNEDAIN, DUNEDAIN2], Array.from({ length: 12 }, () => CARD));
    const run: Run = { state: state.state, ledger: [] } as unknown as Run;
    expect(labelsOf(run, state)).toEqual(["Lose 2 Willpower; up to 2 other Dúnedain heroes gain 2", "Do nothing"]);
  });
});
