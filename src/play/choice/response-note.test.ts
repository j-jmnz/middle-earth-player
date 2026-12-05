// Rules: rr.triggering-condition (data/rules/entries.json). The response window of one commit names the Responses that wait
// for a cost another Response may pay (Aragorn's ready waits for Théodred's resource).
import { beforeAll, describe, expect, it } from "vitest";

import { legalIntents } from "../../rules/engine/reduce.ts";
import { starterBase } from "../../../test/scenarios/a-shadow-of-the-past/starter-scene.ts";
import { begin, buildTable, idsOf, send } from "../../../test/harness/scene.ts";
import { loadPrinted } from "../../../test/harness/catalog.ts";
import { play, playerTableFor, sendUnledgered } from "../../../test/harness/player-table.ts";
import { definePrinted } from "../../rules/core/printed.ts";
import { EFFECTS } from "../../effects/index.ts";

import type { SheetNames } from "./sheet-types.ts";
import { sheetFor } from "./sheets.ts";
import { dockFor, startChoice } from "./table-choice.ts";

const names: SheetNames = { card: (id) => id, line: () => null };
let base: Awaited<ReturnType<typeof starterBase>>;

beforeAll(async () => {
  base = await starterBase();
});

describe("the response window of one commit", () => {
  it("names the Response that waits for its cost", () => {
    const tab = buildTable(base, { ring: "none", start: "quest", heroes: [{ code: "01001", seat: 0 }, { code: "01002", seat: 0 }] });
    const aragorn = idsOf(tab, "01001");
    const run = send(begin(tab.state), { type: "Commit", cardIds: [aragorn, idsOf(tab, "01002")] }, tab.ctx);
    const sheet = sheetFor(run.state, tab.ctx, legalIntents(run.state, tab.ctx), names);
    expect(sheet?.kind === "trigger" ? sheet.note : "").toBe(`A Response may be used now, or passed. Waiting for its cost, and offered once it can be paid: ${aragorn}. Passing gives it up too.`);
    // Aragorn was committed first, but only Théodred's Response is listed: the window is named after Théodred.
    expect(sheet?.kind === "trigger" ? [sheet.title, sheet.sourceId] : []).toEqual([idsOf(tab, "01002"), idsOf(tab, "01002")]);
  });
});

describe("the lone Response of a window", () => {
  const sheetAfterCommit = (heroes: string[]) => {
    const tab = buildTable(base, { ring: "none", start: "quest", heroes: heroes.map((code) => ({ code, seat: 0 })) });
    const run = send(begin(tab.state), { type: "Commit", cardIds: heroes.map((code) => idsOf(tab, code)) }, tab.ctx);
    return { tab, sheet: sheetFor(run.state, tab.ctx, legalIntents(run.state, tab.ctx), names), game: run.state };
  };

  it("starts picked when it is the only one and costs nothing", () => {
    const { tab, sheet, game } = sheetAfterCommit(["01002"]);
    if (sheet?.kind !== "trigger") throw new Error("expected a trigger sheet");
    expect(sheet.options.map((item) => item.pay)).toEqual([null]);
    expect(sheet.preselect).toBe(sheet.options[0]?.id);
    const dock = dockFor(sheet, startChoice(sheet), { game, ctx: tab.ctx, legal: legalIntents(game, tab.ctx), names }, { overlay: false, passLegal: false, surface: "table" });
    // One press uses it; Pass is the quiet answer under it and still arms.
    expect([dock.primary?.label, dock.primary?.arm, dock.secondary.map((b) => [b.label, b.arm])]).toEqual(["Use", false, [["Pass", true]]]);
  });

  it("is not picked while another Response waits for its cost", () => {
    const { sheet } = sheetAfterCommit(["01001", "01002"]);
    if (sheet?.kind !== "trigger") throw new Error("expected a trigger sheet");
    expect(sheet.preselect).toBeUndefined();
  });
});

// Dwarf Pipe (17007:A:2) is offered right after each card one effect discards from the deck, before the next card is discarded
// (ALeP 3.296; docs/scenarios/haradrim/the-mumakil.md, Readings): the window is named after its card and says how many cards
// follow, without their names.
describe("the response window of one card discarded among several", () => {
  it("says how many cards are still to be discarded", async () => {
    const cards = new Map([...base.cards, ...(await loadPrinted(["17007", "06116"]))]);
    cards.set("dwarf-hero", definePrinted({ code: "dwarf-hero", name: "Dwarf Hero", type: "hero", sphere: "spirit", threat: 9, willpower: 1, attack: 1, defense: 1, health: 4, traits: ["Dwarf"], isUnique: true }));
    const tab = playerTableFor(() => ({ ...base, cards }))(EFFECTS, { heroes: [{ code: "dwarf-hero", seat: 0 }], attached: [{ code: "17007", host: "dwarf-hero" }], hand: [{ code: "06116", seat: 0 }], playerDeck: [{ code: "card", seat: 0 }, { code: "ally", seat: 0 }, { code: "ally", seat: 0 }] });
    const [first, second] = tab.state.seats[0]?.deck ?? [];
    let run = play(begin(tab.state), tab, idsOf(tab, "06116"));
    const note = (state: typeof run.state) => {
      const sheet = sheetFor(state, tab.ctx, legalIntents(state, tab.ctx), names);
      return sheet?.kind === "trigger" ? [sheet.title, sheet.note] : [];
    };
    expect(note(run.state)).toEqual([first, "A Response may be used now, or passed. 1 more card will be discarded from this deck after it."]);
    expect(note(run.state).join(" ")).not.toContain(second);
    run = sendUnledgered(run, { type: "Pass" }, tab.ctx);
    expect(note(run.state)).toEqual([second, "A Response may be used now, or passed."]);
  });
});
