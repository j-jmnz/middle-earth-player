// Rules: alep.frostbite, mec108.time-x, rr.replacement-effects, rr.guarded, rr.winning-the-game (data/rules/entries.json); ledger lines 303084:A:2, 303085:A:1, 303085:A:2, 303087:A:1, 303088:A:1, 303097:B:1, 303100:B:2, 303100:B:3 (docs/scenarios/oaths-of-the-rohirrim/the-gap-of-rohan.md, Table).
// What the table says of The Gap of Rohan's pieces: Gálmód's Time dial with its warnings, the Escort's gate dial, the Frostbite pill and the Snowbank pill, the previews, the armed Attack button against the Escort, the Frostbite and Snowbank sheets, the beats and the Defeat note.
// The engine decided each number; nothing here changes one. No control types damage, resources, threat, progress or life.
import { describe, expect, it } from "vitest";

import type { Effect } from "../../catalog/boundary.ts";
import { legalIntents } from "../../rules/engine/legal.ts";
import { settle } from "../../rules/engine/machine.ts";
import { snowbankRedirect } from "../../rules/families/eorl/gap/snowbank.ts";
import { pushCardEffects } from "../../rules/interpret/effect-frames.ts";
import { updateCard, type ScenarioState } from "../../rules/core/state.ts";
import { idOf, send, start, tableFromLayout, type Layout, type Run } from "../../../test/harness/scene-kit.ts";
import { endRound } from "../../../test/harness/card-spec.ts";
import { playedLayout } from "../../../test/harness/card-spec-play.ts";
import { EFFECTS } from "../../effects/index.ts";

import { slotNumbers } from "../cards/card-effects.ts";
import { dungeonDetail } from "../cards/dungeon-preview.ts";
import { modifiedStat } from "../../rules/core/keywords.ts";
import { dockFor } from "../choice/table-choice.ts";
import { sheetFor, wonSheet } from "../choice/sheets.ts";
import { gapBeats, gapLossNote, gapWinNote } from "../readouts/eorl/gap.ts";
import { escortAttackReadout } from "../readouts/eorl/gap-words.ts";
import { scenarioDials } from "../readouts/scenario-dials.ts";

const ID = "the-gap-of-rohan";
const GALMOD = "303084";
const ESCORT = "303085";
const REARGUARD = "303087";
const SNOWBANK = "303088";
const STAGE_1 = "303097";
const STAGE_4 = "303100";
const at = (layout: Layout = {}) => tableFromLayout(ID, { stage: STAGE_1, phase: "Quest", ...layout });
type Table = ReturnType<typeof at>;
const nameOf = (t: Table) => (code: string) => t.cards.get(code)?.name ?? code;
const dialsOf = (t: Table) => scenarioDials(t.state, t.ctx, nameOf(t));
const timeDial = (t: Table) => dialsOf(t).find((one) => one.testID === "gap-time");
const gateDial = (t: Table) => dialsOf(t).find((one) => one.testID === "gap-gate");
const galmod = (resources: number, extra: Layout = {}) => at({ staging: [{ code: GALMOD, resources }, ...(extra.staging ?? [])], ...extra, ...(extra.staging ? { staging: [{ code: GALMOD, resources }, ...extra.staging] } : {}) });
const detail = (t: Table, code: string) => dungeonDetail(t.state, t.ctx, idOf(t.state, code), (id) => t.cards.get(t.state.cards[id]?.code ?? "")?.name ?? id);
const cardName = (t: Table, state: ScenarioState) => (id: string) => t.cards.get(state.cards[id]?.code ?? "")?.name ?? id;
const names = (t: Table, state: ScenarioState) => ({ card: cardName(t, state), line: (id: string) => id }) as never;

describe("Gálmód's Time dial (303084:A:2)", () => {
  it("counts the time counters on Gálmód against the 7 he starts with and stays plain above 3", () => {
    const t = galmod(5);
    expect(timeDial(t)).toMatchObject({ label: "Time", value: 5, limit: 7, word: "5", title: "Gálmód's time", limitWords: "Gálmód starts with 7; each stage adds more" });
    expect(timeDial(t)?.warn).toBeUndefined();
    expect(timeDial(t)?.note).toBe("5 time counters on Gálmód. 1 comes off at the end of each refresh phase. The players lose when the last one leaves.");
  });

  it("303084:A:2 warms at 3 and burns at 1, saying the players lose when the last counter leaves", () => {
    expect(timeDial(galmod(3))?.warn).toEqual({ level: "near", words: "Only 3 time counters are left on Gálmód. The players lose the game when the last one leaves." });
    expect(timeDial(galmod(2))?.warn?.level).toBe("near");
    expect(timeDial(galmod(1))?.warn).toEqual({ level: "critical", words: "The last time counter is on Gálmód. When it leaves, at the end of the refresh phase, the players lose the game." });
    expect(timeDial(galmod(4))?.warn).toBeUndefined();
  });

  it("303087:A:1 counts the Dunlending Rearguards in the staging area and burns when they would take the last counter at the end of the encounter phase", () => {
    const one = galmod(3, { staging: [REARGUARD] });
    expect(timeDial(one)?.note).toContain("1 Dunlending Rearguard in the staging area takes 1 more at the end of the encounter phase.");
    expect(timeDial(one)?.warn?.level).toBe("near");
    const two = galmod(2, { staging: [REARGUARD, REARGUARD] });
    expect(timeDial(two)?.warn).toEqual({ level: "critical", words: "2 time counters are left on Gálmód and 2 Dunlending Rearguards in the staging area will take them at the end of the encounter phase. The players lose the game then." });
    expect(timeDial(galmod(1, { staging: [REARGUARD] }))?.warn?.words).toContain("will take it at the end of the encounter phase");
  });

  it("is empty in any other scenario, and the generic Time dial skips Gálmód", () => {
    const other = tableFromLayout("the-aldburg-plot", { stage: "301035", phase: "Quest" });
    expect(scenarioDials(other.state, other.ctx, (code) => code).some((one) => one.testID?.startsWith("gap-"))).toBe(false);
    expect(dialsOf(galmod(4)).filter((one) => one.testID?.startsWith("angmar-time"))).toEqual([]);
  });

  it("303084:A:2 opens a panel on a tap with the count and the warning, in place of Gálmód's card", () => {
    const warned = timeDial(galmod(2, { staging: [REARGUARD, REARGUARD] }));
    expect(warned?.cardId).toBeUndefined();
    expect(warned?.lists).toEqual([
      { heading: "Time counters", lines: ["2 time counters on Gálmód. 1 comes off at the end of each refresh phase. 2 Dunlending Rearguards in the staging area each take 1 more at the end of the encounter phase."] },
      { heading: "Warning", lines: ["2 time counters are left on Gálmód and 2 Dunlending Rearguards in the staging area will take them at the end of the encounter phase. The players lose the game then."] },
    ]);
    const one = timeDial(galmod(1, { staging: [REARGUARD] }));
    expect(one?.lists?.[0]?.lines[0]).toContain("1 Dunlending Rearguard in the staging area takes 1 more at the end of the encounter phase.");
    const plain = timeDial(galmod(5));
    expect(plain?.lists).toHaveLength(1);
    expect(plain?.foot).toBe("The players lose the game when the last time counter leaves Gálmód.");
  });

  it("303084:A:2 says the loss in the Defeat note, and only for that reason", () => {
    const t = galmod(1);
    expect(gapLossNote({ ...t.state, lost: true, lossReason: "The last time counter left Gálmód" })).toContain("The last time counter left Gálmód: the players lose the game.");
    expect(gapLossNote({ ...t.state, lost: true, lossReason: "Some other reason" })).toBeNull();
    expect(gapLossNote(t.state)).toBeNull();
  });

  it("303100:B:3 says Gálmód is captured on the Victory sheet, and only for a win of this scenario", () => {
    const t = galmod(3);
    expect(gapWinNote({ ...t.state, stageCleared: true })).toBe("Gálmód is free of encounters: he is captured and the players win the game.");
    expect(gapWinNote(t.state)).toBeNull();
    expect(gapWinNote({ ...t.state, stageCleared: true, lost: true })).toBeNull();
    const other = tableFromLayout("the-aldburg-plot", { stage: "301035", phase: "Quest" });
    expect(gapWinNote({ ...other.state, stageCleared: true })).toBeNull();
    expect(wonSheet({ ...t.state, stageCleared: true })).toMatchObject({ title: "Victory", note: expect.stringContaining("Gálmód is free of encounters: he is captured and the players win the game. The scenario is won.") });
  });
});

describe("the Escort's gate (303100:B:2) and the Frostbite pill (303097:B:1)", () => {
  const stage4 = (progress: number, layout: Layout = {}) => at({ stage: STAGE_4, progress, staging: [{ code: GALMOD, resources: 4 }, ESCORT, ...(layout.staging ?? [])], ...layout, ...(layout.staging ? { staging: [{ code: GALMOD, resources: 4 }, ESCORT, ...layout.staging] } : {}) });

  it("303100:B:2 shows the progress on stage 4B against 6 and warms while the Escort takes no damage", () => {
    const t = stage4(2);
    expect(gateDial(t)).toMatchObject({ label: "Escort", word: "2/6", value: 2, limit: 6, goal: true, limitWords: "6 progress on stage 4B before the Escort takes damage" });
    expect(gateDial(t)?.warn).toEqual({ level: "near", words: "Gálmód's Escort takes no damage until stage 4B holds 6 progress (2 now)." });
    const open = stage4(6);
    expect(gateDial(open)).toMatchObject({ word: "6/6", value: 6 });
    expect(gateDial(open)?.warn).toBeUndefined();
    expect(gateDial(open)?.note).toBe("Stage 4B holds 6 progress: Gálmód's Escort can take damage.");
    expect(gateDial(at({ stage: STAGE_1 }))).toBeUndefined();
  });

  it("303097:B:1 puts the Frostbite value of the stage in play on the stage card", () => {
    const one = at({ stage: STAGE_1 });
    expect(slotNumbers(one.state, one.ctx, idOf(one.state, STAGE_1)).under).toMatchObject({ text: "Frostbite 1", count: 1 });
    const four = stage4(0);
    expect(slotNumbers(four.state, four.ctx, idOf(four.state, STAGE_4)).under).toMatchObject({ text: "Frostbite 3", count: 3 });
    expect(detail(four, STAGE_4)).toBe("Frostbite 3: at the beginning of each round each player exhausts 3 ready characters they control.");
  });

  it("303088:A:1 shows the progress of each Snowbank against the points that explore it", () => {
    const t = at({ staging: [{ code: SNOWBANK, progress: 2 }, SNOWBANK] });
    const [first, second] = t.state.staging;
    expect(slotNumbers(t.state, t.ctx, first ?? "").under).toMatchObject({ text: "2/3" });
    expect(slotNumbers(t.state, t.ctx, second ?? "").under).toMatchObject({ text: "0/3" });
    // The pill is the Snowbank's progress, so the card wears no progress token beside it.
    expect(slotNumbers(t.state, t.ctx, first ?? "").under?.progress).toBe(true);
  });

  it("303088:A:1 hides the Snowbank pill on the active Snowbank, which wears the progress strip", () => {
    const t = at({ active: { code: SNOWBANK, progress: 2 } });
    expect(slotNumbers(t.state, t.ctx, t.state.activeLocation ?? "").under).toBeNull();
  });

  it("303097:B:1 gives the Frostbite pill its snowflake", () => {
    const t = stage4(0);
    expect(slotNumbers(t.state, t.ctx, idOf(t.state, STAGE_4)).under?.glyph).toBe("frost");
  });
});

describe("the previews (303084:A:2, 303085:A:2, 303088:A:1)", () => {
  it("303084:A:2 says what takes Gálmód's counters and that the Escort guards him", () => {
    const t = at({ stage: STAGE_4, staging: [{ code: GALMOD, resources: 4 }, ESCORT] });
    expect(detail(t, GALMOD)).toContain("4 time counters on Gálmód. 1 comes off at the end of each refresh phase.");
    const free = galmod(4);
    expect(detail(free, GALMOD)).not.toContain("guards him");
  });

  it("303085:A:2 says damage goes to the Snowbanks in the staging area first, and the gate while it holds", () => {
    const t = at({ stage: STAGE_4, progress: 1, staging: [{ code: GALMOD, resources: 4 }, ESCORT, SNOWBANK, SNOWBANK] });
    expect(detail(t, ESCORT)).toBe("Gálmód's Escort guards Gálmód, attacks each player in each combat phase and cannot leave the staging area unless it is destroyed. Damage to it goes to 2 Snowbanks in the staging area as progress first, 1 point at a time. It takes no damage until stage 4B holds 6 progress (1 now).");
    const bare = at({ stage: STAGE_4, progress: 6, staging: [{ code: GALMOD, resources: 4 }, ESCORT] });
    expect(detail(bare, ESCORT)).not.toContain("Snowbank");
    expect(detail(bare, ESCORT)).not.toContain("takes no damage");
  });

  it("303088:A:1 says where progress goes, and that a blank Snowbank lets it go on the quest", () => {
    const t = at({ staging: [SNOWBANK] });
    expect(detail(t, SNOWBANK)).toBe("0 of 3 progress. Progress that would go on the quest card or the active location goes on a Snowbank instead. It is explored at 3; the progress beyond is lost.");
  });

  it("303087:A:1 says a Rearguard in the staging area takes a counter off Gálmód", () => {
    expect(detail(galmod(4, { staging: [REARGUARD] }), REARGUARD)).toBe("At the end of the encounter phase, while it is in the staging area, it takes 1 time counter off Gálmód.");
  });
});

describe("the Attack on the Escort (303085:A:2, 303100:B:2)", () => {
  const sheetOfEscort = (layout: Layout, extra: readonly string[] = []) => {
    const t = tableFromLayout(ID, { stage: STAGE_4, phase: "PlayerAttacks", staging: [{ code: GALMOD, resources: 4 }, ESCORT, ...(layout.staging ?? [])], ...layout, ...(layout.staging ? { staging: [{ code: GALMOD, resources: 4 }, ESCORT, ...layout.staging] } : {}) }, { extra });
    const state = start(t.state).state;
    const sheet = sheetFor(state, t.ctx, legalIntents(state, t.ctx), names(t, state));
    const row = sheet?.kind === "pick" ? sheet.options.find((one) => one.id === idOf(state, ESCORT)) : undefined;
    return { t, state, sheet: row && "next" in row && row.next?.kind === "multi" ? row.next : undefined };
  };
  const caution = (layout: Layout) => sheetOfEscort(layout).sheet;
  it("303085:A:2 arms the Attack while a Snowbank is in the staging area and names the split with two", () => {
    expect(caution({ progress: 6, staging: [SNOWBANK] })?.caution).toBe("Tap again: the damage goes to the Snowbank as progress");
    const two = caution({ progress: 6, staging: [SNOWBANK, SNOWBANK] });
    expect(two?.caution).toBe("Tap again: the damage goes to the Snowbanks as progress");
    expect(two?.note).toContain("You choose the Snowbank for each point.");
    expect(two?.note).not.toContain("dealer");
  });

  it("303085:A:2 names the player who splits the damage in a game of two", () => {
    expect(caution({ progress: 6, seats: 2, staging: [SNOWBANK, SNOWBANK] })?.note).toContain("Player 1 chooses the Snowbank for each point.");
  });

  it("303100:B:2 arms the Attack while stage 4B holds fewer than 6 progress, and not once the Escort can take damage", () => {
    expect(caution({ progress: 3 })?.caution).toBe("Tap again: no damage until stage 4B has 6 progress (3 now)");
    expect(caution({ progress: 6 })?.caution).toBeUndefined();
  });

  // The warning is about the damage: the characters picked must exceed the Escort's Defense (the engine's attackStrength and modifiedStat).
  it("arms the Attack only while the characters picked deal damage", () => {
    const { t, state, sheet } = sheetOfEscort({ progress: 6, staging: [SNOWBANK] });
    if (!sheet?.cautionOver) throw new Error("no cautionOver");
    const heroes = sheet.options.map((one) => one.id);
    const total = heroes.reduce((sum, id) => sum + (sheet.cautionOver?.strengths[id] ?? 0), 0);
    expect(total).toBeGreaterThan(0);
    const primary = (defense: number) => dockFor({ ...sheet, cautionOver: { ...sheet.cautionOver, defense } } as typeof sheet, { key: sheet.key, ids: heroes, shares: [] }, { game: state, ctx: t.ctx, legal: legalIntents(state, t.ctx), names: names(t, state) }, { overlay: false, passLegal: false, surface: "table" }).primary;
    // The real Defense of the Escort is the engine's: the attackers either beat it or do not, and the sheet's own number decides.
    expect(primary(total - 1)).toMatchObject({ arm: true, armed: "Tap again: the damage goes to the Snowbank as progress" });
    expect(primary(total)?.arm).toBe(false);
    expect(sheet.cautionOver.defense).toBe(modifiedStat(state, state.cards[idOf(state, ESCORT)]!, "defense", t.ctx.cards));
  });

  // An attacker that ignores Defense (Mirkwood Runner alone, 02123:A:1): the Escort's Defense counts 0, so its whole Attack is progress and the Attack arms (countsDefense, the readout's own rule).
  it("arms the Attack for an attacker that ignores the Escort's Defense (the preview the readout also reads)", () => {
    const { t, state, sheet } = sheetOfEscort({ progress: 6, staging: [SNOWBANK], play: ["02123"] }, ["02123"]);
    if (!sheet?.cautionOver) throw new Error("no cautionOver");
    const runner = idOf(state, "02123");
    const strength = sheet.cautionOver.strengths[runner] ?? 0;
    expect(strength).toBeGreaterThan(0);
    expect(sheet.cautionOver.uncounted).toContain(runner);
    const primary = (ids: readonly string[]) => dockFor(sheet, { key: sheet.key, ids, shares: [] }, { game: state, ctx: t.ctx, legal: legalIntents(state, t.ctx), names: names(t, state) }, { overlay: false, passLegal: false, surface: "table" }).primary;
    expect(sheet.cautionOver.defense).toBeGreaterThanOrEqual(strength);
    expect(primary([runner])).toMatchObject({ arm: true, armed: "Tap again: the damage goes to the Snowbank as progress" });
  });

  it("reads the attack readout as the Snowbanks' progress when the attack exceeds Defense, not damage to the Escort", () => {
    expect(escortAttackReadout(2, false, 6, 3)).toBe("3 progress on the Snowbanks");
    expect(escortAttackReadout(1, false, 6, 1)).toBe("1 progress on the Snowbank");
    expect(escortAttackReadout(0, true, 2, 3)).toBe("No damage yet (2 of 6)");
    expect(escortAttackReadout(2, false, 6, 0)).toBeNull();
    expect(escortAttackReadout(0, false, 6, 3)).toBeNull();
  });
});

describe("the Frostbite and Snowbank sheets", () => {
  const opened = (t: Table, code: string, effectId: string) => {
    const effects = t.ctx.effects.filter((effect) => effect.cardCode === code && effect.id === effectId).map((effect) => ({ ...effect, condition: undefined }) as Effect);
    const pushed = pushCardEffects(t.state, "forced", idOf(t.state, code), t.state.firstPlayer, false, effects, t.ctx, []);
    return settle({ ...pushed, window: null, mode: "stopped" }, t.ctx, []);
  };

  it("303097:B:1 asks each player for the number still to exhaust, naming the player", () => {
    const t = at({ stage: "303098", phase: "Refresh", seats: 2, play: ["ally"] });
    const state = opened(t, "303098", "303098:forced:1");
    const sheet = sheetFor(state, t.ctx, legalIntents(state, t.ctx), names(t, state));
    expect(sheet).toMatchObject({ kind: "pick", verb: "Exhaust" });
    const note = sheet?.kind === "pick" ? sheet.note : "";
    expect(note).toContain("Frostbite: choose a ready character to exhaust (2 still to exhaust, this one included). Player 1 chooses.");
    expect(note).not.toContain("Frostbite 2.");
    // The rows show willpower and attack, as the other picks of a character do.
    const rows = sheet?.kind === "pick" ? sheet.options : [];
    expect(rows.length).toBeGreaterThan(0);
    for (const row of rows) expect(row.stats?.map((stat) => stat.icon)).toEqual(["willpower", "attack"]);
  });

  it("303088:A:1 asks the first player which Snowbank takes the progress of questing, with its number", () => {
    const t = at({ staging: [SNOWBANK, SNOWBANK], seats: 2 });
    const steps: never[] = [];
    const { state: asked } = snowbankRedirect(t.state, idOf(t.state, STAGE_1), 2, t.cards, steps);
    const state = settle({ ...asked, window: null, mode: "stopped" }, t.ctx, []);
    const sheet = sheetFor(state, t.ctx, legalIntents(state, t.ctx), names(t, state));
    expect(sheet).toMatchObject({ kind: "pick", verb: "Place" });
    expect(sheet?.kind === "pick" ? sheet.note : "").toContain("Place the 2 progress on one Snowbank. It is explored at 3; any more is lost. Player 1 chooses.");
  });
});

describe("what one intent changes", () => {
  it("303084:A:2 tells the counters that left or came on Gálmód, and the last one as none left", () => {
    const t = galmod(2);
    const id = idOf(t.state, GALMOD);
    const less = updateCard(t.state, id, { resources: 1 });
    expect(gapBeats(t.state, less, cardName(t, less), [])).toEqual([{ rank: 7, title: "Gálmód", tone: "bad", lines: ["1 time counter off: 1 left"] }]);
    const none = updateCard(t.state, id, { resources: 0 });
    expect(gapBeats(t.state, none, cardName(t, none), [])[0]?.lines).toEqual(["2 time counters off: none left"]);
    const more = updateCard(t.state, id, { resources: 3 });
    expect(gapBeats(t.state, more, cardName(t, more), [])[0]).toMatchObject({ tone: "good", lines: ["1 time counter added: 3 left"] });
    expect(gapBeats(t.state, t.state, cardName(t, t.state), [])).toEqual([]);
  });

  it("303087:A:1 and 303084:A:2 say what took the counter: a Dunlending Rearguard at the end of the encounter phase, or the refresh phase", () => {
    const t = galmod(4, { staging: [REARGUARD], phase: "Encounter" });
    const less = updateCard(t.state, idOf(t.state, GALMOD), { resources: 3 });
    expect(gapBeats(t.state, less, cardName(t, less), [])[0]?.lines).toEqual(["Dunlending Rearguard took 1 time counter: 3 left"]);
    // The refresh phase ends the round inside the intent that passed the last combat window: the round has gone up when the counter is gone.
    const refresh = galmod(4, { phase: "Combat" });
    const off = { ...updateCard(refresh.state, idOf(refresh.state, GALMOD), { resources: 3 }), round: refresh.state.round + 1 };
    expect(gapBeats(refresh.state, off, cardName(refresh, off), [])[0]?.lines).toEqual(["Refresh: 1 time counter off: 3 left"]);
    // The last counter of the refresh phase loses the game before the round turns: still the refresh.
    const last = galmod(1, { phase: "Combat" });
    const lost = { ...updateCard(last.state, idOf(last.state, GALMOD), { resources: 0 }), lost: true };
    expect(gapBeats(last.state, lost, cardName(last, lost), [])[0]?.lines).toEqual(["Refresh: 1 time counter off: none left"]);
  });

  // The banner reads the engine's own exhaust steps: nothing is told while the choice is open, and each Choose tells the character it exhausted, on the intent that did it.
  it("303098:B:1 names each character Frostbite exhausted on the intent that exhausted it, by playing the Choose intents", () => {
    const done = playedLayout(ID, { stage: STAGE_1, staging: [{ code: GALMOD, resources: 5 }], seats: 2 }, endRound, EFFECTS, true);
    const ctx = done.table.ctx;
    const named = (state: ScenarioState) => cardName(done.table, state);
    let run: Run = { state: done.run.state, steps: [] };
    expect(run.state.window?.kind).toBe("choose");
    const told: string[] = [];
    for (let guard = 0; guard < 4 && run.state.window?.kind === "choose"; guard += 1) {
      const before = run.state;
      run = send({ state: before, steps: [] }, { type: "Choose", optionId: run.state.window.options[0] ?? "" }, ctx);
      told.push(...gapBeats(before, run.state, named(run.state), run.steps).flatMap((group) => (group.title === "Frostbite" ? group.lines : [])));
    }
    // Frostbite 1: the second player's only character was exhausted with no choice, on the intent that opened the first player's question; the first player's pick is told on its own Choose.
    expect(told).toEqual(["Player 1 exhausted dh1"]);
    expect(gapBeats(done.run.state, done.run.state, named(done.run.state), done.run.steps).flatMap((group) => group.lines)).toEqual(["Player 2 exhausted dh3"]);
    expect(gapBeats(run.state, run.state, named(run.state), [])).toEqual([]);
  });

  it("is empty in any other scenario", () => {
    const other = tableFromLayout("the-aldburg-plot", { stage: "301035", phase: "Quest" });
    expect(gapBeats(other.state, { ...other.state, phase: "Resource" }, (id) => id, [])).toEqual([]);
  });
});
