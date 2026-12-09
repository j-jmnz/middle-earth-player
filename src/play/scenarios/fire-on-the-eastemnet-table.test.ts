// Rules: alep.steeds, alep.wild-steeds, alep.capturing-steeds, rr.first-player, rr.winning-the-game (data/rules/entries.json); ledger lines 302052:A:1, 302052:A:2, 302053:A:1, 302053:A:2, 302055:A:2, 302058:A:2, 302062:A:2, 302070:B:1, 302070:B:3 (docs/scenarios/oaths-of-the-rohirrim/fire-on-the-eastemnet.md, Table).
// What the table says of Fire on the Eastemnet's pieces: the Steeds dial (Wild Steeds against Captured Steeds, the warning and the verdict of stage 3B), Morgahk's gate, the pill and the preview of a card that holds steeds, the banner of a move and a capture, the
// capture-order sheet, and the Defeat and Victory notes. The engine decided each number; nothing here changes one. No control types damage, resources, threat, progress or life.
import { describe, expect, it } from "vitest";

import type { Effect } from "../../catalog/boundary.ts";
import { legalIntents } from "../../rules/engine/legal.ts";
import { settle } from "../../rules/engine/machine.ts";
import { VERDICT_LOSS } from "../../rules/families/eorl/steeds-verdict.ts";
import { pushCardEffects } from "../../rules/interpret/effect-frames.ts";
import { type ScenarioState } from "../../rules/core/state.ts";
import { idOf, resolveRecords, start, tableFromLayout, type Layout } from "../../../test/harness/scene-kit.ts";
import { CAPTURED, OBJECTIVES, WILD, held } from "../../../test/scenarios/fire-on-the-eastemnet/steeds-kit.ts";

import { slotNumbers } from "../cards/card-effects.ts";
import { sheetFor, wonSheet } from "../choice/sheets.ts";
import { dockFor, startChoice } from "../choice/table-choice.ts";
import { steedsBeats, steedsDetail, steedsLossNote, steedsMark, steedsWinNote } from "../readouts/eorl/steeds.ts";
import { scenarioDials } from "../readouts/scenario-dials.ts";
import { momentOf } from "../store/outcome.ts";

const ID = "the-aldburg-plot";
const FOTE = "fire-on-the-eastemnet";
const STAGE_2 = "302069";
const STAGE_3 = "302070";
const SHORES = "302055";
// The stage has placed its own steeds already, so a move in a test is the only change.
const PLACED = held(STAGE_2, 0, true);
const at = (layout: Layout = {}) => tableFromLayout(FOTE, { stage: STAGE_2, phase: "Quest", staging: OBJECTIVES, ...layout });
type Table = ReturnType<typeof at>;
const nameOf = (t: Table) => (code: string) => t.cards.get(code)?.name ?? code;
const dialsOf = (t: Table, state: ScenarioState = t.state) => scenarioDials(state, t.ctx, nameOf(t));
const steedsDial = (t: Table, state: ScenarioState = t.state) => dialsOf(t, state).find((one) => one.testID === "steeds-wild");
const cardName = (t: Table, state: ScenarioState) => (id: string) => t.cards.get(state.cards[id]?.code ?? "")?.name ?? id;

describe("the Steeds dial", () => {
  it("302052:A:2 and 302053:A:1 count Wild Steeds against Captured Steeds, say who is ahead, and stay plain while Wild Steeds holds more than 2", () => {
    const t = at({ modified: [held(WILD, 5), held(CAPTURED, 3)] });
    expect(steedsDial(t)).toMatchObject({ label: "Wild/Capt", value: 5, limit: 8, word: "5/3", limitWords: "8 steeds on Wild Steeds and Captured Steeds" });
    // The ring is Wild Steeds' share of the two counts, so a ring past half means Wild Steeds is ahead, and 4/0 is a full ring; steeds an enemy holds do not count toward it.
    expect(steedsDial(at({ modified: [held(WILD, 4), held(CAPTURED, 0)] }))).toMatchObject({ value: 4, limit: 4 });
    expect(steedsDial(at({ staging: [...OBJECTIVES, "302057"], modified: [held(WILD, 1), held(CAPTURED, 4), held("302057", 2)] }))).toMatchObject({ value: 1, limit: 5 });
    expect(steedsDial(t)?.warn).toBeUndefined();
    expect(steedsDial(t)?.note).toBe("5 steeds on Wild Steeds, 3 steeds on Captured Steeds. Wild Steeds is ahead by 2.");
    // The panel opens with the two counts and the lead in one line (302052:A:2); the two objective cards are not listed again.
    expect(steedsDial(t)?.title).toBe("Steeds");
    expect(steedsDial(t)?.lists).toEqual([{ heading: "Count", lines: ["5 steeds on Wild Steeds, 3 steeds on Captured Steeds. Wild Steeds is ahead by 2"] }]);
  });

  it("302052:A:2 warms at 2 steeds on Wild Steeds or fewer and burns at none, saying the players lose at the end of the round", () => {
    const two = at({ modified: [held(WILD, 2), held(CAPTURED, 4)] });
    expect(steedsDial(two)?.warn).toEqual({ level: "near", words: "Only 2 steeds left on Wild Steeds. With none at the end of the round the players lose the game." });
    expect(steedsDial(two)?.note).toContain("Captured Steeds is ahead by 2");
    const none = at({ modified: [held(CAPTURED, 4)] });
    expect(steedsDial(none)).toMatchObject({ value: 0, warn: { level: "critical", words: "No steeds on Wild Steeds: the players lose the game at the end of the round." } });
    expect(steedsDial(none)?.lists?.[1]).toEqual({ heading: "Warning", lines: ["No steeds on Wild Steeds: the players lose the game at the end of the round."] });
  });

  it("302052:A:1 lists each card that holds steeds with where it lies", () => {
    const t = at({ staging: [...OBJECTIVES, "302057"], engaged: ["f3"], modified: [held(WILD, 4), held("302057", 2), held("f3", 1)] });
    const lists = steedsDial(t)?.lists ?? [];
    expect(lists).toContainEqual({ heading: "Orc Lookout", lines: ["2 steeds, in the staging area"] });
    expect(lists.find((list) => list.lines[0]?.endsWith("engaged"))?.lines[0]).toBe("1 steed, engaged");
  });

  it("302070:B:3 says on stage 3B that more steeds on Wild Steeds win when Morgahk is destroyed, and that a tie or fewer lose", () => {
    const win = at({ stage: STAGE_3, modified: [held(WILD, 4), held(CAPTURED, 3)] });
    expect(steedsDial(win)?.note).toContain("Wild Steeds holds more than Captured Steeds: the players win the game when Morgahk is destroyed");
    expect(steedsDial(win)?.foot).toBe("Wild Steeds holds more than Captured Steeds: the players win the game when Morgahk is destroyed");
    const tie = at({ stage: STAGE_3, modified: [held(WILD, 3), held(CAPTURED, 3)] });
    expect(steedsDial(tie)?.foot).toBe("Both hold the same number: the players lose the game when Morgahk is destroyed");
    const less = at({ stage: STAGE_3, modified: [held(WILD, 3), held(CAPTURED, 5)] });
    expect(steedsDial(less)?.foot).toBe("Captured Steeds holds more than Wild Steeds: the players lose the game when Morgahk is destroyed");
    expect(steedsDial(at({ modified: [held(WILD, 3)] }))?.foot).toBeUndefined();
  });

  it("302070:B:3 warms the dial on stage 3B while the verdict is a loss, with the verdict as its warning, said once in the panel", () => {
    const tie = at({ stage: STAGE_3, modified: [held(WILD, 3), held(CAPTURED, 3)] });
    const verdict = "Both hold the same number: the players lose the game when Morgahk is destroyed";
    expect(steedsDial(tie)?.warn).toEqual({ level: "near", words: verdict });
    expect(steedsDial(tie)?.foot).toBe(verdict);
    expect(steedsDial(tie)?.lists?.map((list) => list.heading)).toEqual(["Count"]);
    expect(steedsDial(tie)?.note?.split(verdict).length).toBe(2);
    // Wild Steeds ahead, or any stage but 3B: no warning of the verdict.
    expect(steedsDial(at({ stage: STAGE_3, modified: [held(WILD, 4), held(CAPTURED, 3)] }))?.warn).toBeUndefined();
    expect(steedsDial(at({ modified: [held(WILD, 3), held(CAPTURED, 3)] }))?.warn).toBeUndefined();
    // Too few steeds on Wild Steeds stays the warning, and the verdict stands at the foot.
    const few = at({ stage: STAGE_3, modified: [held(WILD, 2), held(CAPTURED, 3)] });
    expect(steedsDial(few)?.warn?.words).toContain("Only 2 steeds left");
    expect(steedsDial(few)?.foot).toContain("the players lose the game when Morgahk is destroyed");
  });

  // Shores of Anduin in the victory display (302055:A:2): its optional Response moves as many steeds as Morgahk's printed Threat (3) from Captured Steeds to Wild Steeds before the verdict, so a warning that says "lose" would be false when it wins, and one that says "win" would hide a loss when it does not.
  it("302070:B:3 words the verdict with Shores of Anduin in the victory display: the Response may win a count that loses, and a count it cannot win still loses", () => {
    const shores = (wild: number, captured: number) => at({ stage: STAGE_3, victory: [SHORES], modified: [held(WILD, wild), held(CAPTURED, captured)] });
    // Wild 3, Captured 4: the Response moves 3, so 6 against 1: not a sure loss, and not a win either (the Response is optional).
    const between = steedsDial(shores(3, 4));
    expect(between?.warn?.words).toBe("Captured Steeds holds more than Wild Steeds: the players lose the game when Morgahk is destroyed, unless Shores of Anduin's Response moves enough steeds to Wild Steeds");
    expect(between?.foot).toBe(between?.warn?.words);
    // Wild 3, Captured 12: the Response moves 3, so 6 against 9: still a loss, said plainly.
    expect(steedsDial(shores(3, 12))?.warn?.words).toBe("Captured Steeds holds more than Wild Steeds: the players lose the game when Morgahk is destroyed");
    // Wild Steeds ahead: a win, no warning. The same count without Shores in the victory display: a plain loss.
    expect(steedsDial(shores(4, 3))?.warn).toBeUndefined();
    expect(steedsDial(at({ stage: STAGE_3, modified: [held(WILD, 3), held(CAPTURED, 4)] }))?.warn?.words).toBe("Captured Steeds holds more than Wild Steeds: the players lose the game when Morgahk is destroyed");
  });

  it("302070:B:3 arms the Attack on Morgahk with the Response named while Shores of Anduin can win the count, and plainly while it cannot", () => {
    const caution = (victory: string[], wild: number, captured: number) => {
      const t = at({ stage: STAGE_3, phase: "PlayerAttacks", progress: 15, engaged: ["302054"], victory, modified: [held(WILD, wild), held(CAPTURED, captured)] });
      const state = start(t.state).state;
      const sheet = sheetFor(state, t.ctx, legalIntents(state, t.ctx), { card: (id: string) => id, line: (id: string) => id } as never);
      const row = sheet?.kind === "pick" ? sheet.options.find((one) => one.id === idOf(state, "302054")) : undefined;
      return row && "next" in row && row.next?.kind === "multi" ? row.next.caution : undefined;
    };
    expect(caution([SHORES], 1, 3)).toBe("Tap again: if this attack destroys Morgahk, the players lose the game, unless Shores of Anduin's Response moves enough steeds to Wild Steeds");
    expect(caution([SHORES], 1, 8)).toBe("Tap again: if this attack destroys Morgahk, the players lose the game");
    expect(caution([], 1, 3)).toBe("Tap again: if this attack destroys Morgahk, the players lose the game");
  });

  it("is empty in any other scenario", () => {
    const other = tableFromLayout(ID, { stage: "301035", phase: "Quest" });
    expect(scenarioDials(other.state, other.ctx, (code) => code).some((one) => one.testID?.startsWith("steeds"))).toBe(false);
  });
});

describe("Morgahk's gate (302070:B:1)", () => {
  it("shows the progress tokens on stage 3B against the 15 Morgahk needs to leave the staging area", () => {
    const t = at({ stage: STAGE_3, progress: 9, staging: [...OBJECTIVES, "302054"], modified: [held(WILD, 4)] });
    const gate = dialsOf(t).find((one) => one.testID === "steeds-gate");
    expect(gate).toMatchObject({ label: "Morgahk", word: "9/15", value: 9, limit: 15, goal: true, limitWords: "15 progress tokens on the stage" });
    expect(gate?.note).toBe("Morgahk cannot be engaged until 15 progress tokens are on To the River! (9 now).");
    expect(steedsDetail(t.state, t.ctx, idOf(t.state, "302054"))).toBe("Cannot leave the staging area, so cannot be engaged, until 15 progress tokens are on the stage (9 now).");
  });

  it("shows no gate once 15 tokens lie on the stage, or before stage 3B", () => {
    expect(dialsOf(at({ stage: STAGE_3, progress: 15, staging: [...OBJECTIVES, "302054"], modified: [held(WILD, 4)] })).some((one) => one.testID === "steeds-gate")).toBe(false);
    expect(dialsOf(at({ staging: [...OBJECTIVES, "302054"], modified: [held(WILD, 4)] })).some((one) => one.testID === "steeds-gate")).toBe(false);
  });
});

describe("the steeds on a card", () => {
  it("302053:A:1 and 302053:A:2 wear a pill with the count on an enemy, a location and the objective cards, and none with no steed", () => {
    const t = at({ staging: [...OBJECTIVES, "302057", "302060"], active: "302062", modified: [held(WILD, 4), held("302057", 2), held("302062", 1, true)] });
    expect(steedsMark(t.state, idOf(t.state, "302057"))).toMatchObject({ text: "2 steeds", count: 2, loses: false });
    expect(steedsMark(t.state, idOf(t.state, "302062"))).toMatchObject({ text: "1 steed" });
    expect(steedsMark(t.state, idOf(t.state, WILD))?.speech).toBe("4 steeds on it");
    expect(steedsMark(t.state, idOf(t.state, "302060"))).toBeNull();
    // Captured Steeds wears "0 steeds" too; Wild Steeds' pill turns red at 0 (302052:A:2), and is plain while it holds a steed.
    expect(steedsMark(t.state, idOf(t.state, CAPTURED))).toMatchObject({ text: "0 steeds", count: 0, loses: false });
    expect(steedsMark(t.state, idOf(t.state, WILD))).toMatchObject({ loses: false });
    const none = at({ modified: [held(CAPTURED, 2)] });
    expect(steedsMark(none.state, idOf(none.state, WILD))).toMatchObject({ text: "0 steeds", loses: true });
    expect(slotNumbers(t.state, t.ctx, idOf(t.state, "302057")).under).toMatchObject({ text: "2 steeds" });
  });

  it("302053:A:1 and 302053:A:2 say where the steeds go when the card leaves: Wild Steeds if it is defeated or explored, otherwise Captured Steeds", () => {
    const t = at({ staging: [...OBJECTIVES, "302057"], active: "302062", modified: [held(WILD, 4), held("302057", 2), held("302062", 3, true), held(STAGE_2, 2, true)] });
    expect(steedsDetail(t.state, t.ctx, idOf(t.state, "302057"))).toBe("Holds 2 steeds. If it is defeated they move to Wild Steeds; if it leaves play any other way they move to Captured Steeds. It keeps them while engaged or in the staging area. When it captures, its steeds move to Captured Steeds and it takes 1 steed from Wild Steeds.");
    expect(steedsDetail(t.state, t.ctx, idOf(t.state, "302062"))).toBe("Holds 3 steeds. If it is explored they move to Wild Steeds; if it leaves play any other way they move to Captured Steeds.");
    expect(steedsDetail(t.state, t.ctx, idOf(t.state, STAGE_2))).toBe("Holds 2 steeds. If the stage is defeated they move to Wild Steeds.");
  });

  it("302052:A:1 and 302052:A:2 say what Wild Steeds and Captured Steeds do with their steeds", () => {
    const t = at({ staging: [...OBJECTIVES, "302057"], modified: [held(WILD, 4), held(CAPTURED, 1)] });
    expect(steedsDetail(t.state, t.ctx, idOf(t.state, WILD))).toBe("4 steeds on Wild Steeds. Each enemy that enters play takes one. At the end of the round with none left the players lose the game.");
    expect(steedsDetail(t.state, t.ctx, idOf(t.state, CAPTURED))).toBe("1 steed on Captured Steeds. When an enemy leaves play without being defeated, or a location without being explored, its steeds move here.");
    expect(steedsDetail(t.state, t.ctx, idOf(t.state, "302057"))).toBeNull();
  });

  it("302055:A:2 tells a Shores of Anduin in the victory display that the current quest gains its Response", () => {
    const t = at({ victory: ["302055"] });
    expect(steedsDetail(t.state, t.ctx, idOf(t.state, "302055"))).toContain("In the victory display: the current quest has \"Response: When an enemy is destroyed, move X steeds from Captured Steeds to Wild Steeds\"");
  });

  it("is empty in any other scenario", () => {
    const other = tableFromLayout(ID, { stage: "301035", phase: "Quest", staging: ["301029"] });
    expect(steedsMark(other.state, idOf(other.state, "301029"))).toBeNull();
    expect(steedsDetail(other.state, other.ctx, idOf(other.state, "301029"))).toBeNull();
    expect(steedsBeats(other.state, other.state, (id) => id)).toEqual([]);
  });
});

describe("the last move of steeds", () => {
  it("302058:A:2 tells a steed that moved from the active location to the attacking enemy", () => {
    const t = at({ staging: [...OBJECTIVES, "302058"], active: "302062", modified: [PLACED, held(WILD, 3), held("302062", 4, true)] });
    const run = resolveRecords(t.state, t.ctx, "302058", "forced", idOf(t.state, "302058"));
    expect(steedsBeats(t.state, run.state, cardName(t, run.state))).toEqual([{ rank: 7, title: "Steeds", tone: "plain", lines: ["1 steed moved from Pillaged Stables to Orcish Wrangler"] }]);
  });

  it("alep.capturing-steeds tells a capture as the steeds that went to Captured Steeds, then the steed an enemy took from Wild Steeds", () => {
    const t = at({ phase: "Combat", staging: [...OBJECTIVES, "302057"], modified: [PLACED, held(WILD, 3), held("302057", 2)] });
    const run = resolveRecords(t.state, t.ctx, "302057", "forced", idOf(t.state, "302057"));
    const lines = steedsBeats(t.state, run.state, cardName(t, run.state))[0];
    expect(lines).toMatchObject({ tone: "bad", lines: ["Orc Lookout captured its steeds", "2 steeds moved from Orc Lookout to Captured Steeds", "1 steed moved from Wild Steeds to Orc Lookout"] });
    const moment = momentOf(t.state, run.state, run.steps, { card: cardName(t, run.state) });
    expect(moment).toMatchObject({ title: "Steeds", tone: "bad" });
    expect(moment?.lines.map((line) => line.text)).toEqual(["Orc Lookout captured its steeds", "2 steeds moved from Orc Lookout to Captured Steeds", "1 steed moved from Wild Steeds to Orc Lookout"]);
  });

  it("302070:B:3 tells steeds that went back to Wild Steeds as good, and a move to Captured Steeds as bad", () => {
    const t = at({ staging: [...OBJECTIVES, "302057"], modified: [PLACED, held(WILD, 3), held(CAPTURED, 2), held("302057", 1)] });
    const wild = { ...t.state, modifiers: t.state.modifiers.map((m) => (m.stat === "steeds" && m.instanceId === idOf(t.state, WILD) ? { ...m, amount: 4 } : m.stat === "steeds" && m.instanceId === idOf(t.state, "302057") ? { ...m, amount: 0 } : m)) };
    expect(steedsBeats(t.state, wild, cardName(t, wild))[0]).toMatchObject({ tone: "good", lines: ["1 steed moved from Orc Lookout to Wild Steeds"] });
  });
});

describe("the capture order and the end of the game", () => {
  // The record's frame is pushed and settled until the engine opens its window (the first player's pick), as the sheet is read from.
  const opened = (t: Table, code: string, effectId: string, frame: "travel" | "forced" | "shadow") => {
    const effects = t.ctx.effects.filter((effect) => effect.cardCode === code && effect.id === effectId).map((effect) => ({ ...effect, condition: undefined }) as Effect);
    const pushed = pushCardEffects(t.state, frame, idOf(t.state, code), t.state.firstPlayer, false, effects, t.ctx, []);
    return settle({ ...pushed, window: null, mode: "stopped" }, t.ctx, []);
  };

  it("302055:A:3 asks the first player which enemy captures next when Wild Steeds holds fewer steeds than enemies, one enemy at a time", () => {
    const t = at({ phase: "Travel", staging: [...OBJECTIVES, "302057", "302058", "302055"], modified: [held(WILD, 1), held("302057", 2), held("302058", 1)] });
    const state = opened(t, "302055", "302055:travel:1", "travel");
    const sheet = sheetFor(state, t.ctx, legalIntents(state, t.ctx), { card: cardName(t, state), line: (id: string) => id } as never);
    expect(sheet).toMatchObject({ kind: "pick", verb: "Capture", title: "Shores of Anduin" });
    expect(sheet?.kind === "pick" ? sheet.options.map((option) => option.label) : []).toEqual(["Orc Lookout", "Orcish Wrangler"]);
    expect(sheet?.kind === "pick" ? sheet.note : "").toContain("Choose the enemy that captures next");
  });

  it("302057:A:2 names the attacking enemy in each row of a shadow choice, with the enemy in the label", () => {
    const t = at({ phase: "Combat", staging: [...OBJECTIVES, "302057"], engaged: ["302058"], modified: [held(WILD, 3), held("302058", 1)] });
    const enemy = idOf(t.state, "302058");
    const asked = opened({ ...t, state: { ...t.state, pendingAttack: { enemyId: enemy } as ScenarioState["pendingAttack"] } }, "302057", "302057:shadow:1", "shadow");
    const sheet = sheetFor(asked, t.ctx, legalIntents(asked, t.ctx), { card: cardName(t, asked), line: (id: string) => id } as never);
    const rows = sheet?.kind === "pick" ? sheet.options : [];
    expect(rows.map((row) => row.label)).toEqual(["Orcish Wrangler cannot take damage this round", "Capture: its steeds to Captured Steeds, 1 from Wild Steeds"]);
    expect(rows.every((row) => row.detail === undefined)).toBe(true);
    for (const row of rows) expect(row.label.length, row.label).toBeLessThanOrEqual(60);
  });

  it("302070:B:3 arms the Attack on Morgahk while destroying him loses the game, and not while Wild Steeds is ahead", () => {
    const names = { card: (id: string) => id, line: (id: string) => id } as never;
    const attackers = (modified: ReturnType<typeof held>[]) => {
      const t = at({ stage: STAGE_3, phase: "PlayerAttacks", progress: 15, engaged: ["302054"], modified });
      const state = start(t.state).state;
      const legal = legalIntents(state, t.ctx);
      const sheet = sheetFor(state, t.ctx, legal, names);
      const row = sheet?.kind === "pick" ? sheet.options.find((one) => one.id === idOf(state, "302054")) : undefined;
      return { state, legal, ctx: t.ctx, sheet: row && "next" in row ? row.next : undefined };
    };
    const tie = attackers([held(WILD, 3), held(CAPTURED, 3)]);
    expect(tie.sheet).toMatchObject({ kind: "multi", caution: "Tap again: if this attack destroys Morgahk, the players lose the game" });
    const dock = tie.sheet?.kind === "multi" ? dockFor(tie.sheet, { ...startChoice(tie.sheet), ids: [tie.sheet.options[0]?.id ?? ""] }, { game: tie.state, ctx: tie.ctx, legal: tie.legal, names }, { overlay: false, passLegal: false, surface: "table" }) : null;
    expect(dock?.primary).toMatchObject({ arm: true, armed: "Tap again: if this attack destroys Morgahk, the players lose the game" });
    expect(attackers([held(WILD, 4), held(CAPTURED, 3)]).sheet).toMatchObject({ kind: "multi" });
    expect(attackers([held(WILD, 4), held(CAPTURED, 3)]).sheet).not.toHaveProperty("caution");
  });

  it("302052:A:2 gives the Defeat sheet the words the loss gives", () => {
    const t = at({ modified: [held(CAPTURED, 4)] });
    const lost = { ...t.state, lost: true, lossReason: "No steeds ran free" };
    const sheet = sheetFor(lost, t.ctx, [], { card: cardName(t, lost), line: (id: string) => id } as never);
    expect(sheet).toMatchObject({ kind: "outcome", title: "Defeat", note: "No steeds ran free." });
  });

  it("302070:B:3 says on the Defeat sheet how the steeds stood when Morgahk fell, and on the Victory sheet the same", () => {
    const t = at({ stage: STAGE_3, modified: [held(WILD, 2), held(CAPTURED, 2)] });
    const lost = { ...t.state, lost: true, lossReason: VERDICT_LOSS };
    expect(steedsLossNote(lost)).toBe("Morgahk was destroyed with 2 steeds on Wild Steeds against 2 on Captured Steeds: the players need more on Wild Steeds.");
    expect(sheetFor(lost, t.ctx, [], { card: cardName(t, lost), line: (id: string) => id } as never)).toMatchObject({ title: "Defeat", note: steedsLossNote(lost) });
    const won = { ...at({ stage: STAGE_3, modified: [held(WILD, 5), held(CAPTURED, 2)] }).state, stageCleared: true };
    expect(steedsWinNote(won)).toBe("Morgahk was destroyed with 5 steeds on Wild Steeds against 2 on Captured Steeds.");
    expect(wonSheet(won)).toMatchObject({ title: "Victory" });
    expect(wonSheet(won).kind === "outcome" ? wonSheet(won).note : "").toMatch(/^Morgahk was destroyed with 5 steeds on Wild Steeds against 2 on Captured Steeds\. The scenario is won\./);
    expect(steedsLossNote({ ...lost, lossReason: "No steeds ran free" })).toBeNull();
  });
});
