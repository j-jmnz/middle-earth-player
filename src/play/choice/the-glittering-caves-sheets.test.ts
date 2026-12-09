// Rules: alep.caves-movement, alep.search-this-cave, alep.caves-map-setup, rr.cost (data/rules/entries.json); ledger lines 304142:B:2, 304138:A:2, 304135:A:1, 304135:A:2 (docs/scenarios/oaths-of-the-rohirrim/the-glittering-caves.md, Table; docs/design-system-table.md, The Glittering Caves' table pieces).
// What the sheets of The Glittering Caves say as the table opens them: the Actions window's line, the rows of the Actions list, the sentence over the rows of a cave question, the button of the Setup swap's Pass and the caution of a move or a search that takes a player to 50 threat.
import { describe, expect, it } from "vitest";

import { idOf, legalIntents, send } from "../../../test/harness/scene-kit.ts";
import { atTravel, triggersOf, type CavesRun } from "../../../test/harness/caves/travel-kit.ts";
import { cavesLead } from "../words/scenarios/glittering-caves/lead.ts";
import { dockFor } from "./table-choice.ts";
import { guideLine } from "../phases/reference.ts";
import { windowSheet } from "./bar-sheets.ts";
import { sheetFor } from "./sheets.ts";
import type { Sheet } from "./sheet-types.ts";

const FORK = "304130";
const CROSSROADS = "304135";
const VAST = "304134";
const SECRET = "304138";
const STAGE = "304142";

const namesOf = (at: CavesRun, state = at.run.state) => ({ card: (id: string) => at.made.cards.get(state.cards[id]?.code ?? "")?.name ?? id, line: () => null });
const windowOf = (at: CavesRun) => windowSheet(at.run.state, at.made.ctx, legalIntents(at.run.state, at.made.ctx), namesOf(at) as never);
const sheetNow = (at: CavesRun, state = at.run.state): Sheet | null => sheetFor(state, at.made.ctx, legalIntents(state, at.made.ctx), namesOf(at, state) as never);
// The player takes the card's Travel Action and the question it opens stands, not answered.
const asked = (at: CavesRun, code: string): { at: CavesRun; sheet: Sheet | null } => {
  const [intent] = triggersOf(at, code);
  if (!intent) throw new Error(`no Travel Action of ${code}`);
  const run = send(at.run, intent, at.made.ctx);
  return { at: { ...at, run }, sheet: sheetNow(at, run.state) };
};

describe("the Travel phase's Actions (304142:B:2, 304138:A:2)", () => {
  const start = () => atTravel({ caves: { at: [SECRET], helm: "304141", progress: { [SECRET]: 6 } } } as never);

  it("names what the Actions button holds in the window's line", () => {
    const sheet = windowOf(start());
    expect(sheet.note).toMatch(/^Move or search a cave: Actions \(\d+\)\./);
    expect(sheet.triggers.length).toBeGreaterThan(0);
  });

  it("says the count in the first-game hint of the window, in place of the general line", () => {
    const at = start();
    const count = windowOf(at).triggers.length;
    expect(guideLine(at.run.state, true, undefined, count)?.text).toBe(`An action window: move or search a cave from Actions (${count}), or pass and the game moves on.`);
    expect(guideLine(at.run.state, true)?.text).toContain("play an event or use an Action now");
  });

  it("names each Action for what it does and what it costs", () => {
    const sheet = windowOf(start());
    const labels = sheet.triggers.map((row) => row.label);
    expect(labels).toContain("Move to a connected cave (remove 4 of 6 progress)");
    expect(labels).toContain("Secret Passage: search or move (remove 6 progress)");
    expect(labels.every((label) => label.length <= 52)).toBe(true);
  });

  it("warns on the search that raises the threat to 50, and on none that does not", () => {
    const at = atTravel({ threat: [48], caves: { at: [CROSSROADS], clues: { [CROSSROADS]: "304119" } } } as never);
    const row = windowOf(at).triggers.find((item) => item.label.startsWith("Search Crossroads"));
    expect(row?.label).toBe("Search Crossroads (raise your threat by 3)");
    expect(row?.caution).toBe("Tap again: this takes your threat to 50 and eliminates you. If you are the last player, the game is lost");
    const calm = windowOf(atTravel({ threat: [30], caves: { at: [CROSSROADS], clues: { [CROSSROADS]: "304119" } } } as never));
    expect(calm.triggers.find((item) => item.label.startsWith("Search Crossroads"))?.label).toBeDefined();
    expect(calm.triggers.find((item) => item.label.startsWith("Search Crossroads"))?.caution).toBeUndefined();
  });
});

describe("a cave question's sheet (finding 8)", () => {
  it("carries its sentence over the rows: the move's destination, the title says the move", () => {
    const { sheet, at } = asked(atTravel({ caves: { at: [VAST], progress: { [VAST]: 4 } } } as never), STAGE);
    expect(sheet).toMatchObject({ kind: "pick", title: "Move your token", verb: "Move" });
    expect(sheet ? cavesLead(at.run.state, sheet) : null).toBe("Choose a cave connected to Vast Cave to move your token to.");
  });

  it("carries Secret Passage's sentence for the search or the move, without the card's printed line", () => {
    const { sheet, at } = asked(atTravel({ caves: { at: [SECRET], helm: "304141", progress: { [SECRET]: 6 }, clues: { [SECRET]: "304119" } } } as never), SECRET);
    const lead = sheet ? cavesLead(at.run.state, sheet) : null;
    expect(lead).toContain("Either search this cave, or move your token to a cave up to 2 caves away.");
    expect(lead).not.toContain("Travel Action: Remove 6 progress");
  });

  it("is none for a question that is not about caves, and none in another scenario", () => {
    const { at } = asked(atTravel({ caves: { at: [VAST], progress: { [VAST]: 4 } } } as never), STAGE);
    const sheet = sheetNow(at);
    expect(sheet?.kind).toBe("pick");
    const plain: Sheet = { kind: "pick", key: "k", step: "Travel", title: "Choose", note: "Choose a hero.", verb: "Choose", options: [{ id: "x", label: "Hero", code: null, intent: { type: "Pass" } }], primary: null, alternative: null };
    expect(cavesLead(at.run.state, plain)).toBeNull();
    expect(cavesLead({ ...at.run.state, scenarioId: "the-aldburg-plot" }, sheet as Sheet)).toBeNull();
    // Wonders of Aglarond's choice between Helm's move and 2 threat has two short rows and no sentence over them.
    const wonders: Sheet = { ...plain, options: [{ id: "helm", label: "Move Helm 1 cave", code: null, intent: { type: "Choose", optionId: "helm" } }, { id: "threat", label: "Raise your threat by 2", code: null, intent: { type: "Choose", optionId: "threat" } }] };
    expect(cavesLead(at.run.state, wonders)).toBeNull();
  });
});

describe("the move at 48 threat (304135:A:1)", () => {
  it("arms the confirm on Crossroads alone and says what each cave brings", () => {
    const { sheet } = asked(atTravel({ threat: [48], caves: { at: [VAST], progress: { [VAST]: 4 } } } as never), STAGE);
    const rows = sheet?.kind === "pick" ? sheet.options : [];
    const cross = rows.find((row) => row.label.startsWith("Crossroads"));
    expect(cross?.detail).toContain("Arrive: raise your threat by 3.");
    expect(cross?.caution).toBe("Tap again: this takes your threat to 50 and eliminates you. If you are the last player, the game is lost");
    expect(rows.filter((row) => row.caution != null)).toHaveLength(1);
    expect(rows.some((row) => /Connected to/.test(row.detail ?? ""))).toBe(false);
  });
});

describe("the Setup swap's Pass", () => {
  it("heads the list of rows and its button says Pass", () => {
    const at = atTravel({ caves: { at: [FORK] } } as never);
    const swap = idOf(at.run.state, FORK);
    const sheet: Sheet = {
      kind: "pick", key: "swap", step: "Setup", title: "Search the Caves", note: "x", verb: "Swap",
      options: [
        { id: `swap:${swap}:x`, label: "Swap Fork and Dead End", code: null, intent: { type: "Choose", optionId: `swap:${swap}:x` } },
        { id: "pass", label: "Pass: keep the caves as they are", code: null, confirm: "Pass", intent: { type: "Choose", optionId: "pass" } },
      ],
      primary: null, alternative: null,
    };
    const table = { game: at.run.state, ctx: at.made.ctx, legal: [], names: namesOf(at) } as never;
    const label = (id: string) => dockFor(sheet, { key: "swap", ids: [id], shares: [] }, table, { overlay: false, passLegal: false, surface: "panel" }).primary?.label;
    expect(label("pass")).toBe("Pass");
    expect(label(`swap:${swap}:x`)).toBe("Swap");
  });
});
