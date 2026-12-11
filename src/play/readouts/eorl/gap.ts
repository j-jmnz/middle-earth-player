// Rules: alep.frostbite, mec108.time-x, rr.replacement-effects, rr.guarded, rr.winning-the-game (data/rules/entries.json); ledger lines 303084:A:2, 303085:A:1, 303085:A:2, 303087:A:1, 303088:A:1, 303097:B:1 to 303100:B:1, 303100:B:2, 303100:B:3 (docs/scenarios/oaths-of-the-rohirrim/the-gap-of-rohan.md, Table).
// The pieces The Gap of Rohan holds on the table: Gálmód's Time dial, the Escort's gate dial on stage 4B, the Frostbite pill of the stage, the progress pill of each Snowbank, the previews of Gálmód, the Escort and a Snowbank, the armed Attack button against the Escort, the beat of
// the time counters and the Defeat note. The engine decided every number (`timeOf`, `frostbiteOf`, `stagedSnowbanks`, the `cannotTakeDamage` flag, `freeOfEncounters`); nothing here changes one. Empty in any other scenario. Pure, so a test reads it.
import { inPlay, flagged, type ScenarioState } from "../../../rules/core/state.ts";
import type { EngineStep } from "../../../rules/core/intents.ts";
import type { ReduceContext } from "../../../rules/engine/reduce.ts";
import { timeOf } from "../../../rules/families/angmar/time.ts";
import { frostbiteOf } from "../../../rules/families/eorl/gap/frostbite.ts";
import { stagedSnowbanks } from "../../../rules/families/eorl/gap/snowbank.ts";
import { freeOfEncounters } from "../../../rules/families/objectives/free.ts";
import { textBlank } from "../../../rules/families/attachments/hold.ts";
import { progressRoom } from "../../../rules/families/south/locations.ts";

import type { TableDial } from "../dials.ts";
import { ESCORT_GATE, GATE_LABEL, GATE_TITLE, TIME_CRITICAL, TIME_LABEL, TIME_NEAR, TIME_TITLE, escortAttackCaution, escortAttackNote, escortAttackReadout, escortDetail, frostbiteLine, frostbitePill, galmodDetail, gateDiscWords, gateLimitWords, gateNearWords, gateWords, attachedLine, frostbiteLineOf, snowbankDetail, snowbankPill, timeBeat, timeDiscWords, timeLimitWords, timeLines, timeLossFoot, timeLossNote, timeWinNote, timeNote, timeWarning } from "./gap-words.ts";

const SCENARIO = "the-gap-of-rohan";
export const GALMOD = "303084";
export const ESCORT = "303085";
export const REARGUARD = "303087";
export const SNOWBANK = "303088";
const STAGE_4 = "303100";
// The stages that print Frostbite (303097 to 303100); the value is the engine's (`frostbiteOf`).
const STAGES = new Set(["303097", "303098", "303099", STAGE_4]);
// The reason the engine records when Gálmód's last time counter leaves (303084:A:2).
const LOSS_REASON = "The last time counter left Gálmód";

/** Whether the game is The Gap of Rohan: every piece below is empty in any other game. */
export const live = (game: ScenarioState): boolean => game.scenarioId === SCENARIO;

/** The Dunlending Rearguards in the staging area. */
const rearguardsIn = (game: ScenarioState) => game.staging.filter((id) => game.cards[id]?.code === REARGUARD).length;

const inPlayOf = (game: ScenarioState, code: string) => Object.values(game.cards).filter((card) => card.code === code && inPlay(card.zone));
const stageOf = (game: ScenarioState) => (game.questStage ? game.cards[game.questStage] : undefined);

/** Gálmód's own Time dial. The generic Time dial of the angmar readouts skips him (angmar.ts), so this one is the only one. */
export function gapDials(game: ScenarioState, ctx: ReduceContext, nameOf: (code: string) => string): readonly TableDial[] {
  if (!live(game)) return [];
  const dials: TableDial[] = [];
  const galmod = inPlayOf(game, GALMOD)[0];
  if (galmod) {
    const counters = galmod.resources;
    const rearguards = rearguardsIn(game);
    // A Rearguard in the staging area takes one at the end of the encounter phase, before the refresh phase: with no more counters than Rearguards the loss comes at that moment.
    const sooner = rearguards > 0 && counters <= rearguards;
    const level = counters <= TIME_CRITICAL || sooner ? ("critical" as const) : counters <= TIME_NEAR ? ("near" as const) : null;
    const words = timeWarning(counters, rearguards, sooner);
    dials.push({
      id: "time",
      testID: "gap-time",
      label: TIME_LABEL,
      name: `Time counters left on ${nameOf(GALMOD)}:`,
      title: TIME_TITLE,
      value: counters,
      limit: Math.max(timeOf(ctx, GALMOD) ?? counters, counters, 1),
      word: timeDiscWords(counters),
      limitWords: timeLimitWords(timeOf(ctx, GALMOD) ?? counters),
      ...(level ? { warn: { level, words } } : {}),
      note: `${timeNote(counters, rearguards)}${level ? ` ${words}` : ""}`,
      // A tap opens the panel with the warning, as the Steeds dial does; Gálmód's card is one tap away on the table.
      lists: [{ heading: "Time counters", lines: timeLines(counters, rearguards) }, ...(level ? [{ heading: "Warning", lines: [words] }] : [])],
      said: `${timeLines(counters, rearguards).join(" ")}${level ? ` ${words}` : ""}`,
      ...(level ? {} : { foot: timeLossFoot }),
    });
  }
  const stage = stageOf(game);
  const escort = inPlayOf(game, ESCORT)[0];
  if (stage?.code === STAGE_4 && escort) {
    const noDamage = flagged(game, escort.id, "cannotTakeDamage");
    dials.push({
      id: "gate",
      testID: "gap-gate",
      label: GATE_LABEL,
      name: "Progress tokens on stage 4B:",
      title: GATE_TITLE,
      value: Math.min(stage.progress, ESCORT_GATE),
      limit: ESCORT_GATE,
      goal: true,
      word: gateDiscWords(stage.progress),
      limitWords: gateLimitWords,
      ...(noDamage ? { warn: { level: "near" as const, words: gateNearWords(stage.progress) } } : {}),
      note: gateWords(stage.progress, noDamage),
      cardId: escort.id,
    });
  }
  return dials;
}

/** The pill on a card: "Frostbite N" on the main quest stage, "N/3" on a Snowbank (progress against the points that explore it). Null for any other card and game. */
export function gapMark(game: ScenarioState, ctx: ReduceContext, cardId: string): { text: string; loses: false; speech: string; count?: number; glyph?: "frost"; progress?: true } | null {
  const card = game.cards[cardId];
  if (!live(game) || !card || !inPlay(card.zone)) return null;
  if (cardId === game.questStage && STAGES.has(card.code)) {
    const value = frostbiteOf(game, ctx);
    return value > 0 ? frostbitePill(value) : null;
  }
  // An active Snowbank wears the progress strip and its token, which say the progress: no pill (docs/design-system-table.md, The Gap of Rohan's table pieces).
  if (card.code === SNOWBANK) return cardId === game.activeLocation || cardId === game.secondActiveLocation ? null : snowbankPill(card.progress, card.progress + progressRoom(game, cardId, ctx.cards));
  return null;
}

/** The line of a preview: the stage's Frostbite, Gálmód's counters, the Escort's guard and damage rule, a Snowbank's progress rule, a Rearguard's removal. Null for any other card and game. */
export function gapDetail(game: ScenarioState, ctx: ReduceContext, cardId: string): string | null {
  const card = game.cards[cardId];
  if (!card || !live(game) || !inPlay(card.zone)) return null;
  const rearguards = rearguardsIn(game);
  if (card.code === GALMOD) return galmodDetail(card.resources, rearguards, !freeOfEncounters(game, cardId));
  if (card.code === ESCORT) return escortDetail(stagedSnowbanks(game, ctx.cards).length, flagged(game, cardId, "cannotTakeDamage"), stageOf(game)?.progress ?? 0);
  if (card.code === SNOWBANK) return snowbankDetail(card.progress, card.progress + progressRoom(game, cardId, ctx.cards), cardId === game.activeLocation || cardId === game.secondActiveLocation, textBlank(game, cardId, ctx.cards));
  if (card.code === REARGUARD && card.zone === "staging") return "At the end of the encounter phase, while it is in the staging area, it takes 1 time counter off Gálmód.";
  if (cardId === game.questStage && STAGES.has(card.code)) return frostbiteLine(frostbiteOf(game, ctx));
  return null;
}

/** The armed line of the Attack button on the Escort while the attack's damage does not reach it, or null. The engine's tests: a Snowbank in the staging area, and the Escort's `cannotTakeDamage` flag. */
export function escortAttackWarning(game: ScenarioState, ctx: ReduceContext, enemyId: string): string | null {
  const enemy = game.cards[enemyId];
  if (!live(game) || enemy?.code !== ESCORT) return null;
  return escortAttackCaution(stagedSnowbanks(game, ctx.cards).length, flagged(game, enemyId, "cannotTakeDamage"), stageOf(game)?.progress ?? 0);
}

/** The result line of the attack readout against the Escort for an attack that deals `damage`: the progress on the Snowbanks, or no damage yet. Null for any other enemy, no damage, and when the damage lands as usual. */
export function escortAttackResult(game: ScenarioState, ctx: ReduceContext, enemyId: string, damage: number): string | null {
  const enemy = game.cards[enemyId];
  if (!live(game) || enemy?.code !== ESCORT) return null;
  return escortAttackReadout(stagedSnowbanks(game, ctx.cards).length, flagged(game, enemyId, "cannotTakeDamage"), stageOf(game)?.progress ?? 0, damage);
}

/** The note of the attackers sheet against the Escort, or null. */
export function escortSheetNote(game: ScenarioState, ctx: ReduceContext, enemyId: string): string | null {
  const enemy = game.cards[enemyId];
  if (!live(game) || enemy?.code !== ESCORT) return null;
  return escortAttackNote(stagedSnowbanks(game, ctx.cards).length, flagged(game, enemyId, "cannotTakeDamage"), stageOf(game)?.progress ?? 0, game.seatCount, game.activeSeat);
}

/** The Defeat note when Gálmód's last time counter left (303084:A:2). Null for any other loss and game. */
export function gapLossNote(game: ScenarioState): string | null {
  return live(game) && game.lost && game.lossReason === LOSS_REASON ? timeLossNote : null;
}

/** The line the Victory sheet adds: Gálmód was freed of the Escort and captured (303100:B:3). Null for any other win and game. */
export function gapWinNote(game: ScenarioState): string | null {
  return live(game) && game.stageCleared && !game.lost ? timeWinNote : null;
}

/**
 * The groups one intent tells that no engine step does (rank 7): the time counters that came on or off Gálmód, the characters Frostbite exhausted (the engine's `exhaust` steps, one line a seat, on the intent that exhausted them), and a card found and attached to the main quest (Unnatural Cold, 303099:A:1). None in any other game.
 */
export function gapBeats(before: ScenarioState, after: ScenarioState, nameOf: (cardId: string) => string, steps: readonly EngineStep[]): readonly { rank: number; title: string; tone: "good" | "bad" | "plain"; lines: readonly string[] }[] {
  if (!live(after)) return [];
  const groups: { rank: number; title: string; tone: "good" | "bad" | "plain"; lines: readonly string[] }[] = [];
  const was = Object.values(before.cards).find((card) => card.code === GALMOD);
  const now = Object.values(after.cards).find((card) => card.code === GALMOD);
  if (was && now && was.resources !== now.resources) {
    // What took them: the refresh phase passed inside the intent (one counter comes off at its end), or the Rearguards in the staging area when the encounter phase ended (303087:A:1, 303084:A:2).
    const rearguards = rearguardsIn(before);
    // A game lost on the last counter stops before the round turns, so the loss counts as the refresh unless the Rearguards took it.
    const refreshed = after.round > before.round || before.phase === "Refresh" || (after.lost && before.phase !== "Encounter");
    const cause = refreshed && was.resources - now.resources === 1 ? { kind: "refresh" as const } : !refreshed && before.phase === "Encounter" && rearguards > 0 ? { kind: "rearguard" as const, count: rearguards } : { kind: "other" as const };
    const beat = timeBeat(was.resources, now.resources, cause);
    groups.push({ rank: 7, title: nameOf(now.id), tone: beat.tone, lines: [beat.line] });
  }
  // The characters the engine's own `exhaust` steps name (ExhaustCharacters: Frostbite), by seat: a character kept exhausted by a cannotReady effect is never told here.
  const exhausted = steps.flatMap((step) => (step.kind === "exhaust" ? [step] : []));
  const lines = [...new Set(exhausted.map((step) => step.seat))].sort().map((seat) => frostbiteLineOf(after.seatCount, seat, exhausted.filter((step) => step.seat === seat).map((step) => nameOf(step.cardId))));
  if (lines.length > 0) groups.push({ rank: 7, title: "Frostbite", tone: "bad", lines });
  const quest = after.questStage;
  const found = quest ? Object.values(after.cards).filter((card) => card.zone === "attached" && card.host === quest && before.cards[card.id]?.host !== quest) : [];
  if (found.length > 0) groups.push({ rank: 7, title: "Attached to the quest", tone: "bad", lines: found.map((card) => attachedLine(nameOf(card.id))) });
  return groups;
}
