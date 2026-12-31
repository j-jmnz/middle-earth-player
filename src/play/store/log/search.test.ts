// Rules: rr.search (data/rules/entries.json). A search of a deck resolves with a step of its own (src/rules/families/deck/search.ts), found or not, which
// the last move's line and the Log tell (search-words.ts) and which Undo does not take back. The Eagles Are Coming!
// 02005:A:1 (top 5, any number), Master of the Forge 04134:A:1 (top 5, one card), Dúnedain Message 10056:A:1 (the whole deck),
// Entmoot 143011:A:2 (each Ent card found, then taken or left), King Under the Mountain 132018:A:2 (a look, no search).
import { beforeAll, describe, expect, it } from "vitest";

import { EFFECTS } from "../../../effects/index.ts";
import { logLines, type LogNames } from "./log.ts";
import { momentsOf } from "../outcome.ts";
import { searcherOf } from "./search-words.ts";
import { loadPrinted } from "../../../../test/harness/catalog.ts";
import { answerFirst, choices, fillers, play, playerTableFor, sendUnledgered } from "../../../../test/harness/player-table.ts";
import { begin, idsOf, type Run } from "../../../../test/harness/scene.ts";
import { starterBase } from "../../../../test/scenarios/a-shadow-of-the-past/starter-scene.ts";
import { definePrinted } from "../../../rules/core/printed.ts";
import { showedHidden } from "../../../rules/engine/undo.ts";
import { DONE } from "../../../rules/families/deck/each.ts";

const EAGLES = "02005";
const GUARDIAN = "02004";
const FORGE = "04134";
const MESSAGE = "10056";
const KING = "132018";
const ENTMOOT = "143011";
const HERO = "tac";
const LORE = "lore";
const LEAD = "lead";
const CARD = "card";
const GEAR = "gear";
const ENT = "ent";

let base: Awaited<ReturnType<typeof starterBase>>;
const table = playerTableFor(() => base);

beforeAll(async () => {
  const starter = await starterBase();
  const cards = new Map([...starter.cards, ...(await loadPrinted([EAGLES, GUARDIAN, FORGE, MESSAGE, KING, ENTMOOT]))]);
  for (const [code, sphere] of [[HERO, "tactics"], [LORE, "lore"], [LEAD, "leadership"]] as const) cards.set(code, definePrinted({ code, name: code, type: "hero", sphere, threat: 8, willpower: 1, attack: 1, defense: 1, health: 5, traits: ["Dwarf"] }));
  cards.set(GEAR, definePrinted({ code: GEAR, name: "Gear", type: "attachment", sphere: "neutral", cost: 1 }));
  cards.set(ENT, definePrinted({ code: ENT, name: "Ent", type: "ally", sphere: "leadership", cost: 1, willpower: 1, attack: 1, defense: 1, health: 2, traits: ["Ent"] }));
  base = { ...starter, cards };
});

const searches = (run: Run) => run.steps.flatMap((step) => (step.kind === "search" ? [step] : []));
const deckOf = (codes: readonly string[]) => codes.map((code) => ({ code, seat: 0 }));
type Table = ReturnType<typeof table>;

// The line and the Log entry as a table tells them; `searcher` is the seat an online device plays.
function told(tab: Table, run: Run, searcher?: number): { line: string; log: string } {
  const card = (id: string) => tab.ctx.cards.get(run.state.cards[id]?.code ?? "")?.name ?? "?";
  const names = { card, code: (code: string) => tab.ctx.cards.get(code)?.name ?? code, effectCard: () => null, rule: () => null, line: () => null, ...(searcher != null ? { searcher } : {}) } satisfies LogNames;
  const { lean } = momentsOf(tab.state, run.state, run.steps, { card, ...(searcher != null ? { searcher } : {}) });
  const index = run.steps.findIndex((step) => step.kind === "search");
  return {
    line: [lean?.title, ...(lean?.lines.map((one) => one.text) ?? [])].join(" · "),
    log: logLines(run.steps, names).find((one) => one.key === `${index}`)?.text ?? "",
  };
}

const eagles = (deck: readonly string[], seats: 1 | 2 = 1) => table(EFFECTS, { seats, heroes: [{ code: HERO, seat: 0 }, ...(seats === 2 ? [{ code: LORE, seat: 1 }] : [])], hand: [{ code: EAGLES, seat: 0 }], playerDeck: deckOf(deck) });

describe("The Eagles Are Coming! (02005:A:1)", () => {
  it("with no Eagle in the top 5: asks nothing and says what it saw and that there was no Eagle card", () => {
    const tab = eagles([...fillers(CARD, 5).map((one) => one.code), GUARDIAN]);
    const run = play(begin(tab.state), tab, idsOf(tab, EAGLES));
    expect(run.state.window?.kind).not.toBe("choose");
    const [step] = searches(run);
    expect(step).toMatchObject({ seat: 0, sourceId: idsOf(tab, EAGLES), top: 5, taken: [], matched: false, wanted: { traits: ["Eagle"] } });
    expect(step?.seen).toEqual(tab.state.seats[0]?.deck.slice(0, 5));
    expect(told(tab, run)).toEqual({ line: "Searched the top 5 cards · No Eagle card", log: "Player 1 searches the top 5 cards. Seen: Card, Card, Card, Card and Card. No Eagle card" });
    // It is a search that saw hidden cards: Undo cannot take it back.
    expect(showedHidden(tab.state, run.state, run.steps)).toBe(true);
  });

  it("with an Eagle: the step comes when the choice is made, with the card taken", () => {
    const tab = eagles([GUARDIAN, ...fillers(CARD, 4).map((one) => one.code)]);
    const asked = play(begin(tab.state), tab, idsOf(tab, EAGLES));
    expect(searches(asked)).toEqual([]);
    const run = answerFirst(asked, tab);
    expect(searches(run)).toMatchObject([{ top: 5, taken: [idsOf(tab, GUARDIAN)], matched: true }]);
    expect(told(tab, run).line).toBe("Searched the top 5 cards · Took Winged Guardian");
  });

  it("with an Eagle left: says that no card was taken", () => {
    const tab = eagles([GUARDIAN, ...fillers(CARD, 4).map((one) => one.code)]);
    let run = play(begin(tab.state), tab, idsOf(tab, EAGLES));
    expect(choices(run.state, tab)).toContain(DONE);
    run = sendUnledgered(run, { type: "Choose", optionId: DONE }, tab.ctx);
    expect(told(tab, run).line).toBe("Searched the top 5 cards · No card taken");
  });

  it("tells another online seat and a spectator the result and no card's name", () => {
    const tab = eagles([GUARDIAN, ...fillers(CARD, 4).map((one) => one.code)], 2);
    const run = answerFirst(play(begin(tab.state), tab, idsOf(tab, EAGLES)), tab);
    const open = { line: "Player 1 searched the top 5 cards · Took 1 card", log: "Player 1 searches the top 5 cards. Takes 1 card" };
    expect(told(tab, run, 1)).toEqual(open);
    expect(told(tab, run, searcherOf({ mySeat: 0, spectating: true }))).toEqual(open);
    // The seat that searched, and two players at one device, read the names.
    for (const searcher of [0, searcherOf({ mySeat: null, spectating: false })]) expect(told(tab, run, searcher).log).toContain("Seen: Winged Guardian, Card");
  });
});

describe("other searches", () => {
  it("04134:A:1 Master of the Forge: one search of the top 5, with no attachment there", () => {
    const tab = table(EFFECTS, { heroes: [{ code: LORE, seat: 0 }], allies: [{ code: FORGE, seat: 0 }], playerDeck: deckOf([...fillers(CARD, 5).map((one) => one.code), GEAR]) });
    const run = sendUnledgered(begin(tab.state), { type: "Trigger", cardId: idsOf(tab, FORGE), effectId: "04134:action:1" }, tab.ctx);
    expect(searches(run)).toMatchObject([{ top: 5, taken: [], matched: false }]);
    expect(told(tab, run).line).toBe("Searched the top 5 cards · No attachment card");
  });

  it("10056:A:1 Dúnedain Message: a search of the whole deck tells the result and lists no card of it", () => {
    const tab = table(EFFECTS, { heroes: [{ code: LEAD, seat: 0 }], hand: [{ code: MESSAGE, seat: 0 }], playerDeck: deckOf(fillers(CARD, 3).map((one) => one.code)) });
    const run = play(begin(tab.state), tab, idsOf(tab, MESSAGE));
    const [step] = searches(run);
    expect(step?.top).toBeUndefined();
    expect(told(tab, run)).toEqual({ line: "Searched the deck · No side quest card", log: "Player 1 searches the deck. No side quest card" });
  });

  it("143011:A:2 Entmoot: one search, which tells the cards found before each is taken or left", () => {
    const tab = table(EFFECTS, { heroes: [{ code: LEAD, seat: 0 }, { code: LORE, seat: 0 }, { code: HERO, seat: 0 }], allies: [{ code: ENT, seat: 0 }], hand: [{ code: ENTMOOT, seat: 0 }], playerDeck: deckOf([ENT, ENT, ...fillers(CARD, 4).map((one) => one.code)]) });
    const run = answerFirst(play(begin(tab.state), tab, idsOf(tab, ENTMOOT)), tab);
    expect(searches(run)).toMatchObject([{ top: 5, matched: true, offered: true }]);
    expect(told(tab, run).line).toBe("Searched the top 5 cards · Found Ent and Ent");
  });

  it("132018:A:2 King Under the Mountain looks at the top 2 cards and searches nothing", () => {
    const tab = table(EFFECTS, { heroes: [{ code: LEAD, seat: 0 }], attached: [{ code: KING, host: LEAD }], playerDeck: deckOf(fillers(CARD, 3).map((one) => one.code)) });
    const run = answerFirst(sendUnledgered(begin(tab.state), { type: "Trigger", cardId: idsOf(tab, KING), effectId: "132018:action:1" }, tab.ctx), tab);
    expect(run.state.seats[0]?.hand).toHaveLength(1);
    expect(searches(run)).toEqual([]);
  });
});
