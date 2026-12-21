// Rules: alep.the-hobbit-boons-area, alep.the-hobbit-letter-b, alep.the-hobbit-stages, alep.faq-the-hobbit-riddles-examples (data/rules/entries.json); ledger lines 503001:A:1, 503003:A:1, 503004:A:1, 503005:A:1, 503006:B:3, 503024:A:1 (docs/scenarios/alep-standalone-scenarios/alep-the-hobbit.md, Table). The table of The Hobbit: the boons area at the staging row's end, the Boons, Piles and Riddles dials, the Riddle deck pile and the poison and barrel pill.
import { beforeAll, describe, expect, it } from "vitest";

import { hobbitStart, hobbitWorld } from "../../../test/scenarios/alep-the-hobbit/game.ts";
import { fight, send, start, tableFromLayout } from "../../../test/harness/scene-kit.ts";
import { startScenario } from "../../rules/engine/reduce.ts";
import type { ScenarioState } from "../../rules/core/state.ts";
import type { ReduceContext } from "../../rules/interpret/interpret.ts";
import { stageNumber } from "../../rules/families/alep-standalone/hobbit/piles.ts";
import { setPoison } from "../../rules/families/alep-standalone/hobbit/poison.ts";
import { updateCard } from "../../rules/core/state.ts";
import { EFFECTS } from "../../effects/index.ts";
import { asksPick } from "../words/asks.ts";
import { hobbitMark } from "../cards/alep/hobbit-mark.ts";
import { hobbitDials } from "../readouts/standalone-scenarios/hobbit.ts";
import { pileIds, secondPilesOf } from "../store/pile-ids.ts";
import { zoneIds } from "../store/selectors.ts";

let ctx: ReduceContext;
let planned: ScenarioState;
const nameOf = (code: string): string => ctx.cards.get(code)?.name ?? code;

beforeAll(async () => {
  const world = await hobbitWorld("strong");
  ctx = world.ctx;
  const kept = send(start(startScenario(hobbitStart(1, 1, "Normal"), ctx)), { type: "Keep" }, ctx).state;
  planned = fight({ ctx }, { state: kept, steps: [] }, (state) => stageNumber(state) >= 2).state;
});

describe("The Hobbit's boons area (503001:A:1, 503001:B:1)", () => {
  it("draws the boons at the staging row's end and reads B on the Boons dial against the 10 that unlock Master Burglar", () => {
    const lucky = Object.values(planned.cards).find((card) => card.code === "503008")!;
    expect(lucky.zone).toBe("boonsArea");
    const staging = zoneIds(planned, "staging", 0);
    expect(staging.at(-1)).toBe(lucky.id);
    const dial = hobbitDials(planned, ctx, nameOf).find((one) => one.id === "hobbit-boons")!;
    expect(dial).toMatchObject({ value: 1, limit: 10, goal: true, label: "Boons" });
    expect(dial.lists?.[0]?.lines).toEqual(["Lucky Number"]);
    expect(dial.note).toContain("B is 1");
    expect(dial.note).toContain("Master Burglar");
  });

  it("says a boon is exhausted in its list", () => {
    const lucky = Object.values(planned.cards).find((card) => card.code === "503008")!;
    const spent = { ...planned, cards: { ...planned.cards, [lucky.id]: { ...lucky, exhausted: true } } };
    expect(hobbitDials(spent, ctx, nameOf).find((one) => one.id === "hobbit-boons")?.lists?.[0]?.lines).toEqual(["Lucky Number (exhausted)"]);
  });
});

describe("The Hobbit's stage piles (503001:A:1, 503024:A:1)", () => {
  it("counts the cards left in each pile on the Piles dial and says which pile the players take next", () => {
    const dial = hobbitDials(planned, ctx, nameOf).find((one) => one.id === "hobbit-piles")!;
    const total = ["stage3Pile", "stage4Pile", "stage5Pile", "stage6Pile"].reduce((sum, zone) => sum + (planned.piles?.[zone as "stage3Pile"]?.length ?? 0), 0);
    expect(dial.value).toBe(total);
    expect(dial.lists?.[0]?.lines).toContain("Stage 5: 1 card");
    expect(dial.note).toContain("Stage 3 pile");
    expect(dial.said).toContain("Stage 5: 1 card");
  });
});

describe("The Hobbit's Riddle deck and its dial (503003:A:1, 503003:A:2, 503041:A:1)", () => {
  const withDeck = (): ScenarioState => {
    const id = Object.values(planned.cards).find((card) => card.code === "503028")!.id;
    return { ...planned, piles: { ...planned.piles, riddleDeck: [id] } };
  };

  it("draws the Riddle deck as the second slot's pile while the Riddle Deck exists and not otherwise", () => {
    expect(secondPilesOf(planned)).toEqual([]);
    const deck = withDeck();
    expect(secondPilesOf(deck)).toEqual(["riddleDeck"]);
    expect(pileIds(deck, "riddleDeck", 0)).toHaveLength(1);
    expect(hobbitDials(planned, ctx, nameOf).some((one) => one.id === "hobbit-riddles")).toBe(false);
  });

  it("reads the Riddle cards won against the 5 that earn He that Walks Unseen, and says the letters a riddle still lacks", () => {
    const deck = { ...withDeck(), hobbit: { ...planned.hobbit!, riddle: { title: "Mountain", letters: "mount" } } };
    const dial = hobbitDials(deck, ctx, nameOf).find((one) => one.id === "hobbit-riddles")!;
    expect(dial).toMatchObject({ value: 0, limit: 5 });
    expect(dial.note).toContain("1 left in the Riddle Deck");
    expect(dial.note).toContain('Spelling "Mountain"');
    expect(dial.note).toContain("lack 3 letters");
  });

  const riddles = (state: ScenarioState) => hobbitDials(state, ctx, nameOf).find((one) => one.id === "hobbit-riddles")!;

  it("is warm while the Riddle Deck exists and 2 or fewer Riddle cards are won, before the planning phase", () => {
    const deck = { ...withDeck(), phase: "Quest" as const };
    expect(riddles(deck).warn).toMatchObject({ level: "near" });
    expect(riddles(deck).goal).toBeUndefined();
    expect(riddles(deck).warn?.words).toContain("Win 3 more Riddle cards");
  });

  it("is critical in the planning phase, with words that say ending planning loses the game", () => {
    const deck = { ...withDeck(), phase: "Planning" as const };
    expect(riddles(deck).warn).toMatchObject({ level: "critical", words: "Ending planning now loses the game: 2 or fewer Riddle cards are won." });
    expect(riddles(deck).goal).toBeUndefined();
    expect(riddles(deck).foot).toContain("Ending planning now loses the game");
  });

  it("warns critically when the deck is empty with 2 or fewer Riddle cards won, and not at all with 3 won", () => {
    const empty = { ...planned, piles: { ...planned.piles, riddleDeck: [] } };
    expect(riddles(empty).warn).toMatchObject({ level: "critical" });
    const wonThree = Object.values(planned.cards).filter((card) => card.code === "503035" || card.code === "503036" || card.code === "503037").map((card) => card.id);
    const safe = { ...withDeck(), phase: "Planning" as const, victory: wonThree };
    expect(riddles(safe).value).toBe(3);
    expect(riddles(safe).warn).toBeUndefined();
    expect(riddles(safe).goal).toBe(true);
  });

  it("leads the dials, then the boons and the piles, and every panel shows its note at its foot", () => {
    const dials = hobbitDials(withDeck(), ctx, nameOf);
    expect(dials.map((one) => one.id)).toEqual(["hobbit-riddles", "hobbit-boons", "hobbit-piles"]);
    for (const dial of dials) expect(dial.foot, dial.id).toContain(dial.note ?? "");
    expect(riddles(withDeck()).lists?.[0]?.lines).toEqual(["In the victory display: 0 of 5", "Left in the Riddle Deck: 1"]);
  });
});

describe("The Hobbit's riddle pick (503041:A:1)", () => {
  it("names the riddle and the letters the exhausted cards still lack", () => {
    const record = EFFECTS.find((effect) => effect.id === "503041:action:1")!;
    const each = (record.instructions[1] as { instructions?: unknown[] } | undefined)?.instructions?.[0] ?? record.instructions[1]!;
    const game = { ...planned, hobbit: { ...planned.hobbit!, riddle: { title: "Mountain", letters: "mount" } } };
    const names = { card: (id: string) => ctx.cards.get(game.cards[id]?.code ?? id)?.name ?? id, code: nameOf };
    const asked = asksPick({ game, ctx, names, instruction: each as never, source: Object.values(game.cards).find((card) => card.code === "503041")?.id ?? "503041" });
    expect(asked?.prompt).toContain('spell "Mountain"');
    expect(asked?.prompt).toContain("Letters still missing: 3.");
  });
});

describe("The Hobbit's poison and barrel tokens (503004:A:1, 503005:A:1)", () => {
  it("shows the tokens on a card as a pill, threat red when one more poison takes the last hit point", () => {
    const hero = Object.values(planned.cards).find((card) => card.zone === "heroes" && card.code !== "503007")!;
    const health = ctx.cards.get(hero.code)?.health ?? 0;
    const withBarrels = (state: typeof planned) => ({ ...state, hobbit: { ...state.hobbit!, barrels: { [hero.id]: 2 } } });
    const poisoned = withBarrels(setPoison(planned, hero.id, 1));
    expect(hobbitMark(poisoned, ctx, hero.id)).toMatchObject({ text: "1 poison · 2 barrels", loses: health > 0 && 2 >= health });
    const deadly = setPoison(planned, hero.id, Math.max(1, health - 1));
    expect(hobbitMark(deadly, ctx, hero.id)?.loses).toBe(true);
    // The damage counts: 1 poison on a hero with 2 hit points left leaves 1, so one more poison takes the last (needs a hero with more than 2 printed hit points).
    expect(health).toBeGreaterThan(2);
    const hurt = updateCard(setPoison(planned, hero.id, 1), hero.id, { damage: Math.max(0, health - 2) });
    expect(hobbitMark(hurt, ctx, hero.id)?.loses).toBe(true);
    expect(hobbitMark(planned, ctx, hero.id)).toBeNull();
  });

  it("shows a card below its need in threat red while the handout of Barrels out of Bond is open (503005:A:1)", () => {
    const hero = Object.values(planned.cards).find((card) => card.zone === "heroes" && card.code !== "503007")!;
    const stage = Object.values(planned.cards).find((card) => card.code === "503005")!;
    const open = { ...planned, questStage: stage.id, cards: { ...planned.cards, [stage.id]: { ...stage, face: "A" as const } } };
    const handed = (state: ScenarioState, held: number) => ({ ...state, hobbit: { ...state.hobbit!, barrels: { [hero.id]: held } } });
    expect(hobbitMark(handed(open, 0), ctx, hero.id)).toMatchObject({ text: "0 barrels", loses: true });
    expect(hobbitMark(handed(open, 1), ctx, hero.id)).toMatchObject({ text: "1 barrel", loses: true });
    expect(hobbitMark(handed(open, 2), ctx, hero.id)).toMatchObject({ text: "2 barrels", loses: false });
    // The handout is over once the stage shows side B: no pill on a card with none, and nothing red.
    const over = { ...open, cards: { ...open.cards, [stage.id]: { ...stage, face: "B" as const } } };
    expect(hobbitMark(handed(over, 0), ctx, hero.id)).toBeNull();
    expect(hobbitMark(handed(over, 1), ctx, hero.id)?.loses).toBe(false);
  });

  it("puts the need in the handout sentence", () => {
    const record = EFFECTS.find((effect) => effect.id === "503005:whenRevealed:1")!;
    const give = (record.instructions[0] as { instructions?: unknown[] }).instructions![0];
    const names = { card: (id: string) => ctx.cards.get(planned.cards[id]?.code ?? id)?.name ?? id, code: nameOf };
    const asked = asksPick({ game: planned, ctx, names, instruction: { ...(give as object), left: 4 } as never, source: Object.values(planned.cards).find((card) => card.code === "503005")?.id ?? "503005" });
    expect(asked?.prompt).toContain("4 left to place");
    expect(asked?.prompt).toContain("A hero needs 2 tokens to stay");
  });
});

describe("The Hobbit's table in any other scenario", () => {
  it("has no dial, no boon and no pill", () => {
    const other = tableFromLayout("the-old-forest", { staging: ["f0"] });
    expect(hobbitDials(other.state, other.ctx, (code) => code)).toEqual([]);
    expect(zoneIds(other.state, "staging", 0)).toHaveLength(1);
  });
});
