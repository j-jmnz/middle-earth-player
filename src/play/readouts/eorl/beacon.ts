// Rules: rr.damage, hrd.current-quest, mec108.time-x (data/rules/entries.json); ledger lines 300059:A:1, 300059:A:2, 300070:A:1, 300070:A:2, 300070:B:1, 300070:B:2, 300088:B:2, 300089:B:1, 300089:B:2, 300089:B:4, 300090:B:4, 300037:A:2 (docs/scenarios/oaths-of-the-rohirrim/the-battle-for-the-beacon.md, Table).
// The pieces The Battle for the Beacon holds on the table: Erelas Beacon's damage against its hit points (2 and 3 for each player; a goal never, it warms toward the loss), the side quest that says who controls the beacon with its progress against the cap X
// (2 and 1 for each player), stage 2B's time counters, the Surprise Attack mark (the next enemy engaged, and the enemy it marked) and the quest result held back on stage 1B. The engine decided every number (`hitPoints`, `progressCeiling`, the stage's counters, the flags
// `nextEngagedMarked` and `returnsAfterAttack`); nothing here changes one. Empty in any other scenario. Pure, so a test reads it.
import { printedOf } from "../../../rules/core/printed.ts";
import { flagged, heldAmount, livingSeats } from "../../../rules/core/state.ts";
import type { ReduceContext, ScenarioState } from "../../../rules/engine/reduce.ts";
import { BEACON, BEACON_QUEST } from "../../../rules/families/eorl/beacon.ts";

import { cardsOf, type TableDial } from "../dials.ts";
import { beaconLimitWords, beaconLostWords, beaconNearWords, beaconWords, controlLimitWords, controlLoseNowWords, controlLoseRoundWords, controlWord, controlWords, stageHeldWords, SURPRISE_MARK, SURPRISE_NOTE, SURPRISE_SPEECH, SURPRISE_WORD, timeWords } from "./beacon-words.ts";

const SCENARIO = "the-battle-for-the-beacon";
const STAGE_1 = "300088";
const STAGE_2 = "300089";
const STAGE_3 = "300090";
// The Beacon's dial warns once this few hit points remain.
const LOW = 3;

/** Whether the game is The Battle for the Beacon: every piece below is empty in any other game. */
export const live = (game: ScenarioState): boolean => game.scenarioId === SCENARIO;

const currentStage = (game: ScenarioState) => (game.questStage ? game.cards[game.questStage] : undefined);

/** The Beacon's hit points: 2, plus 3 for each player (300059:A:2), the number its loss condition reads. */
const hitPointsOf = (game: ScenarioState): number => 2 + 3 * livingSeats(game).length;

/** The damage the Beacon still takes this round: 1 for each enemy in the staging area at the end of the combat phase (300059:A:1), while that phase is still to end, and stage 2B's 1 (2 with 3 or more players) at the end of the round (300089:B:2). */
function incomingDamage(game: ScenarioState, ctx: ReduceContext): number {
  const combatPending = game.phase !== "Refresh" && game.phase !== "End of round";
  const enemies = combatPending ? game.staging.filter((id) => printedOf(ctx.cards, game.cards[id]?.code ?? "").type === "enemy").length : 0;
  const stage = currentStage(game);
  const hilltop = stage?.code === STAGE_2 && stage.face === "B" ? (livingSeats(game).length >= 3 ? 2 : 1) : 0;
  return enemies + hilltop;
}

/** Whether the players control the beacon: the side quest shows Defend the Beacon (face B, 300070:B:1). */
const playersControl = (game: ScenarioState): boolean => cardsOf(game, BEACON_QUEST)[0]?.face === "B";

/** The words that say the players lose with the Dunlendings in control: at once on stage 2B, at the end of the round on stage 3B; null otherwise. */
function loseWords(game: ScenarioState): string | null {
  const stage = currentStage(game);
  if (stage?.face !== "B") return null;
  return stage.code === STAGE_2 ? controlLoseNowWords : stage.code === STAGE_3 ? controlLoseRoundWords : null;
}

/** The dials the pieces of The Battle for the Beacon hold now, in the order the top bar draws them: the Beacon's damage (it warms toward the loss), the control of the beacon with the side quest's progress against its cap, stage 2B's time counters and the Surprise Attack mark. */
export function beaconDials(game: ScenarioState, ctx: ReduceContext, nameOf: (code: string) => string): readonly TableDial[] {
  if (!live(game)) return [];
  const dials: TableDial[] = [];
  const beacon = cardsOf(game, BEACON)[0];
  const quest = cardsOf(game, BEACON_QUEST)[0];
  const players = quest?.face === "B";
  if (beacon) {
    const hitPoints = hitPointsOf(game);
    const incoming = incomingDamage(game, ctx);
    const left = hitPoints - beacon.damage;
    const warn =
      incoming > 0 && incoming >= left
        ? {
            level: "critical" as const,
            words: beaconLostWords(beacon.damage, hitPoints, incoming),
          }
        : left <= LOW
          ? {
              level: "near" as const,
              words: beaconNearWords(beacon.damage, hitPoints, incoming),
            }
          : null;
    dials.push({
      id: "beacon",
      testID: "beacon-damage",
      label: "Beacon",
      name: `Damage on ${nameOf(BEACON)}, ${hitPoints} hit points:`,
      value: beacon.damage,
      limit: hitPoints,
      warms: true,
      ...(warn ? { warn } : {}),
      limitWords: beaconLimitWords(hitPoints),
      cardId: beacon.id,
      note: beaconWords(beacon.damage, hitPoints, players),
    });
  }
  if (quest) {
    const limit = heldAmount(game, quest.id, "progressCeiling");
    const loses = loseWords(game);
    const fatal = !players && loses != null;
    dials.push({
      id: "control",
      testID: "beacon-control",
      label: "Control",
      name: `${nameOf(BEACON_QUEST)}, the ${players ? "players" : "Dunlendings"} control the beacon${limit > 0 ? `, ${quest.progress} of ${limit} progress` : ""}:`,
      value: quest.progress,
      word: controlWord(players),
      ...(limit > 0 ? { limit, limitWords: controlLimitWords(limit, players) } : {}),
      ...(players || fatal ? {} : { goal: true as const }),
      ...(fatal ? { warn: { level: "critical" as const, words: loses } } : {}),
      cardId: quest.id,
      note: controlWords(quest.progress, limit, players, loses),
    });
  }
  const stage = currentStage(game);
  if (stage?.code === STAGE_2 && stage.face === "B")
    dials.push({
      id: "time",
      testID: "beacon-time",
      label: "Time",
      name: `Time counters left on ${nameOf(stage.code)}:`,
      value: stage.resources,
      cardId: stage.id,
      note: timeWords(stage.resources, livingSeats(game).length >= 3 ? 2 : 1),
    });
  if (flagged(game, "table", "nextEngagedMarked"))
    dials.push({
      id: "surprise",
      testID: "beacon-surprise",
      label: "Surprise",
      name: "Surprise Attack, the next enemy engaged this round:",
      value: 1,
      word: SURPRISE_WORD,
      note: SURPRISE_NOTE,
    });
  return dials;
}

/** The pill on the enemy Surprise Attack marked: it takes no damage this round and returns to the staging area after its attack. Null for any other card and in any other scenario. */
export function surpriseMark(game: ScenarioState, cardId: string): { word: string; speech: string } | null {
  if (!live(game) || !flagged(game, cardId, "returnsAfterAttack")) return null;
  return { word: SURPRISE_MARK, speech: SURPRISE_SPEECH };
}

/** What the quest result line says on stage 1B while Reclaim the Beacon shows and the stage has the progress to be defeated, or null: the stage waits for the players to control the beacon. */
export function beaconHoldWords(game: ScenarioState, ctx: ReduceContext, margin: number): string | null {
  const stage = currentStage(game);
  if (!live(game) || stage?.code !== STAGE_1 || stage.face !== "B" || playersControl(game) || margin <= 0) return null;
  const points = printedOf(ctx.cards, STAGE_1).questPoints ?? 0;
  return stage.progress + margin >= points ? stageHeldWords(stage.progress + margin) : null;
}
