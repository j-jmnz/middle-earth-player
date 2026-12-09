// Rules: rr.objective-cards, rr.cannot, rr.replacement-effects, rr.damage, rr.destroy, rr.quest-advancement, rr.forced (data/rules/entries.json); ledger lines 306192:A:2, 306192:A:3, 306193:A:1, 306193:A:2, 306193:B:1, 306193:B:2, 306194:A:1, 306194:A:2, 306195:A:2, 306206:A:1, 306208:B:1, 306208:B:2, 306208:B:3 (docs/scenarios/oaths-of-the-rohirrim/blood-in-the-isen.md, Table).
// What the table says for Blood in the Isen: the Fords dial for each side of the objective (tokens against the cap, the check of each player's printed cost), Ealdwulf's tokens, Grimrede's tax and the quest points left before he is destroyed, the threat cut each player has left, and the log and banner words of the tokens.
// Each moment is built with the scene kit's layout; the engine decided every number.
import { describe, expect, it } from "vitest";

import { idOf, type Layout } from "../../../test/harness/scene-kit.ts";
import { isenTable } from "../../../test/scenarios/blood-in-the-isen/moments.ts";
import type { EngineStep } from "../../rules/core/intents.ts";
import { scenarioDials, seatMarks } from "../readouts/scenario-dials.ts";
import { isenBeats } from "../readouts/eorl/isen-beats.ts";
import { logLines, type LogNames } from "../store/log.ts";
import { captionOf, fitsCaption } from "../chrome/top-bar-layout.ts";
import { fordsStepWords } from "../words/scenarios/blood-in-the-isen/steps.ts";

const FORDS = "306193";
const GRIMREDE = "306194";
const EALDWULF = "306192";
const BANK = "306195";
const table = (layout: Layout) => isenTable(layout);
type Made = ReturnType<typeof table>;
const nameOf = (made: Made) => (code: string) => made.cards.get(code)?.name ?? code;
const dials = (made: Made) => scenarioDials(made.state, made.ctx, nameOf(made));
const dial = (made: Made, id: string) => dials(made).find((one) => one.id === id);
const STAGE_1 = { stage: "306207", side: "A" } as const satisfies Layout;
const STAGE_2 = { stage: "306208", side: "B" } as const satisfies Layout;
const STAGE_3 = { stage: "306209", side: "B" } as const satisfies Layout;

describe("the Fords dial (306193:A:1, 306195:A:2, 306208:B:2)", () => {
  it("shows Narrow Crossing with its tokens against the cap of West Bank, and what the check asks of each player", () => {
    const made = table({ ...STAGE_1, staging: [{ code: FORDS, resources: 7 }, BANK] });
    expect(dial(made, "fords")).toMatchObject({ label: "Narrow", value: 7, limit: 10, warms: true, limitWords: "At most 10 resource tokens" });
    expect(dial(made, "fords")?.note).toContain("Narrow Crossing is up with 7 resource tokens, at most 10 while West Bank is in play.");
    expect(dial(made, "fords")?.note).toContain("places 3 tokens");
    expect(dial(made, "fords")?.lists).toEqual([{ heading: "End of planning", lines: ["Cards in play cost 0, 7 tokens: no threat raised"] }]);
    expect(dial(made, "fords")?.warn).toBeUndefined();
  });

  it("warns at the cap, and says a player's raise and its elimination at the check", () => {
    const made = table({ ...STAGE_1, staging: [{ code: FORDS, resources: 10 }, BANK] });
    expect(dial(made, "fords")?.warn).toMatchObject({ level: "near", words: "The cap of 10 is reached. Tokens placed now are lost." });
    // The panel's foot leads with the warning, then the side, the rule and the tax, whole sentences with a space between.
    expect(dial(made, "fords")?.foot?.startsWith("The cap of 10 is reached. Tokens placed now are lost. Narrow Crossing is up with 10 resource tokens, at most 10 while West Bank is in play.")).toBe(true);
    expect(dial(made, "fords")?.foot).toContain("At the end of the planning phase the first player places 3 tokens.");
    const costly = table({ ...STAGE_1, staging: [{ code: FORDS, resources: 1 }], threat: [29, 29], play: ["ally", "ally"] });
    const line = dial(costly, "fords")?.lists?.[0]?.lines[0] ?? "";
    expect(line).toMatch(/^Cards in play cost \d+, 1 token: threat \+\d+ \(29 to \d+\)$/);
    const doomed = table({ ...STAGE_1, staging: [{ code: FORDS, resources: 0 }], threat: [49, 29], play: ["ally"] });
    expect(dial(doomed, "fords")?.lists?.[0]?.lines[0]).toMatch(/eliminated$/);
    // Two seats: one list for each, headed by the player.
    const pair = table({ ...STAGE_1, seats: 2, staging: [{ code: FORDS, resources: 3 }] });
    expect(dial(pair, "fords")?.lists?.map((list) => list.heading)).toEqual(["Player 1", "Player 2"]);
  });

  it("holds a cap of 15 in stage 2B and none without a constant that sets one", () => {
    expect(dial(table({ ...STAGE_2, staging: [{ code: FORDS, resources: 14 }] }), "fords")).toMatchObject({ value: 14, limit: 15, limitWords: "At most 15 resource tokens" });
    expect(dial(table({ ...STAGE_2, staging: [{ code: FORDS, resources: 14 }] }), "fords")?.note).toContain("at most 15 in stage 2B");
    expect(dial(table({ ...STAGE_1, staging: [{ code: FORDS, resources: 4 }] }), "fords")?.limit).toBeUndefined();
  });

  it("shows Hasty Pursuit with no cap, and the token that goes to Ealdwulf", () => {
    const made = table({ ...STAGE_3, staging: [{ code: FORDS, resources: 3, upgraded: true as const }, EALDWULF] });
    expect(dial(made, "fords")).toMatchObject({ label: "Hasty", value: 3 });
    expect(dial(made, "fords")?.limit).toBeUndefined();
    expect(dial(made, "fords")?.note).toContain("Hasty Pursuit is up with 3 resource tokens. It holds no cap.");
    expect(dial(made, "fords")?.note).toContain("it goes to Ealdwulf");
    const empty = table({ ...STAGE_3, staging: [{ code: FORDS, resources: 0, upgraded: true as const }] });
    expect(dial(empty, "fords")?.warn?.level).toBe("near");
  });
});

describe("Ealdwulf's tokens (306192:A:2)", () => {
  it("shows his tokens over his hit points, and what is left before he is destroyed", () => {
    const made = table({ ...STAGE_3, staging: [{ code: FORDS, resources: 3, upgraded: true as const }, { code: EALDWULF, resources: 2, damage: 5 }] });
    expect(dial(made, "ealdwulf")).toMatchObject({ value: 2, limit: 12, filled: 5, warms: true, limitWords: "the ring is his damage; he is destroyed at 12" });
    // The panel is titled by his name, says the disc's two numbers and his damage first, and holds whole sentences in its foot.
    expect(dial(made, "ealdwulf")?.title).toBe("Ealdwulf");
    expect(dial(made, "ealdwulf")?.lists).toEqual([]);
    expect(dial(made, "ealdwulf")?.foot?.startsWith("2 tokens \u00b7 12 hit points \u00b7 5 damage. The disc counts his tokens and the ring fills with his damage. He has 8 hit points and 2 more for each token. 7 more damage destroys him.")).toBe(true);
    expect(dial(made, "ealdwulf")?.foot).not.toContain(".,");
  });

  it("is no dial while he is set aside or in another scenario", () => {
    expect(dial(table({ ...STAGE_1, staging: [FORDS] }), "ealdwulf")).toBeUndefined();
  });
});

describe("Grimrede's tax, engagement and quest points (306194:A:2, 306208:B:1, 306208:B:3)", () => {
  it("counts the quest points left on stage 2B and says where he is engaged and what he cannot be before", () => {
    const made = table({ ...STAGE_2, seats: 2, progress: 4, staging: [FORDS], engaged: [{ code: GRIMREDE, seat: 0 }] });
    expect(dial(made, "grimrede")).toMatchObject({ value: 4, limit: 10, goal: true, word: "6 left" });
    const note = dial(made, "grimrede")?.note ?? "";
    expect(note).toContain("6 quest points left of 10.");
    expect(note).toContain("He is engaged with Player 1, the first player");
    expect(note).toContain("Grimrede's tax");
    expect(dial(made, "grimrede")?.lists).toEqual([]);
    expect(dial(made, "grimrede")?.foot).toBe(note);
    expect(note).not.toContain(".,");
    expect(note).toContain("Grimrede's tax: each placement is 1 token short unless every player deals 1 damage to an undamaged character they control. The first player decides. While he is in play");
  });

  it("says the tax and his stage 1B limits while he waits in the staging area", () => {
    const made = table({ ...STAGE_1, staging: [FORDS, GRIMREDE] });
    expect(dial(made, "grimrede")).toMatchObject({ word: "Tax", value: 1 });
    expect(dial(made, "grimrede")?.note).toContain("No player may choose to engage him and he takes no damage while stage 1B is up. While he is in play, no player can lower their threat by more than 1 each round.");
  });

  it("marks each seat with what is left of its 1 threat cut a round while he is in play (306194:A:1)", () => {
    const made = table({ ...STAGE_1, seats: 2, staging: [FORDS, GRIMREDE] });
    expect(seatMarks(made.state, made.ctx).map((mark) => mark.label)).toEqual(["P1 · Cut 1 left", "P2 · Cut 1 left"]);
    const used = { ...made.state, threatLoweredBy: { 0: 1 } };
    expect(seatMarks(used, made.ctx).map((mark) => mark.label)).toEqual(["P1 · Cut used", "P2 · Cut 1 left"]);
    expect(seatMarks(table({ ...STAGE_1, staging: [FORDS] }).state, made.ctx)).toEqual([]);
  });

  it("keeps the seat in the caption of each mark, in a game of two and of one, and the caption fits the dial", () => {
    const made = table({ ...STAGE_1, seats: 2, staging: [FORDS, GRIMREDE] });
    const used = { ...made.state, threatLoweredBy: { 0: 1 } };
    const marks = seatMarks(used, made.ctx);
    expect(marks.map((mark) => captionOf(mark.label, mark.short))).toEqual(["P1 \u00b7 Used", "P2 \u00b7 Cut"]);
    for (const mark of marks) expect(fitsCaption(captionOf(mark.label, mark.short)), mark.short).toBe(true);
    const solo = table({ ...STAGE_1, staging: [FORDS, GRIMREDE] });
    expect(seatMarks(solo.state, solo.ctx).map((mark) => mark.short)).toEqual(["Cut"]);
    expect(seatMarks({ ...solo.state, threatLoweredBy: { 0: 1 } }, solo.ctx).map((mark) => mark.short)).toEqual(["Used"]);
    expect(marks[0]?.note).toBe("Grimrede: your threat can be lowered by at most 1 each round. None left this round.");
  });

  it("gives each seat's threat panel the sentence of its mark, whole, for the seat it is about", () => {
    const made = table({ ...STAGE_1, seats: 2, staging: [FORDS, GRIMREDE] });
    const marks = seatMarks({ ...made.state, threatLoweredBy: { 0: 1 } }, made.ctx);
    expect(marks.map((mark) => mark.panel)).toEqual(["Grimrede: your threat can be lowered by at most 1 each round. None left this round.", "Grimrede: your threat can be lowered by at most 1 each round. 1 left this round."]);
  });
});

describe("the log and the banner of the tokens (306193:A:1, 306194:A:2, 306195:A:2, 306192:A:3)", () => {
  const step = (rest: Partial<Extract<EngineStep, { kind: "fordsTokens" }>>): Extract<EngineStep, { kind: "fordsTokens" }> => ({ kind: "fordsTokens", cardId: "c1", how: "placed", amount: 3, cause: { rule: "rr.replacement-effects" }, ...rest });

  it("says a placement, the tax that cut it and the cap that held the rest back", () => {
    expect(fordsStepWords(step({}), "Narrow Crossing", null)).toBe("3 resource tokens placed on Narrow Crossing");
    expect(fordsStepWords(step({ amount: 2, asked: 3, reduced: true }), "Narrow Crossing", null)).toBe("2 resource tokens placed on Narrow Crossing (Grimrede's tax: 2 instead of 3)");
    expect(fordsStepWords(step({ amount: 1, asked: 3, reduced: true, cap: 10 }), "Narrow Crossing", null)).toBe("1 resource token placed on Narrow Crossing (Grimrede's tax: 2 instead of 3; the cap of 10 stops the rest)");
    expect(fordsStepWords(step({ amount: 0, asked: 3, cap: 10 }), "Narrow Crossing", null)).toBe("No resource tokens placed on Narrow Crossing (the cap of 10 stops the rest)");
  });

  it("says a removal and the token that moves to Ealdwulf", () => {
    expect(fordsStepWords(step({ how: "removed", amount: 1 }), "Hasty Pursuit", null)).toBe("1 resource token removed from Hasty Pursuit");
    expect(fordsStepWords(step({ how: "moved", amount: 1, to: "c2" }), "Hasty Pursuit", "Ealdwulf")).toBe("1 resource token goes from Hasty Pursuit to Ealdwulf");
    expect(fordsStepWords(step({ how: "moved", amount: 2, to: "c2" }), "Hasty Pursuit", "Ealdwulf")).toBe("2 resource tokens go from Hasty Pursuit to Ealdwulf");
  });

  it("is a log line with the rule that placed the tokens, and a banner group named for the objective", () => {
    const made = table({ ...STAGE_1, staging: [FORDS] });
    const id = idOf(made.state, FORDS);
    const names = { card: () => "Narrow Crossing", code: (code: string) => code, rule: (rule: string) => rule, effectCard: () => null, typeOf: () => "objective" } as unknown as LogNames;
    const steps: EngineStep[] = [step({ cardId: id })];
    expect(logLines(steps, names)[0]).toMatchObject({ text: "3 resource tokens placed on Narrow Crossing", mark: "resource" });
    const beats = isenBeats(made.state, made.state, () => "Narrow Crossing", steps);
    expect(beats).toEqual([{ rank: 7, title: "Narrow Crossing", tone: "plain", lines: ["3 resource tokens placed on Narrow Crossing"] }]);
  });

  it("tells Grimrede moved to another player and back, and destroyed with the stage that follows", () => {
    const made = table({ ...STAGE_2, seats: 2, staging: [FORDS], engaged: [{ code: GRIMREDE, seat: 0 }] });
    const grimrede = idOf(made.state, GRIMREDE);
    const stage = idOf(made.state, "306208");
    const cause = { rule: "rr.engaged" } as const;
    const moved: EngineStep[] = [{ kind: "engage", seat: 1, enemyId: grimrede }, { kind: "engage", seat: 0, enemyId: grimrede }];
    expect(isenBeats(made.state, made.state, (id) => (id === grimrede ? "Grimrede" : "x"), moved)[0]?.lines).toEqual(["Grimrede engages Player 2, then Player 1. The Battle is Joined returns him to the first player at once."]);
    // The advance step names the stage that arrives; the words name the one that was up (the state before the intent).
    const destroyed: EngineStep[] = [{ kind: "destroy", targetId: grimrede }, { kind: "advance", cardId: "arriving", ...{ cause } } as unknown as EngineStep];
    const named = (id: string) => (id === grimrede ? "Grimrede" : id === stage ? "The Battle is Joined" : "The Flight of Ealdwulf");
    expect(isenBeats(made.state, made.state, named, destroyed)[0]).toMatchObject({ tone: "good", lines: ["The last quest point is placed and Grimrede is destroyed. The Battle is Joined advances."] });
  });

  it("tells the enemies Chaos and Confusion made resolve a second time", () => {
    const before = table({ ...STAGE_1, staging: [FORDS, "306199"] });
    const hillman = idOf(before.state, "306199");
    const after = { ...before.state, modifiers: [...before.state.modifiers, { instanceId: hillman, sourceId: "table", stat: "chaosRepeated" as const, amount: 1, until: "endOfPhase" as const }] };
    expect(isenBeats(before.state, after, () => "Spurned Hillman", [])[0]).toMatchObject({ title: "Chaos and Confusion", lines: ["Chaos and Confusion: a Forced effect of Spurned Hillman resolves a second time."] });
  });
});

describe("the other scenarios", () => {
  it("get none of these dials", () => {
    expect(isenBeats({ scenarioId: "the-aldburg-plot" } as never, { scenarioId: "the-aldburg-plot" } as never, () => "", [])).toEqual([]);
  });
});
