// Rules: rr.damage, hrd.current-quest, mec108.time-x (data/rules/entries.json); ledger lines 300059:A:1, 300059:A:2, 300063:A:1, 300070:A:1, 300070:A:2, 300070:B:1, 300070:B:2, 300088:B:2, 300089:B:1, 300089:B:2, 300089:B:4, 300090:B:4, 300037:A:2 (docs/scenarios/oaths-of-the-rohirrim/the-battle-for-the-beacon.md, Table).
// The pieces The Battle for the Beacon holds on the table: Erelas Beacon's damage against its hit points (a dial that warms toward the loss, with a panel), the side quest that says who controls the beacon with its progress against the cap X (a dial with a panel),
// stage 2B's time counters, the Surprise Attack mark (a mark on the first player's dial, and the pill on the enemy it marked) and the quest result held back on stage 1B. The engine decided every number (`hitPoints`, `progressCeiling`, the stage's counters, the flags
// `nextEngagedMarked` and `returnsAfterAttack`); nothing here changes one. Empty in any other scenario. Pure, so a test reads it.
import { modifiedStat } from "../../../rules/core/keywords.ts";
import { printedOf } from "../../../rules/core/printed.ts";
import { flagged, heldAmount, livingSeats } from "../../../rules/core/state.ts";
import type { ReduceContext, ScenarioState } from "../../../rules/engine/reduce.ts";
import { BEACON, BEACON_QUEST, STAGE_1, STAGE_2, STAGE_3 } from "../../../rules/families/eorl/beacon.ts";

import { cardsOf, type TableDial } from "../dials.ts";
import { progressOnStage } from "../objective.ts";
import type { HandMark } from "../isengard.ts";
import { beaconDiscWords, beaconFoot, beaconLimitWords, beaconLines, beaconLostWords, beaconNearWords, controlCaption, controlDiscWords, controlLimitWords, controlLines, controlLoseNowWords, controlLoseRoundWords, controlMeaning, DEFEND, dueWords, KEEP_HELD, RECLAIM, stageHeldWords, SURPRISE_LABEL, SURPRISE_MARK, SURPRISE_NOTE, SURPRISE_SPEECH, timeWords } from "./beacon-words.ts";

const SCENARIO = "the-battle-for-the-beacon";
const BARRICADE = "300063";
// The Beacon's dial warns near once this many hit points or fewer would remain after the damage due this round.
const LOW = 3;

/** Whether the game is The Battle for the Beacon: every piece below is empty in any other game. */
export const live = (game: ScenarioState): boolean => game.scenarioId === SCENARIO;

const currentStage = (game: ScenarioState) => (game.questStage ? game.cards[game.questStage] : undefined);

/** The stage the players are at when it shows its B side (the side with the beacon's lines), or null. */
export function stageOf(game: ScenarioState): "1" | "2" | "3" | null {
  const stage = currentStage(game);
  if (stage?.face !== "B") return null;
  return stage.code === STAGE_1 ? "1" : stage.code === STAGE_2 ? "2" : stage.code === STAGE_3 ? "3" : null;
}

/** The damage the Beacon still takes this round, by source: 1 for each enemy in the staging area (300059:A:1) and 1 for each Wooden Barricade there (300063:A:1) at the end of the combat phase, while that phase is still to end, and stage 2B's 1 (2 with 3 or more players) at the end of the round (300089:B:2). */
function incomingDamage(game: ScenarioState, ctx: ReduceContext): { enemies: number; barricades: number; hilltop: number } {
  const combatPending = game.phase !== "Refresh" && game.phase !== "End of round";
  const staged = combatPending ? game.staging.map((id) => game.cards[id]?.code ?? "") : [];
  const enemies = staged.filter((code) => printedOf(ctx.cards, code).type === "enemy").length;
  const barricades = staged.filter((code) => code === BARRICADE).length;
  const hilltop = stageOf(game) === "2" ? (livingSeats(game).length >= 3 ? 2 : 1) : 0;
  return { enemies, barricades, hilltop };
}

/** The name of the side of the side quest that shows, from the printed card: its front title, or the title its back prints. */
const sideName = (ctx: ReduceContext, players: boolean): string => (players ? (printedOf(ctx.cards, BEACON_QUEST).back?.name ?? DEFEND) : printedOf(ctx.cards, BEACON_QUEST).name || RECLAIM);

/** Whether the players control the beacon: the side quest shows Defend the Beacon (face B, 300070:B:1). */
const playersControl = (game: ScenarioState): boolean => cardsOf(game, BEACON_QUEST)[0]?.face === "B";

/** The warning on the Control dial while the Dunlendings control the beacon on stage 2B (lost at once) or 3B (lost at the end of the round); null otherwise. */
function loseWords(game: ScenarioState): string | null {
  const stage = stageOf(game);
  return stage === "2" ? controlLoseNowWords : stage === "3" ? controlLoseRoundWords : null;
}

/** The dials the pieces of The Battle for the Beacon hold now, in the order the top bar draws them: the Beacon's damage (it warms toward the loss), the control of the beacon with the side quest's progress against its cap, and stage 2B's time counters. The Surprise Attack mark is on the first player's dial (`beaconHands`). */
export function beaconDials(game: ScenarioState, ctx: ReduceContext, nameOf: (code: string) => string): readonly TableDial[] {
  if (!live(game)) return [];
  const dials: TableDial[] = [];
  const beacon = cardsOf(game, BEACON)[0];
  const quest = cardsOf(game, BEACON_QUEST)[0];
  const players = quest?.face === "B";
  const stage = stageOf(game);
  if (beacon) {
    const hitPoints = modifiedStat(game, beacon, "hitPoints", ctx.cards);
    const due = incomingDamage(game, ctx);
    const incoming = due.enemies + due.barricades + due.hilltop;
    const left = hitPoints - beacon.damage;
    // Defend the Beacon cancels damage only while it shows with progress to remove (300070:B:3).
    const cancellable = players && (quest?.progress ?? 0) > 0;
    const warn = incoming > 0 && incoming >= left ? { level: "critical" as const, words: beaconLostWords(beacon.damage, hitPoints, incoming, cancellable) } : left - incoming <= LOW ? { level: "near" as const, words: beaconNearWords(beacon.damage, hitPoints, incoming) } : null;
    const lines = beaconLines(beacon.damage, hitPoints, dueWords(due.enemies, due.barricades, due.hilltop), players);
    dials.push({
      id: "beacon",
      testID: "beacon-damage",
      label: "Beacon",
      name: `${nameOf(BEACON)} damage`,
      value: beacon.damage,
      limit: hitPoints,
      warms: true,
      word: beaconDiscWords(beacon.damage, hitPoints),
      ...(warn ? { warn } : {}),
      limitWords: beaconLimitWords(hitPoints),
      note: lines.join(" "),
      lists: [{ heading: nameOf(BEACON), lines }, ...(flagged(game, "table", "nextEngagedMarked") ? [{ heading: "Surprise Attack", lines: [SURPRISE_NOTE] }] : [])],
      said: `${lines.join(". ")}.`,
      foot: [controlMeaning(stage, players), beaconFoot(hitPoints)].filter((part) => part != null).join(" "),
    });
  }
  if (quest) {
    const limit = heldAmount(game, quest.id, "progressCeiling");
    const side = sideName(ctx, players);
    const meaning = controlMeaning(stage, players);
    // Only the Dunlendings' hold loses the game (300089:B:4, 300090:B:4): with Defend the Beacon showing there is nothing to lose, and on stage 3B the players win at the end of the round.
    const loses = players ? null : loseWords(game);
    const lines = controlLines(side, quest.progress, limit, players, meaning);
    dials.push({
      id: "control",
      testID: "beacon-control",
      label: controlCaption(players),
      name: `${side}, the ${players ? "players" : "Dunlendings"} control the beacon${limit > 0 ? `, ${quest.progress} of ${limit} progress` : ""}`,
      value: quest.progress,
      word: limit > 0 ? controlDiscWords(quest.progress, limit) : undefined,
      ...(limit > 0 ? { limit, limitWords: controlLimitWords(limit, players) } : {}),
      ...(players || loses != null ? {} : { goal: true as const }),
      ...(loses != null ? { warn: { level: "critical" as const, words: loses } } : {}),
      note: lines.join(" "),
      lists: [{ heading: side, lines }],
      said: `${lines.join(". ")}.`,
      ...(meaning ? { foot: meaning } : {}),
    });
  }
  const current = currentStage(game);
  if (current?.code === STAGE_2 && current.face === "B")
    dials.push({
      id: "time",
      testID: "beacon-time",
      label: "Time",
      name: `Time counters left on ${nameOf(current.code)}:`,
      value: current.resources,
      cardId: current.id,
      note: timeWords(current.resources, livingSeats(game).length >= 3 ? 2 : 1),
    });
  return dials;
}

/** The Surprise Attack mark: a mark on the first player's dial while the table holds the mark for the next enemy engaged this round (a fourth dial would not fit the bar on a small screen). Empty in any other scenario. */
export function beaconHands(game: ScenarioState): readonly HandMark[] {
  if (!live(game) || !flagged(game, "table", "nextEngagedMarked")) return [];
  const seat = game.firstPlayer;
  return [{ seat, label: game.seatCount > 1 ? `P${seat + 1} \u00b7 ${SURPRISE_LABEL}` : `Threat \u00b7 ${SURPRISE_LABEL}`, short: game.seatCount > 1 ? `P${seat + 1} \u00b7 ${SURPRISE_LABEL}` : SURPRISE_LABEL, note: SURPRISE_NOTE, panel: SURPRISE_NOTE }];
}

/** The pill on the enemy Surprise Attack marked: it takes no damage this round and returns to the staging area after its attack. Null for any other card and in any other scenario. */
export function surpriseMark(game: ScenarioState, cardId: string): { word: string; speech: string } | null {
  if (!live(game) || !flagged(game, cardId, "returnsAfterAttack")) return null;
  return { word: SURPRISE_MARK, speech: SURPRISE_SPEECH };
}

/** The line in the preview of the enemy Surprise Attack marked: no damage this round, back to the staging area after its attack. Null for any other card. */
export const beaconDetail = (game: ScenarioState, cardId: string): string | null => (live(game) && flagged(game, cardId, "returnsAfterAttack") ? `${SURPRISE_SPEECH}.` : null);

/** What the first player's choice of the current quest says of keeping stage 1B while Reclaim the Beacon shows (300088:B:2): it cannot be defeated. Null on any other stage, with Defend the Beacon showing and in any other scenario. */
export const beaconKeepWords = (game: ScenarioState): string | null => (live(game) && currentStage(game)?.code === STAGE_1 && stageOf(game) === "1" && !playersControl(game) ? KEEP_HELD : null);

/** What the quest result line says on stage 1B while Reclaim the Beacon shows and the stage has the progress to be defeated, or null: the stage waits for the players to control the beacon. */
export function beaconHoldWords(game: ScenarioState, ctx: ReduceContext, margin: number): string | null {
  const stage = currentStage(game);
  if (!live(game) || stage?.code !== STAGE_1 || stage.face !== "B" || playersControl(game) || margin <= 0) return null;
  const points = printedOf(ctx.cards, STAGE_1).questPoints ?? 0;
  const total = progressOnStage(game, ctx, stage, margin);
  return total >= points ? stageHeldWords(total) : null;
}
