// Rules: rr.quest-advancement, ltp.quest-advancement, rr.quest-cards-quest-deck, rr.reveal (data/rules/entries.json).
//
// The quest advance screen (user request, 2026-10-29; quest-advance-view.tsx): when an intent the player sent advanced the quest,
// the table shows the stage it reached large, on the B side it is played on, like the card preview but with no Details: a Progress
// button goes back to the table. While the new stage's own effect asks the player something as it is revealed (a When Revealed
// choice), the screen shows that choice in place of Progress and goes back to the table once it is answered. The engine has
// advanced already: the screen holds the moment so the stage is read before the round goes on, and the table answers nothing for
// the player meanwhile (use-table-choice.ts). The table also opens on it (user request, 2026-10-29): the stage in play when the game is
// loaded, so a new game shows its first quest card, usually the one whose Setup the game just ran, before the table. Pure, so a test reads it.
// A stage whose side A has printed lines opens on side A and turns to side B, and a When revealed list says what the reveal did that no card
// shows (issue #402; docs/design-system-table.md, Quest advance; the sides and the list are at the end of this file).
import { ARMIES_STAGE_FRAME } from "../../rules/families/armies/stages.ts";
import { isSeparate, parkedStage, stageOf, stageSeat, viewOf } from "../../rules/families/breaking/areas.ts";
import { stagePlace } from "../../rules/families/quest/branch.ts";
import type { ReduceContext, ScenarioState } from "../../rules/engine/reduce.ts";
import type { CardFace, Modifier } from "../../rules/core/state.ts";
import { isOver } from "../../rules/engine/undo.ts";
import { topFrame } from "../../rules/windows/windows.ts";

import { amonDinWin } from "./against-the-shadow/amon-din.ts";
import { valeWin } from "./against-the-shadow/vale.ts";
import { cavesGrid } from "./eorl/caves.ts";
import { stageDetail } from "./fortress.ts";
import { advanceHold, questObjective, stagePoints } from "./objective.ts";
import { isTrapStage, trapAdvance } from "./standalone-scenarios/barrow-downs.ts";
import { questSeat } from "../store/selectors.ts";
import { STAGE_LOSS } from "../words/scenarios/stormcaller.ts";
import { stageAdvanceWords } from "./hobbit/roast-mutton.ts";
import type { TableMoment } from "../store/store.ts";
import { backDetail, backFrom } from "./quest-reset.ts";
import { flagWords } from "../words/table-flags.ts";
import { listAnd } from "../words/list.ts";
import type { EngineStep } from "../../rules/core/intents.ts";
import { wordsNow, type Words } from "../../ui/words/index.ts";
import { effectById } from "../../rules/windows/listen.ts";

/**
 * The accepted intent (`seq`, its moment) that advanced the quest, and the stage it reached. The table's opening is seq 0. `also`: the other stages the same
 * intent reached, when stages are separate and it advanced more than one seat (stage 2B gives each seat its stage 3A). `back`: the intent took the quest back
 * to an earlier stage from the stage `from` (a reset of the quest deck, readouts/quest-reset.ts). `revealed`: what the stage's reveal did that no card shows (quest-advance.ts, below).
 */
export type QuestAdvance = { seq: number; stageId: string; also?: readonly string[]; back?: { from: string }; revealed?: Revealed };

// The seq of the table's opening: below every moment's (store.ts counts them from 1).
const OPENING_SEQ = 0;

/**
 * What the screen reads of the game: the stage in play, the stage whose own effect is asking the player something now (if any), and whether
 * the game is over. The hook reads each on its own, so a state that changes none of them does not render it (use-quest-advance.ts).
 */
// `callerStage`: the Stormcaller's current quest stage once it is at its last stage (the one advance of its that opens the screen: the C side of stage 4, dcce.stormcallers-area-stages), else null.
export type QuestView = { questStage: string | null; asking: string | null; over: boolean; seatStages?: string; callerStage?: string | null };

/** The stages the seats are on once stages are separate (Breaking of the Fellowship, 2B on), joined by "|" so a subscriber compares one string; "" before. */
export function stagesKey(game: ScenarioState): string {
  return isSeparate(game) ? game.seats.slice(0, game.seatCount).flatMap((seat) => (seat.stage ? [seat.stage] : [])).join("|") : "";
}

// Whether the card is a stage in play: the shared stage or one of the seats' own.
function isStage(view: Pick<QuestView, "questStage" | "seatStages" | "callerStage">, id: string): boolean {
  return view.questStage === id || (view.seatStages ?? "").split("|").includes(id) || (view.callerStage != null && view.callerStage === id);
}

/** The Stormcaller's current quest stage when it is its last: the advance to it is told on the screen; an advance to an earlier stage is a beat of the banner (outcome.ts). Null otherwise. */
export function callerLastStage(game: Pick<ScenarioState, "sea">): string | null {
  const area = game.sea?.stormcaller;
  return area && area.deck.length === 0 ? area.stage : null;
}

/** The stage whose own effect (its When Revealed) is resolving and waits on the player, or null. */
export function askingStage(game: ScenarioState): string | null {
  const frame = topFrame(game);
  // The first player's choice of the current stage at the start of a round is the table's choice tray, not a stage's own effect (its frame names a stage only as its source).
  const roundChoice = frame?.data.kind === "effect" && frame.data.effectId === ARMIES_STAGE_FRAME;
  return game.window != null && ASKING.has(game.window.kind) && !roundChoice ? (frame?.cardId ?? null) : null;
}

/**
 * The stage the table opens on and an advance is told for: the shared stage; once the areas are isolated (Fog on the Barrow-downs, a player trapped) the acting seat's own stage, so a resumed game opens on it; none while a stage is parked (stage 3B with no player at it is no
 * one's stage) and while Breaking of the Fellowship's stages are separate (each seat's is in `seatStages`).
 */
export function questStageOf(game: ScenarioState): string | null {
  if (parkedStage(game) != null) return null;
  if (game.separate === true && game.isolated === true) return stageOf(game, questSeat(game) ?? 0);
  return game.questStage;
}

/** The view of a game. */
export function questView(game: ScenarioState): QuestView {
  return { questStage: questStageOf(game), asking: askingStage(game), over: isOver(game), seatStages: stagesKey(game), callerStage: callerLastStage(game) };
}

/**
 * The stage a sent intent advanced the quest to, while it is still the stage: the moment's last advance step, and any earlier one it also reached that is
 * still a stage (another seat's). Null for any other moment.
 */
export function advancedTo(moment: TableMoment | null, game: Pick<QuestView, "questStage" | "seatStages" | "callerStage">): QuestAdvance | null {
  if (moment?.kind !== "sent") return null;
  const advanced = moment.steps.flatMap((step) => (step.kind === "advance" ? [step] : []));
  const stages = [...new Set(advanced.filter((step) => step.stormcaller !== true).map((step) => step.cardId))].filter((id) => isStage(game, id));
  // The Stormcaller's advance to its last stage is the one the screen tells (a stage before it is a beat of the banner).
  const caller = advanced.find((step) => step.stormcaller === true && step.cardId === game.callerStage);
  const reached = caller ? caller.cardId : stages.at(-1);
  if (reached == null) return null;
  const also = stages.filter((id) => id !== reached);
  // The quest went back to the stage it reached (a reset of the quest deck, readouts/quest-reset.ts).
  const reachedAt = moment.steps.findLastIndex((step) => step.kind === "advance" && step.cardId === reached);
  const from = backFrom(moment.before, moment.after, moment.steps, reachedAt);
  const revealed = revealedBy(moment.before, moment.after, moment.steps, reached);
  return { seq: moment.seq, stageId: reached, ...(also.length > 0 ? { also } : {}), ...(from != null ? { back: { from } } : {}), ...(revealed ? { revealed } : {}) };
}

// The windows in which an effect asks its question. The action windows and the Responses to the reveal are the table's.
const ASKING = new Set(["choose", "look", "frameAction", "chooseEnemy"]);

/** Whether the open moment is the stage asking: its own effect (its When Revealed) is resolving and waits on the player. */
export function stageAsks(game: ScenarioState, stageId: string): boolean {
  return askingStage(game) === stageId;
}

/**
 * What the screen says over the stage, in one stack: the overline "Stage 2 of 3" (none while the stage has no place), the stage's
 * name ("A Fork in the Road"), and under it how the stage is won (its quest points, or the printed line that wins it), or the rule
 * that holds it back, in the rule's own words. Once stages are separate it is read as the seat that holds the stage sees it, and in two-handed play the
 * overline names the seat ("Player 2 · Stage 3 of 4"). `also` (the other stages the same intent reached, with `nameOf` for their cards) is told in
 * a line each: "Player 1 advanced to Searching the Woods". `back`: the quest went back to this stage (QuestAdvance), so the overline reads "Back to stage 2 of 3" and the detail leads with the printed sentence that sent it back.
 */
export function advanceWords(
  game: ScenarioState,
  ctx: ReduceContext,
  stageId: string,
  name: string,
  line: (id: string) => string | null,
  also?: readonly string[],
  nameOf?: (code: string) => string,
  back?: { from: string },
  w: Words = wordsNow(),
): { eyebrow: string | null; title: string; detail: string | null; also: readonly string[] } {
  const area = game.sea?.stormcaller;
  // The Stormcaller's stage (dcce.stormcallers-area-stages): told by its place among the Stormcaller's stages, and, at the last, what filling it does.
  if (area && area.stage === stageId) {
    const last = area.number + area.deck.length;
    const loss = area.number >= last ? ` ${STAGE_LOSS}.` : "";
    return { eyebrow: `Stormcaller · Stage ${area.number} of ${last}`, title: name, detail: `The Stormcaller is at stage ${area.number} of ${last}.${loss}`, also: [] };
  }
  const seat = stageSeat(game, stageId);
  const view = viewOf(game, seat ?? undefined);
  const stage = view.cards[stageId];
  const place = stage ? stagePlace(view, stage.code) : null;
  const points = stage ? stagePoints(view, stage, ctx) : null;
  const hold = advanceHold(view, ctx, line);
  const objective = points == null ? questObjective(view, ctx, line) : null;
  const won = points != null ? w.qaPointsToComplete({ points }) : (amonDinWin(view) ?? valeWin(view, ctx) ?? (objective ? `To win: ${objective}` : stage ? stageAdvanceWords(view, stage) : null));
  // A stage with Defense says where questing's progress goes, one whose filling loses the game says so (mec112.defense, 143075:B:3).
  const detail = (stage ? stageDetail(view, ctx, stage.code, points, hold, won) : [hold ?? won].filter((text) => text != null)).join(". ") || null;
  const who = seat != null && game.seatCount > 1 ? `Player ${seat + 1}` : null;
  const placeWords = place ? (back ? w.qaBackTo({ at: place.at, of: place.of }) : w.qaStageOf({ at: place.at, of: place.of })) : null;
  // A stage 4A a Great Barrow trapped a player at (Fog on the Barrow-downs) is no step toward the last stage: the overline says trapped and the detail says who stays at stage 3B and when he comes back.
  const trap = trapAdvance(game, ctx, stageId);
  // A stage the quest went back to (a reset of the quest deck) says so over its name and first under it.
  const eyebrow = trap ? trap.eyebrow : who && placeWords ? `${who} · ${placeWords}` : (who ?? placeWords);
  const others = (also ?? []).flatMap((id) => {
    const code = game.cards[id]?.code;
    const other = stageSeat(game, id);
    return code == null ? [] : [`${other != null && game.seatCount > 1 ? `Player ${other + 1}` : "Another seat"} advanced to ${(nameOf ?? ((value: string) => value))(code)}`];
  });
  const told = back ? [backDetail(game, ctx, back.from, line), detail].filter((text) => text != null).join(". ") : detail;
  return { eyebrow, title: name, detail: trap ? [trap.detail, told].filter((text) => text != null).join(" ") : told, also: others };
}

/** The Caves Map, which the quest advance screen draws in the stage card's place while the stage's question offers caves (The Glittering Caves' Setup swap); null in any other game. */
export const advanceGrid = (game: ScenarioState, ctx: ReduceContext, nameOf: (code: string) => string) => cavesGrid(game, ctx, nameOf);

/**
 * The button that goes back to the table, by what the screen shows (user request, 2026-10-29: not Progress where nothing can
 * progress): the table's opening on a new game (round 1 or before, nothing played yet) begins it, the opening on a resumed game
 * (`resumed`: the save had intents, user request, 2026-11-01) and an advance to a stage that is held back continue it, and an
 * advance the stage can be played on is Progress.
 */
export function advanceButton(
  game: ScenarioState,
  ctx: ReduceContext,
  advance: QuestAdvance,
  line: (id: string) => string | null,
  resumed?: boolean,
  w: Words = wordsNow(),
): { label: string; hint: string } {
  if (isOpening(advance)) return game.round <= 1 && !resumed ? { label: w.advanceBegin, hint: w.a11yBeginsGame } : { label: w.advanceContinue, hint: w.a11yBackToTable };
  // The stage is read as the seat that holds it sees it, as its words are (advanceWords): a hold on another seat's stage does not hold this one. A stage a player is trapped at only goes back to the table.
  if (isTrapStage(game, advance.stageId) || advanceHold(viewOf(game, stageSeat(game, advance.stageId) ?? undefined), ctx, line)) return { label: w.advanceContinue, hint: w.a11yBackToTable };
  return { label: w.advanceProgress, hint: w.a11yBackToTable };
}

/**
 * Which advance the screen holds: `latched` is the last advance seen, `done` the seq of the last one the player went back to the table
 * from, and `asked` the seq of the one whose stage asked a question.
 */
export type AdvanceLatch = { latched: QuestAdvance | null; done: number; asked: number };

export const NO_ADVANCE: AdvanceLatch = { latched: null, done: 0, asked: 0 };

/** Whether the advance on screen is the table's opening, not an advance. */
function isOpening(advance: QuestAdvance): boolean {
  return advance.seq === OPENING_SEQ;
}

/** The latch the table opens with: the stage in play, unless the game is over or has no stage. */
export function openingLatch(game: QuestView): AdvanceLatch {
  if (game.questStage == null || game.over) return NO_ADVANCE;
  return { latched: { seq: OPENING_SEQ, stageId: game.questStage }, done: OPENING_SEQ - 1, asked: OPENING_SEQ - 1 };
}

/** The latch a table opens with: the opening one, unless the table opened on an Undo a result screen made (store.ts, `landed`), which lands on the table with no quest screen over it. */
export function landedLatch(game: QuestView, landed: boolean): AdvanceLatch {
  const opening = openingLatch(game);
  return landed ? closeLatch(opening) : opening;
}

/** The advance on screen: the latched one, until the player went back to the table from it or its stage is no longer the stage. */
export function openAdvance(latch: AdvanceLatch, game: Pick<QuestView, "questStage" | "seatStages" | "callerStage">): QuestAdvance | null {
  const { latched } = latch;
  return latched && latched.seq > latch.done && isStage(game, latched.stageId) ? latched : null;
}

/**
 * The latch after the table shows `game`, `reached` being what the moment on it advanced to (advancedTo): a newer advance replaces the
 * one on screen, and once the stage's question that the screen showed is answered, the screen goes back to the table. The same latch
 * when nothing changes.
 */
export function nextLatch(latch: AdvanceLatch, reached: QuestAdvance | null, game: QuestView): AdvanceLatch {
  let next = latch;
  if (reached && reached.seq !== latch.latched?.seq && reached.seq > latch.done) next = { ...next, latched: reached };
  const open = openAdvance(next, game);
  if (!open) return next;
  const asks = game.asking === open.stageId;
  if (asks && next.asked !== open.seq) return { ...next, asked: open.seq };
  if (!asks && next.asked === open.seq) return { ...next, done: open.seq };
  return next;
}

/** The latch once the player taps Progress: back to the table. */
export function closeLatch(latch: AdvanceLatch): AdvanceLatch {
  return { ...latch, done: Math.max(latch.done, latch.latched?.seq ?? OPENING_SEQ) };
}

/** The side of the stage the screen shows: the Stormcaller's stage advanced to its C side first (its When Revealed), which the screen tells; every other stage shows the side it is played on. */
export function advanceFace(game: Pick<ScenarioState, "sea">, card: { id: string; face: CardFace }): CardFace {
  return game.sea?.stormcaller?.stage === card.id ? "up" : card.face;
}

// The stage's two sides and what its reveal did (rr.reveal; issue #402).
/** What a stage's reveal did that the table does not show on a card: the table flags it set, in words, and the ids of the cards that left the game. */
export type Revealed = { flags: readonly string[]; removed: readonly string[] };

/** A side of a quest card. */
export type Side = "A" | "B";

/** Whether the screen offers side A: the stage is shown on its B side and side A has printed lines. */
export function hasSideA(face: CardFace, sideAText: string | null): boolean {
  return face === "B" && sideAText != null;
}

// The side of the card whose effect is asking now (its record's first printed line, "41004:B:1"), or null when no effect of a card asks.
function askingSide(game: ScenarioState, ctx: Pick<ReduceContext, "effects">): Side | null {
  const frame = topFrame(game);
  const effect = frame?.data.kind === "effect" ? effectById(ctx, frame.data.effectId) : undefined;
  const side = effect?.lines[0]?.split(":")[1];
  return side === "A" || side === "B" ? side : null;
}

/**
 * The stage's sides on the screen: side A's printed lines when side A is offered (`hasSideA`; `sideAText` from the ledger), else null, and the side it opens on. While the stage's own
 * effect asks, the side whose line asks (a stage 1A's Setup must not stand beside side B's When Revealed question). Otherwise side A when its lines
 * resolved in this moment: an intent revealed the stage, or a new game opens on its first stage (round 1, nothing played: the Setup just ran); a resumed
 * table opens on side B, with the switch to read side A. Motion only changes how the card turns, never which side is shown first.
 */
export function advanceSides(game: ScenarioState, ctx: Pick<ReduceContext, "effects">, advance: QuestAdvance, sideAText: string | null, resumed?: boolean): { sideA: string | null; opensOn: Side } {
  const card = game.cards[advance.stageId];
  if (card == null || !hasSideA(advanceFace(game, card), sideAText)) return { sideA: null, opensOn: "B" };
  if (stageAsks(game, advance.stageId)) return { sideA: sideAText, opensOn: askingSide(game, ctx) ?? "B" };
  const fresh = !isOpening(advance) || (game.round <= 1 && !resumed);
  return { sideA: sideAText, opensOn: fresh ? "A" : "B" };
}

/**
 * What the intent that advanced to `stageId` did as the stage was revealed, read from its two states, when the stage's When Revealed resolved in it (a
 * `push` step of its frame): each table flag the stage set (`sourceId` the stage, no constant; a flag with no words is left out, table-flags.ts) and each card
 * that went out of the game. The engine keeps no cause on a card's move, so a card removed in that intent is listed whatever removed it; the reveal is
 * what the intent resolved last. Null when it did neither.
 */
export function revealedBy(before: ScenarioState, after: ScenarioState, steps: readonly EngineStep[], stageId: string): Revealed | null {
  if (!steps.some((step) => step.kind === "push" && step.frame === "whenRevealed" && step.cardId === stageId)) return null;
  // A flag the reveal set: on the table, from the stage, not there before, and not a constant of the stage's side B (`origin`, which syncConstants rebuilds).
  const key = (modifier: Modifier) => `${modifier.stat}|${modifier.until}|${modifier.amount}`;
  const had = new Set(before.modifiers.filter((modifier) => modifier.sourceId === stageId).map(key));
  const set = after.modifiers.filter((modifier) => modifier.instanceId === "table" && modifier.sourceId === stageId && modifier.origin == null && !had.has(key(modifier)));
  const flags = set.map(flagWords).filter((words) => words != null);
  const removed = Object.values(after.cards).flatMap((card) => (card.zone === "removed" && before.cards[card.id]?.zone !== "removed" ? [card.id] : []));
  return flags.length > 0 || removed.length > 0 ? { flags: [...new Set(flags)], removed } : null;
}

/** The lines the screen lists under "When revealed": the flags, then one line for the cards removed ("Removes Frodo Baggins and The One Ring from the game"). */
export function revealLines(revealed: Revealed, nameOf: (cardId: string) => string): string[] {
  const removed = revealed.removed.length === 0 ? [] : [`Removes ${listAnd(revealed.removed.map(nameOf))} from the game`];
  return [...revealed.flags, ...removed];
}
