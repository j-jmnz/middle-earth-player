// Rules: alep.loot-piles, alep.errata.lootpiles, rr.quest-advancement (data/rules/entries.json); ledger lines 300086:A:1, 300086:B:2, 300086:B:3, 300048:A:1, 300048:A:2, 300087:B:2 (docs/scenarios/oaths-of-the-rohirrim/ambush-at-erelas.md, Table).
// What the table says for Ambush at Erelas: the loot pile of an enemy or objective as a pill and as cards under its host in the staging area and engaged (a long press lists them with their owners), the owner on each row of a pick that spans seats, and
// stage 1B's resource tokens against 1 + 2 for each player as a goal dial. Each moment is built with the scene kit's layout; the engine decided every number.
import { describe, expect, it } from "vitest";

import { EFFECTS } from "../../effects/index.ts";
import { updateCard, type ScenarioState } from "../../rules/core/state.ts";
import { finish, idOf, legalIntents, send, start, tableFromLayout, type Layout } from "../../../test/harness/scene-kit.ts";

import { slotNumbers } from "../cards/card-effects.ts";
import { ledgerLine } from "../cards/ledger.ts";
import { previewCards } from "../cards/table-preview.ts";
import { sheetFor } from "../choice/sheets.ts";
import type { PickSheet, SheetNames } from "../choice/sheet-types.ts";
import { scenarioDials } from "../readouts/scenario-dials.ts";
import { zoneSelector, inspectTargets } from "../store/selectors.ts";
import { possessive } from "../words/owner.ts";
import { underLifted } from "../canvas/table-piece.ts";

const ID = "ambush-at-erelas";
const STAGE_1 = "300086";
const GOODS = "300048";
const pile = (to: string, owner: number, ...codes: string[]) => codes.map((code) => ({ code, to, owner, loot: true as const }));
const table = (layout: Layout) => tableFromLayout(ID, layout, { effects: EFFECTS });
type Made = ReturnType<typeof table>;
const nameOf = (made: Made) => (code: string) => made.cards.get(code)?.name ?? code;
const idName = (made: Made, state: ScenarioState) => (id: string) => made.cards.get(state.cards[id]?.code ?? "")?.name ?? id;
const namesOf = (made: Made, state: ScenarioState): SheetNames => ({ card: idName(made, state), line: () => null });
const describe_ = (made: Made) => (code: string) => ({ name: nameOf(made)(code), text: "", source: null }) as never;

describe("the loot pile under its host (alep.loot-piles, 300048:A:1)", () => {
  const staged = table({ staging: [GOODS], under: pile(GOODS, 0, "c1", "c1", "c2") });
  const engaged = table({ staging: [GOODS], engaged: ["f3"], under: pile("f3", 0, "c1") });

  it("an enemy or objective with a pile wears the count as a pill, in the staging area and engaged", () => {
    const goods = idOf(staged.state, GOODS);
    expect(slotNumbers(staged.state, staged.ctx, goods).under).toMatchObject({ text: "3 loot", speech: "3 cards in its loot pile", loot: true });
    const foe = idOf(engaged.state, "f3");
    expect(slotNumbers(engaged.state, engaged.ctx, foe).under).toMatchObject({ text: "1 loot", speech: "1 card in its loot pile" });
  });

  it("a host with no pile has no pill", () => {
    const empty = table({ staging: [GOODS] });
    expect(slotNumbers(empty.state, empty.ctx, idOf(empty.state, GOODS)).under).toBeNull();
  });

  it("the cards lie faceup under the host in the zone it stands in, the first placed first", () => {
    const stagedEntry = zoneSelector("staging", 0)(staged.state).entries.find((entry) => entry.card.code === GOODS);
    expect(stagedEntry?.attached.map((card) => card.code)).toEqual(["c1", "c1", "c2"]);
    expect(stagedEntry?.attached.every((card) => card.face === "up")).toBe(true);
    const engagedEntry = zoneSelector("engaged", 0)(engaged.state).entries.find((entry) => entry.card.code === "f3");
    expect(engagedEntry?.attached.map((card) => card.code)).toEqual(["c1"]);
  });

  it("a long press on the host or on a pile card lists the pile with the owner of each card", () => {
    const two = table({ seats: 2, staging: [GOODS], under: [...pile(GOODS, 0, "c1"), ...pile(GOODS, 1, "c2")] });
    const goods = idOf(two.state, GOODS);
    const targets = inspectTargets(two.state, goods);
    expect(targets).toHaveLength(3);
    const shown = previewCards(two.state, two.ctx, goods, describe_(two), idName(two, two.state), [], ledgerLine).cards;
    // A name that ends in s takes a bare apostrophe: "Plundered Goods' loot pile".
    expect(shown.map((card) => card.role ?? null)).toEqual([null, `In ${possessive(nameOf(two)(GOODS))} loot pile · Player 1's card`, `In ${possessive(nameOf(two)(GOODS))} loot pile · Player 2's card`]);
    expect(shown[1]?.role).toBe("In Plundered Goods' loot pile · Player 1's card");
    // A pick from a pile card opens its host, as an attachment does.
    expect(inspectTargets(two.state, targets[2] ?? "")).toEqual(targets);
  });

  it("a solo game names no owner in the preview", () => {
    const goods = idOf(staged.state, GOODS);
    const shown = previewCards(staged.state, staged.ctx, goods, describe_(staged), idName(staged, staged.state), [], ledgerLine).cards;
    expect(shown.map((card) => card.role ?? null).slice(1)).toEqual(Array(3).fill("In Plundered Goods' loot pile · your card"));
  });
});

describe("any other scenario is unchanged", () => {
  it("a card lying under a host in another scenario's game is no loot pile: no pill, no peek, no dial", () => {
    const other = tableFromLayout("the-hunt-for-gollum", { staging: ["f3"], under: pile("f3", 0, "c1") }, { effects: EFFECTS });
    const goods = idOf(other.state, "f3");
    expect(slotNumbers(other.state, other.ctx, goods).under).toBeNull();
    expect(zoneSelector("staging", 0)(other.state).entries.find((entry) => entry.card.code === "f3")?.attached).toEqual([]);
    expect(scenarioDials(other.state, other.ctx, (code) => code)).toEqual([]);
  });
});

describe("the pick of a pile card names the pile and the owner (300086:B:2, 300087:B:2)", () => {
  it("each row says whose pile it lies in and, two-handed, whose card it is", () => {
    const made = table({ seats: 2, stage: STAGE_1, progress: 10, phase: "Encounter", engaged: ["f3"], under: [...pile("f3", 0, "c1"), ...pile("f3", 1, "c2")] });
    let run = start(made.state);
    while (run.state.window?.kind === "optionalEngage") run = send(run, { type: "DeclineEngage" }, made.ctx);
    const use = legalIntents(run.state, made.ctx).find((intent) => intent.type === "Trigger" && intent.effectId === "300086:action:1");
    expect(use).toBeDefined();
    run = send(run, use as never, made.ctx);
    const sheet = sheetFor(run.state, made.ctx, legalIntents(run.state, made.ctx), namesOf(made, run.state)) as PickSheet;
    expect(sheet.options.map((option) => option.label)).toEqual(["c1 · Player 1's card · in f3's loot pile", "c2 · Player 2's card · in f3's loot pile"]);
    expect(finish(run, made.ctx)).toBeDefined();
  });
});

describe("stage 1B's resource tokens against 1 + 2 for each player (300086:B:3)", () => {
  const on = (seats: 1 | 2, tokens: number, face: "A" | "B" = "B") => {
    const made = table({ seats, stage: STAGE_1 });
    const stage = idOf(made.state, STAGE_1);
    const state = updateCard(made.state, stage, { resources: tokens, face });
    return { made, state };
  };

  it("the dial reads the tokens against 3 solo and 5 two-handed, and is a goal that never warms", () => {
    const solo = on(1, 2);
    expect(scenarioDials(solo.state, solo.made.ctx, nameOf(solo.made))).toMatchObject([{ id: "tokens", testID: "erelas-tokens", value: 2, limit: 3, goal: true }]);
    const two = on(2, 4);
    const [dial] = scenarioDials(two.state, two.made.ctx, nameOf(two.made));
    expect(dial).toMatchObject({ value: 4, limit: 5, goal: true });
    expect(dial?.warms).toBeUndefined();
    // The limit stands on the dial ("4/5") and is said once: the speech reads the word, the note and the limit words say no number of it.
    expect(dial).toMatchObject({ word: "4/5", limitWords: "1 and 2 for each player advance the stage" });
    expect(`${dial?.note} ${dial?.limitWords}`).not.toMatch(/\b5\b/);
  });

  it("has no dial on stage 1A, and none on stage 2", () => {
    const before = on(1, 0, "A");
    expect(scenarioDials(before.state, before.made.ctx, nameOf(before.made))).toEqual([]);
  });
});

describe("the preview of a host, a pile card and stage 1B", () => {
  const goods = table({ staging: [GOODS], under: pile(GOODS, 0, "c1", "c2") });
  const preview = (made: Made, id: string) => previewCards(made.state, made.ctx, id, describe_(made), idName(made, made.state), [], ledgerLine).cards;

  it("the host says one loot line, never Lost in Mirkwood's hand line", () => {
    const [host] = preview(goods, idOf(goods.state, GOODS));
    expect(host?.detail).toBe("Loot pile: 2 cards, faceup and out of play. They are blank but for cost, sphere and type.");
    expect(host?.detail).not.toContain("hand");
  });

  it("a pile with one card says it in the singular", () => {
    const one = table({ staging: [GOODS], under: pile(GOODS, 0, "c1") });
    expect(preview(one, idOf(one.state, GOODS))[0]?.detail).toBe("Loot pile: 1 card, faceup and out of play. It is blank but for cost, sphere and type.");
  });

  it("a pile card says its text is blank", () => {
    const shown = preview(goods, idOf(goods.state, GOODS));
    expect(shown[1]?.detail).toBe("Blank in a loot pile: only its cost, sphere and type count.");
  });

  it("stage 1B says its tokens against the limit", () => {
    const made = table({ seats: 2, stage: STAGE_1 });
    const stage = idOf(made.state, STAGE_1);
    const state = updateCard(made.state, stage, { resources: 2, face: "B" });
    const [card] = previewCards(state, made.ctx, stage, describe_(made), idName(made, state), [], ledgerLine).cards;
    expect(card?.detail).toContain("holds 2 of 5 resource tokens");
  });

  it("a card with a pile in another scenario keeps its own line", () => {
    const other = tableFromLayout("lost-in-mirkwood", { staging: ["f3"], under: [{ code: "c1", to: "f3", owner: 0 }] }, { effects: EFFECTS });
    const [host] = previewCards(other.state, other.ctx, idOf(other.state, "f3"), describe_(other), idName(other, other.state), [], ledgerLine).cards;
    expect(host?.detail ?? "").not.toContain("Loot pile");
    expect(host?.detail ?? "").toContain("facedown under it");
  });
});

describe("the pill and the owner chip of a pile (alep.loot-piles)", () => {
  it("the pill stands a row above the engagement cost the card wears, and keeps the foot row without one", () => {
    const made = table({ staging: ["f3", GOODS], under: [...pile("f3", 0, "c1", "c2"), ...pile(GOODS, 0, "c1")] });
    const foe = slotNumbers(made.state, made.ctx, idOf(made.state, "f3"));
    expect(foe.under).toMatchObject({ text: "2 loot", loot: true });
    expect(foe.engagement).not.toBeNull();
    expect(underLifted(foe, 0)).toBe(true);
    const goods = slotNumbers(made.state, made.ctx, idOf(made.state, GOODS));
    expect(goods.engagement).toBeNull();
    expect(underLifted(goods, 0)).toBe(false);
  });

  it("another pill is lifted by what it was lifted by before: an engagement cost alone does not lift it", () => {
    expect(underLifted({ questPoints: null, willpower: null, engagement: { cost: 1 }, under: { text: "2/5" } as never }, 0)).toBe(false);
    expect(underLifted({ questPoints: 3, willpower: null, under: { text: "2/5" } as never }, 0)).toBe(true);
  });

  it("a pile card carries the owner chip two-handed, none solo", () => {
    const two = table({ seats: 2, staging: [GOODS], under: [...pile(GOODS, 0, "c1"), ...pile(GOODS, 1, "c2")] });
    const [first, second] = inspectTargets(two.state, idOf(two.state, GOODS)).slice(1);
    expect(slotNumbers(two.state, two.ctx, first ?? "").seat).toMatchObject({ chip: "P1" });
    expect(slotNumbers(two.state, two.ctx, second ?? "").seat).toMatchObject({ chip: "P2", speech: "Player 2's card" });
    const solo = table({ staging: [GOODS], under: pile(GOODS, 0, "c1") });
    expect(slotNumbers(solo.state, solo.ctx, inspectTargets(solo.state, idOf(solo.state, GOODS))[1] ?? "").seat).toBeNull();
  });
});
