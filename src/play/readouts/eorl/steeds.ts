// Rules: alep.steeds, alep.wild-steeds, alep.capturing-steeds, rr.winning-the-game (data/rules/entries.json); ledger lines 302052:A:1, 302052:A:2, 302053:A:1, 302053:A:2, 302055:A:2, 302070:B:1, 302070:B:3 (docs/scenarios/oaths-of-the-rohirrim/fire-on-the-eastemnet.md, Table).
// The pieces Fire on the Eastemnet holds on the table: the Steeds dial (Wild Steeds against Captured Steeds, who is ahead, and the verdict stage 3B reads), Morgahk's gate on stage 3B, the pill and the preview of every card that holds steeds, the banner of a steed move or a capture, and the Defeat and Victory
// notes. The engine decided every number (`steedsOn`, the stage's progress, the `cannotLeaveStaging` mark); nothing here changes one. Empty in any other scenario. Pure, so a test reads it.
import { inPlay, type CardInstance, type ScenarioState } from "../../../rules/core/state.ts";
import { cannotLeaveStaging } from "../../../rules/core/staging-bar.ts";
import { printedOf } from "../../../rules/core/printed.ts";
import type { ReduceContext } from "../../../rules/engine/reduce.ts";
import { CAPTURED_STEEDS, WILD_STEEDS, steedsCard, steedsOn } from "../../../rules/families/eorl/steeds.ts";
import { VERDICT_LOSS, morgahkFallVerdict } from "../../../rules/families/eorl/steeds-verdict.ts";

import type { TableDial } from "../dials.ts";
import { GATE_LABEL, GATE_NEED, STEEDS_TITLE, capturedLead, capturedWords, gateDiscWords, morgahkAttackCaution, steedsLead, fewWildWords, gateLimitWords, gatePreview, gateWords, holderWords, movedWords, noWildWords, placedWords, shoresVictoryWords, steedsDiscWords, steedsLimitWords, steedsLines, steedsPill, verdictLossNote, verdictWinNote, verdictWords, wildWords } from "./steeds-words.ts";

const SCENARIO = "fire-on-the-eastemnet";
const STAGE_3 = "302070";
const MORGAHK = "302054";
const SHORES = "302055";
// The steeds of Wild Steeds at which the dial warms: the players lose at the end of the round with none (302052:A:2).
const FEW = 2;

/** Whether the game is Fire on the Eastemnet: every piece below is empty in any other game. */
export const live = (game: ScenarioState): boolean => game.scenarioId === SCENARIO;

/** The cards in play that hold steeds, with the number each holds. */
function holders(game: ScenarioState): readonly { card: CardInstance; count: number }[] {
  const seen = new Set<string>();
  const found: { card: CardInstance; count: number }[] = [];
  for (const modifier of game.modifiers) {
    if (modifier.stat !== "steeds" || seen.has(modifier.instanceId)) continue;
    seen.add(modifier.instanceId);
    const card = game.cards[modifier.instanceId];
    const count = card ? steedsOn(game, card.id) : 0;
    if (card && count > 0 && inPlay(card.zone)) found.push({ card, count });
  }
  return found;
}

const counts = (game: ScenarioState): { wild: number; captured: number } | null => {
  const wild = steedsCard(game, WILD_STEEDS);
  const captured = steedsCard(game, CAPTURED_STEEDS);
  if (wild == null || captured == null) return null;
  return { wild: steedsOn(game, wild), captured: steedsOn(game, captured) };
};

const WHERE: Readonly<Record<string, string>> = { staging: "in the staging area", engaged: "engaged", activeLocation: "the active location", secondActiveLocation: "the second active location", questStage: "the quest stage" };

const stageOf = (game: ScenarioState) => (game.questStage ? game.cards[game.questStage] : undefined);
const onStage3B = (game: ScenarioState): boolean => stageOf(game)?.code === STAGE_3 && stageOf(game)?.face === "B";
const morgahkIn = (game: ScenarioState): CardInstance | undefined => Object.values(game.cards).find((card) => card.code === MORGAHK && inPlay(card.zone));

/** The dials of the game now: the Steeds dial once Wild Steeds and Captured Steeds are in play, and Morgahk's gate on stage 3B while he is held in the staging area. */
export function steedsDials(game: ScenarioState, ctx: ReduceContext, nameOf: (code: string) => string): readonly TableDial[] {
  if (!live(game)) return [];
  const now = counts(game);
  if (!now) return [];
  const { wild, captured } = now;
  const fall = onStage3B(game) ? morgahkFallVerdict(game, ctx) : null;
  const verdict = fall ? verdictWords(wild, captured, fall) : null;
  // The players lose when Morgahk is destroyed with Wild Steeds not ahead (302070:B:3), and the optional Response of Shores of Anduin does not win it: the dial warms on stage 3B while that is so or the Response alone wins it, the verdict its words.
  const loses = verdict != null && fall !== "win";
  const warning = wild <= 0 ? { level: "critical" as const, words: noWildWords } : wild <= FEW ? { level: "near" as const, words: fewWildWords(wild) } : loses ? { level: "near" as const, words: verdict } : null;
  // The verdict stands once: as the warning when it is one, else at the panel's foot.
  const lines = [...steedsLines(wild, captured), ...(warning ? [warning.words] : []), ...(verdict && warning?.words !== verdict ? [verdict] : [])];
  const dials: TableDial[] = [
    {
      id: "steeds",
      testID: "steeds-wild",
      label: "Wild/Capt",
      name: "Steeds on Wild Steeds and on Captured Steeds:",
      title: STEEDS_TITLE,
      value: wild,
      limit: Math.max(wild + captured, 1),
      word: steedsDiscWords(wild, captured),
      limitWords: steedsLimitWords(wild + captured),
      ...(warning ? { warn: warning } : {}),
      note: `${lines.join(". ")}.`,
      ...(verdict ? { foot: verdict } : {}),
      lists: [
        { heading: "Count", lines: [steedsLead(wild, captured)] },
        ...(warning && warning.words !== verdict ? [{ heading: "Warning", lines: [warning.words] }] : []),
        ...holders(game).filter((one) => one.card.code !== WILD_STEEDS && one.card.code !== CAPTURED_STEEDS).map((one) => ({ heading: nameOf(one.card.code), lines: [`${one.count} ${one.count === 1 ? "steed" : "steeds"}${WHERE[one.card.zone] ? `, ${WHERE[one.card.zone]}` : ""}`] })),
      ],
      said: `${lines.join(". ")}.`,
    },
  ];
  const stage = stageOf(game);
  if (onStage3B(game) && stage && morgahkIn(game) && cannotLeaveStaging(game, morgahkIn(game)?.id ?? "")) {
    dials.push({ id: "gate", testID: "steeds-gate", label: GATE_LABEL, word: gateDiscWords(stage.progress), name: "Progress tokens on the quest stage:", value: stage.progress, limit: GATE_NEED, goal: true, limitWords: gateLimitWords, note: `${gateWords(stage.progress)}.` });
  }
  return dials;
}

/** The pill on a card that holds steeds ("3 steeds"), or null. Wild Steeds and Captured Steeds wear it too, "0 steeds" included: it is their count. */
export function steedsMark(game: ScenarioState, cardId: string): ReturnType<typeof steedsPill> | null {
  const card = game.cards[cardId];
  if (!live(game) || !card || !inPlay(card.zone)) return null;
  const count = steedsOn(game, cardId);
  // The two objective cards wear their count at 0 too; Wild Steeds' turns red there, as the Havens Burn pill does when one more card loses (302052:A:2).
  const objective = card.code === WILD_STEEDS || card.code === CAPTURED_STEEDS;
  return count > 0 || objective ? steedsPill(count, card.code === WILD_STEEDS && count === 0) : null;
}

/** The armed line of the Attack button on Morgahk while destroying him loses the game (302070:B:3: Wild Steeds not ahead, unless the optional Response of Shores of Anduin wins it, which the line says). Null for any other enemy, stage and game. */
export function morgahkAttackWarning(game: ScenarioState, ctx: ReduceContext, enemyId: string): string | null {
  if (!live(game) || !onStage3B(game) || game.cards[enemyId]?.code !== MORGAHK || counts(game) == null) return null;
  const fall = morgahkFallVerdict(game, ctx);
  return fall === "win" ? null : morgahkAttackCaution(fall);
}

/** The line of a preview: what a holder does with its steeds, the two objective cards' counts, Shores of Anduin in the victory display and Morgahk's gate. Null for any other card and game. */
export function steedsDetail(game: ScenarioState, ctx: ReduceContext, cardId: string): string | null {
  const card = game.cards[cardId];
  if (!card || !live(game)) return null;
  if (card.code === WILD_STEEDS && inPlay(card.zone)) return wildWords(steedsOn(game, cardId));
  if (card.code === CAPTURED_STEEDS && inPlay(card.zone)) return capturedWords(steedsOn(game, cardId));
  if (card.code === SHORES && card.zone === "victory") return shoresVictoryWords;
  if (card.code === MORGAHK && inPlay(card.zone) && cannotLeaveStaging(game, cardId)) return gatePreview(stageOf(game)?.progress ?? 0);
  const count = inPlay(card.zone) ? steedsOn(game, cardId) : 0;
  if (count <= 0) return null;
  const type = printedOf(ctx.cards, card.code).type;
  return holderWords(count, type === "enemy" ? "enemy" : type === "location" ? "location" : "stage");
}

/** The Defeat note when stage 3B read the count and the players lost (302070:B:3): the two counts. Null for any other loss and game. */
export function steedsLossNote(game: ScenarioState): string | null {
  const now = live(game) && game.lost && game.lossReason === VERDICT_LOSS ? counts(game) : null;
  return now ? verdictLossNote(now.wild, now.captured) : null;
}

/** The line the Victory sheet adds: the two counts the verdict read. Null for any other game. */
export function steedsWinNote(game: ScenarioState): string | null {
  const now = live(game) && game.stageCleared ? counts(game) : null;
  return now ? verdictWinNote(now.wild, now.captured) : null;
}

/** The steeds of every card, before and after: a card that left play still holds its own until the sweep moved them, so the table is read as the states hold it. */
function steedsAt(game: ScenarioState): ReadonlyMap<string, number> {
  const map = new Map<string, number>();
  for (const modifier of game.modifiers) if (modifier.stat === "steeds" && !map.has(modifier.instanceId)) map.set(modifier.instanceId, steedsOn(game, modifier.instanceId));
  return map;
}

type Delta = { id: string; n: number };

/**
 * A capture (alep.capturing-steeds) moves all of an enemy's steeds to Captured Steeds, then one steed from Wild Steeds to the enemy, so the states show only the difference: the enemy lost one steed fewer than it sent. When Captured Steeds gained and Wild Steeds lost, each enemy that lost
 * steeds (or gained the steed it took) is read as having sent its steeds and taken one from Wild Steeds. Returns the lines, or null when the numbers do not add up (then the plain pairing tells the move). Changes `lost` and `gained` by what it told.
 */
function captureLines(lost: Delta[], gained: Delta[], wild: string | null, captured: string | null, nameOf: (cardId: string) => string): string[] | null {
  const sent = gained.find((one) => one.id === captured)?.n ?? 0;
  let took = lost.find((one) => one.id === wild)?.n ?? 0;
  if (sent <= 0 || took <= 0) return null;
  const other = (one: Delta): boolean => one.id !== wild && one.id !== captured;
  const takes: Delta[] = [];
  const gross: Delta[] = [];
  for (const one of gained.filter(other)) {
    const k = Math.min(one.n, took);
    if (k > 0) takes.push({ id: one.id, n: k });
    took -= k;
  }
  for (const one of lost.filter(other)) {
    const extra = took > 0 ? 1 : 0;
    took -= extra;
    gross.push({ id: one.id, n: one.n + extra });
    if (extra > 0) takes.push({ id: one.id, n: 1 });
  }
  if (gross.reduce((sum, one) => sum + one.n, 0) !== sent) return null;
  for (const one of gained.filter(other)) one.n -= takes.find((take) => take.id === one.id)?.n ?? 0;
  for (const one of lost) if (other(one)) one.n = 0;
  const wildLoss = lost.find((one) => one.id === wild);
  if (wildLoss) wildLoss.n -= takes.reduce((sum, one) => sum + one.n, 0);
  const capturedGain = gained.find((one) => one.id === captured);
  if (capturedGain) capturedGain.n = 0;
  return [...gross.map((one) => capturedLead(nameOf(one.id))), ...gross.map((one) => movedWords(one.n, nameOf(one.id), nameOf(captured ?? ""))), ...takes.map((one) => movedWords(one.n, nameOf(wild ?? ""), nameOf(one.id)))];
}

/**
 * The steeds that moved in one intent, as sentences: a capture as the steeds that went to Captured Steeds and the one the enemy took, any other move by matching each card that lost steeds with one that gained them (a steed explored or defeated to Wild Steeds, a steed from Wild Steeds to the
 * enemy that took it), and a gain no card lost as placed. One group (rank 7), tone bad when Captured Steeds gained, good when Wild Steeds did. None in any other game or when no count moved.
 */
export function steedsBeats(before: ScenarioState, after: ScenarioState, nameOf: (cardId: string) => string): readonly { rank: number; title: string; tone: "good" | "bad" | "plain"; lines: readonly string[] }[] {
  if (!live(after)) return [];
  const was = steedsAt(before);
  const now = steedsAt(after);
  const wild = steedsCard(after, WILD_STEEDS);
  const captured = steedsCard(after, CAPTURED_STEEDS);
  const lost: Delta[] = [];
  const gained: Delta[] = [];
  for (const id of new Set([...was.keys(), ...now.keys()])) {
    const change = (now.get(id) ?? 0) - (was.get(id) ?? 0);
    if (change < 0) lost.push({ id, n: -change });
    else if (change > 0) gained.push({ id, n: change });
  }
  if (lost.length === 0 && gained.length === 0) return [];
  const tone = gained.some((gain) => gain.id === captured) ? "bad" : gained.some((gain) => gain.id === wild) ? "good" : "plain";
  const lines: string[] = captureLines(lost, gained, wild, captured, nameOf) ?? [];
  // The order each gainer takes from: Captured Steeds from any card but Wild Steeds, Wild Steeds from any card but Captured Steeds, any other card from Wild Steeds.
  const prefer = (to: string, from: string): number => (to === captured ? (from === wild ? 1 : 0) : to === wild ? (from === captured ? 1 : 0) : from === wild ? 0 : 1);
  for (const gain of [...gained].sort((a, b) => (a.id === captured ? 0 : 1) - (b.id === captured ? 0 : 1))) {
    for (const source of [...lost].sort((a, b) => prefer(gain.id, a.id) - prefer(gain.id, b.id))) {
      const moved = Math.min(gain.n, source.n);
      if (moved <= 0) continue;
      source.n -= moved;
      gain.n -= moved;
      lines.push(movedWords(moved, nameOf(source.id), nameOf(gain.id)));
    }
    if (gain.n > 0) lines.push(placedWords(gain.n, nameOf(gain.id)));
  }
  for (const source of lost) if (source.n > 0) lines.push(`${source.n} ${source.n === 1 ? "steed" : "steeds"} left ${nameOf(source.id)}`);
  return lines.length > 0 ? [{ rank: 7, title: STEEDS_TITLE, tone, lines }] : [];
}
