import { describe, expect, it } from "vitest";

import type { Effect } from "../../../../src/catalog/boundary.ts";
import type { Card } from "../../../../src/catalog/card-facts.ts";
import type { Segment } from "../generate.ts";
import { renderAmount } from "./amounts.ts";
import { renderCard } from "./cards.ts";
import { renderCondition } from "./conditions.ts";
import { newCtx, type Obj } from "./kit.ts";
import { BARS } from "./bars.ts";
import { FAMILY_FLAGS } from "../../../../src/catalog/families/index.ts";
import { renderPick } from "./picks.ts";
import { renderCost, renderRecord } from "./record.ts";
import { stagingCopies } from "./scenario.ts";
import { renderInstruction } from "./verbs.ts";

// The reading aid (scripts/data/effects/render.ts): a template per piece, JSON for a piece with none, and no field hidden.
describe("effects render templates", () => {
  it("renders a pick as a noun phrase", () => {
    const ctx = newCtx();
    expect(renderPick({ type: "enemy", control: "any", stagingOnly: true, names: ["Urdug"] }, ctx)).toBe('enemy (any player controls) in the staging area only, named "Urdug"');
    expect(ctx.tally).toEqual({ template: 1, json: 0 });
  });

  it("renders amounts, with times and plus", () => {
    const ctx = newCtx();
    expect(renderAmount({ players: true, times: 5, plus: -1 }, ctx, renderPick)).toBe("the number of players x 5 - 1");
    expect(renderAmount(3, ctx, renderPick)).toBe("3");
  });

  it("renders a draw up to N in hand as a top-up that draws nothing from a full hand, and a record's wording for the places that need it", () => {
    const ctx = newCtx();
    expect(renderInstruction({ verb: "Draw", amount: { hand: true, times: -1, plus: 5 } }, ctx, 0, false).join(" ")).toContain("draws cards until their hand holds 5 (nothing when it already holds 5 or more)");
    expect(renderInstruction({ verb: "Draw", amount: { hand: true } }, ctx, 0, false).join(" ")).toContain("the cards in your hand");
    // A quest Setup says "Setup", a Campaign Setup says so; the last-counter trigger names a card effect; a quest stage's Constant names the first player as the actor.
    const attach = { verb: "AttachSetAsideTo", code: "07016", to: "The Islet" };
    expect(renderRecord({ id: "a", cardCode: "1", lines: [], timing: "setup", instructions: [attach] }, newCtx())[1]).toContain("Setup: the set-aside");
    expect(renderRecord({ id: "a", cardCode: "1", lines: [], timing: "forced", instructions: [attach] }, newCtx()).join(" ")).toContain("Campaign Setup: the set-aside");
    expect(renderRecord({ id: "a", cardCode: "1", lines: [], timing: "forced", trigger: "lastTimeCounterRemoved", subject: "self", instructions: [] }, newCtx())[0]).toContain("by a card effect");
    const stage = newCtx({ cardType: "quest" });
    expect(renderRecord({ id: "a", cardCode: "1", lines: [], timing: "constant", condition: { kind: "controls", code: "07016" }, instructions: [{ verb: "Restrict", what: "advance" }] }, stage).join(" ")).toContain("the acting player is the first player");
  });

  it("renders a condition and its negation", () => {
    const ctx = newCtx();
    expect(renderCondition({ kind: "not", condition: { kind: "namedFlag", name: "The Heroes' Defense", stat: "noResourcesPlaced" } }, ctx)).toBe(
      "not (the card in play titled \"The Heroes' Defense\" holds the flag noResourcesPlaced)",
    );
  });

  it("says a record with no subject hears events about its own card only", () => {
    const lines = renderRecord({ id: "x:forced:1", cardCode: "1", lines: ["1:A:1"], timing: "forced", trigger: "lastTimeCounterRemoved", instructions: [] }, newCtx());
    expect(lines.join("\n")).toContain("heard about this card only");
    expect(lines.join("\n")).toContain("after the last time counter is removed");
  });

  it("names the Travel steps the engine reads as costs", () => {
    const travel = (instructions: readonly Obj[]) => renderRecord({ id: "x:travel:1", cardCode: "1", lines: ["1:A:1"], timing: "travel", instructions }, newCtx()).join("\n");
    expect(travel([{ verb: "RevealBurden" }])).toContain("the burden deck is empty");
    expect(travel([{ verb: "SpendResources", amount: 1, when: { kind: "firstPlayer" } }])).toContain("owed only while");
    expect(travel([{ verb: "AdvanceStage" }])).not.toContain("this Travel effect is a cost");
  });

  it("renders each cost a record can name", () => {
    const ctx = newCtx();
    expect(renderCost({ kind: "addSelfToVictory" }, ctx)).toContain("victory display");
    expect(renderCost({ kind: "exhaustCode", code: "12345" }, ctx)).toContain("12345");
    expect(renderCost({ kind: "exhaustNamed", name: "The One Ring" }, ctx)).toContain("The One Ring");
    expect(renderCost({ kind: "discardDeckTop", amount: 2 }, ctx)).toContain("top 2");
    expect(ctx.tally.json).toBe(0);
  });

  it("renders a Choose with its options indented", () => {
    const ctx = newCtx();
    const lines = renderInstruction({ verb: "Choose", who: "firstPlayer", options: [{ id: "a", instructions: [{ verb: "AdvanceStage" }] }, { id: "b", requires: { kind: "firstPlayer" }, instructions: [{ verb: "WinGame" }] }] }, ctx);
    expect(lines).toEqual([
      "- the first player chooses one of:",
      '  * option "a":',
      "    - advance to the next quest stage",
      '  * option "b" (only if the actor holds the first player token):',
      "    - the players win the game",
    ]);
  });

  it("prints a verb with no template as compact JSON and counts it", () => {
    const ctx = newCtx();
    expect(renderInstruction({ verb: "NoSuchVerb", n: 1 }, ctx)).toEqual(['- [json NoSuchVerb {"verb":"NoSuchVerb","n":1}]']);
    expect(ctx.tally.json).toBe(1);
  });

  it("shows a field a template does not read instead of dropping it", () => {
    const ctx = newCtx();
    expect(renderInstruction({ verb: "AdvanceStage", surprise: true }, ctx)).toEqual(['- advance to the next quest stage [also {"surprise":true}]']);
  });

  it("renders a record header, its condition and its instructions", () => {
    const ctx = newCtx();
    const record: Obj = { id: "1:response:1", cardCode: "1", lines: ["1:A:1"], timing: "response", trigger: "enemyDestroyed", limit: "oncePerRound", condition: { kind: "firstPlayer" }, instructions: [{ verb: "PlaceResourceTokens", amount: 1, on: "self" }] };
    expect(renderRecord(record, ctx)).toEqual(["1:response:1: Response after an enemy is destroyed (limit once per round)", "  only if the actor holds the first player token", "  - place 1 resource tokens on this card"]);
  });

  it("lists a line no record names and a record naming no line", () => {
    const card = { code: "1", name: "Test Card" } as Card;
    const segment: Segment = { card, index: 0, side: "front", line: "Forced: do a thing.", lineId: "1:A:1" };
    const stray = { id: "1:forced:1", cardCode: "1", lines: ["1:A:9"], timing: "forced", instructions: [{ verb: "WinGame" }] } as Effect;
    const text = renderCard(card, [segment], [stray], new Set()).text;
    expect(text).toContain("NO RECORD NAMES THIS LINE");
    expect(text).toContain("RECORD NAMING NO LINE OF THIS CARD (1:A:9)");
  });

  it("names the moment a trigger fires and who an attack from the staging area targets", () => {
    const ctx = newCtx();
    expect(renderRecord({ id: "1:forced:1", cardCode: "1", lines: ["1:A:1"], timing: "forced", trigger: "attacks", subject: "self", instructions: [{ verb: "AttackFromStaging", who: "firstPlayer" }] }, ctx)[0]).toBe(
      "1:forced:1: Forced when this enemy attacks, before the defender is declared (heard about this card)",
    );
    expect(renderInstruction({ verb: "AttackFromStaging", who: "firstPlayer" }, ctx)).toEqual(["- the picked enemy attacks the first player now, from the staging area, dealt a shadow card"]);
  });

  it("reads a later step's condition as checked when that step runs", () => {
    const ctx = newCtx();
    const lines = renderRecord({ id: "1:forced:1", cardCode: "1", lines: ["1:A:1"], timing: "forced", instructions: [{ verb: "ShuffleEncounterDeck" }, { verb: "AdvanceStage", when: { kind: "firstPlayer" } }] }, ctx);
    expect(lines.at(-1)).toContain("then, if the actor holds the first player token (checked when this step runs");
  });

  it("says whether a record is offered while a flag bars its whole effect", () => {
    const setter = { id: "2:constant:1", timing: "constant", instructions: [{ verb: "ModifyStat", stat: "noResourcesPlaced", amount: 1, until: "whileSourceInPlay", holders: { type: "objective", control: "any", names: ["Defense"] } }] };
    const base = { id: "1:response:1", cardCode: "1", lines: ["1:A:1"], timing: "response", instructions: [{ verb: "PlaceResourceTokens", amount: 1, on: "self" }] };
    const open = renderRecord(base, newCtx({ effects: [setter, base], cardName: "Defense" })).join("\n");
    expect(open).toContain("NO condition on it: it IS OFFERED EVEN WHILE noResourcesPlaced BARS ITS EFFECT");
    const guarded = { ...base, condition: { kind: "flag", stat: "noResourcesPlaced", holder: "self", is: false } };
    expect(renderRecord(guarded, newCtx({ effects: [setter, guarded], cardName: "Defense" })).join("\n")).toContain("NOT offered while it bars");
  });

  it("says what a stat flag does to the card's holder", () => {
    const flag = (stat: string, amount: number, cardType: string, more: Obj = { target: "self" }) => renderInstruction({ verb: "ModifyStat", stat, amount, until: "whileSourceInPlay", ...more }, newCtx({ cardType })).join(" ");
    expect(flag("needsAttackers", 3, "enemy")).toContain("cannot take combat damage while attacked by fewer than 3 characters");
    expect(flag("engagedByCost", 35, "enemy")).toContain("with each player with a threat of 35 or higher");
    expect(flag("attackedByWillpower", 1, "enemy")).toContain("uses its current Willpower instead of its Attack");
    expect(flag("cannotLeavePlay", 1, "location")).toContain("it cannot leave play: a pick");
    expect(flag("cannotLeavePlay", 1, "location")).not.toContain("Captain");
    expect(flag("cannotLeavePlay", 1, "enemy")).toContain("unless destroyed");
    expect(flag("cannotLeavePlay", 1, "quest", { holders: { type: "enemy", control: "any", names: ["Murzag"] } })).toContain("Captain");
  });

  it("says who acts for a Travel attack and for an objective ally's Action", () => {
    const record = (more: Obj): Obj => ({ id: "x:1", cardCode: "1", lines: ["1:A:1"], ...more });
    const travel = record({ timing: "travel", instructions: [{ verb: "ImmediateAttackEach", own: true }] });
    expect(renderRecord(travel, newCtx({ cardType: "location" })).join("\n")).toContain("the acting player is the first player");
    const action = record({ timing: "action", instructions: [{ verb: "AdvanceStage" }] });
    expect(renderRecord(action, newCtx({ cardType: "objective", allyLike: true })).join("\n")).toContain("while a player controls it, only that player may trigger it");
    expect(renderRecord(action, newCtx({ cardType: "objective" })).join("\n")).toContain("who acts: any player may trigger it");
  });

  it("names the stage a quest-progress note is about", () => {
    expect(renderCondition({ kind: "questProgressNoted", is: false }, newCtx({ cardType: "quest" }))).toContain("no progress was placed on this stage");
    expect(renderCondition({ kind: "questProgressNoted", is: true, min: 4 }, newCtx())).toContain("4 or more progress was placed on the main quest stage");
  });

  it("names how many copies a staging pile places", () => {
    const placed = (code: string, more: object) => ({ code, normal: 2, easy: 1, pile: "staging" as const, ...more });
    expect([...stagingCopies([placed("a", { byPlayers: { few: 1, many: 2, from: 3 } }), placed("b", {}), placed("c", { searched: true }), placed("d", { normal: 1 })])]).toEqual([["a", "1 copy, 2 with 3 or more players"], ["b", "2 copies"]]);
  });

  it("lists only real flags in the barring table", () => {
    for (const flag of Object.keys(BARS)) expect(FAMILY_FLAGS).toContain(flag);
  });
});
