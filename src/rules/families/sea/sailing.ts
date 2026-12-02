// Rules: dcce.sailing, dcce.sailing-tests (data/rules/entries.json). At the beginning of each quest phase, before characters are committed to the
// quest, if the main quest has the Sailing keyword the first player performs a Sailing test: shift the heading off-course (as the test opens, before
// the commit); exhaust any number of characters, committing them to the test; look at that many cards from the top of the encounter deck (shuffling
// the discard pile into the deck first when it holds too few); for each Sailing success symbol among them, shift the heading on-course if the player
// chooses; discard the cards looked at. The cards looked at wait for the first player's Done (or the last symbol's answer) before they are discarded.
// Players may use Actions before and after the test, but not during it. The Dream-chaser can be committed to any test and counts as more than one
// character (the flags sailsAnyTest and sailingExtra). The symbols are the ledger's `sailingSuccess`, a keyword flag of the card.
import type { ReduceContext } from "../../interpret/interpret.ts";
import { printedOf, type PrintedCard } from "../../core/printed.ts";
import { stepWindow } from "../../engine/step-window.ts";
import type { ScenarioState } from "../../core/state.ts";
import { heldAmount, markReached, reached, updateCard } from "../../core/state.ts";
import { ruleCause } from "../../core/cause.ts";
import type { EngineStep } from "../../core/intents.ts";
import { shuffleDiscardIn } from "../encounter/moves.ts";
import { moveCard } from "../../core/zones.ts";
import { effectsOf } from "../../windows/listen.ts";
import { queueEvent } from "../../windows/queue.ts";
import { committedTo, committedToSailing } from "../stormcaller/commit.ts";
import { headingIs, shiftHeading } from "./heading.ts";
import { noteDiscarded, noteSailors } from "./sailors.ts";
import { tester } from "./sailing-legal.ts";
import { announceShift, holdForLooked, noteCommitted } from "./sailing-nightmare.ts";
import type { SailingTest } from "./types.ts";

/** The main quest has the Sailing keyword (dcce.sailing). */
export function sailingDue(state: ScenarioState, ctx: ReduceContext): boolean {
  const quest = state.questStage ? state.cards[state.questStage] : undefined;
  return state.sea != null && quest != null && printedOf(ctx.cards, quest.code).keywords.sailing;
}

/** The Sailing success symbols a card prints (the ledger's `sailingSuccess`): 0 when it prints none. The table reads the same count for its marks. */
export function successSymbols(cards: ReadonlyMap<string, PrintedCard>, code: string): number {
  return cards.get(code)?.keywords.sailingSuccess ?? 0;
}

/** The symbols among some cards (by id), as step 4 counts them. */
export function successAmong(state: Pick<ScenarioState, "cards">, ids: readonly string[], cards: ReadonlyMap<string, PrintedCard>): number {
  return ids.reduce((sum, id) => sum + successSymbols(cards, state.cards[id]?.code ?? ""), 0);
}

/** The success symbols among some cards (by id) as step 4 counts them: the symbols printed, how many a card in play cancels ("Cancel the first Sailing success symbol
 * found during each Sailing test", 11053:A:1; the flag `sailingCancel`, never more than are printed) and what is left, which is how many shifts the test allows. */
export function sailingSymbols(state: ScenarioState, ids: readonly string[], cards: ReadonlyMap<string, PrintedCard>): { printed: number; cancelled: number; counted: number } {
  const printed = successAmong(state, ids, cards);
  const cancelled = Math.min(printed, Math.max(0, heldAmount(state, "table", "sailingCancel")));
  return { printed, cancelled, counted: printed - cancelled };
}

/** The cards a Sailing test looked at, still on top of the encounter deck, while the test waits on the symbols or on the Done; empty otherwise. */
export function lookedIds(state: Pick<ScenarioState, "sea">): readonly string[] {
  const test = state.sea?.sailing;
  return test?.step === "shift" || test?.step === "look" ? test.looked : NO_IDS;
}
const NO_IDS: readonly string[] = [];

/** The Sailing test the table is waiting on, or null. */
export function sailingTest(state: Pick<ScenarioState, "sea">): SailingTest | null {
  return state.sea?.sailing ?? null;
}

/** The step of the quest phase before characters commit to the quest: the Actions window before the test, the first player's commitment, the
 * test, the Actions window after it. Returns the state moved on, or null when no Sailing test is due this round or it is done (machine.ts
 * opens the quest commitment then). Each step is marked for the round, so the engine moves on whenever a window closes. */
export function sailingStep(state: ScenarioState, ctx: ReduceContext): ScenarioState | null {
  if (!sailingDue(state, ctx) || state.sea?.sailing) return null;
  if (!reached(state, "sailing-before")) return stepWindow(state, ctx, "sailing-before") ?? markReached(state, "sailing-before");
  if (!reached(state, "sailing-test")) {
    // 1. The winds shift: off-course one step, before the commit.
    const asking = shiftHeading(markReached(state, "sailing-test"), "offCourse");
    return { ...asking, sea: { ...(asking.sea ?? { heading: null, headingCard: null, routes: {} }), sailing: { step: "ask" } }, window: { kind: "pass" }, passed: [], activeSeat: tester(state) };
  }
  if (!reached(state, "sailing-after")) return stepWindow(state, ctx, "sailing-after") ?? markReached(state, "sailing-after");
  return null;
}

// How many characters a committed card counts as: itself and what it counts as beyond one ("counts as 2 characters": 1 extra). The table reads it for the commit's readout.
export function committedWeight(state: ScenarioState, id: string): number {
  return 1 + Math.max(0, heldAmount(state, id, "sailingExtra"));
}

/** Step 4 done, or not needed: the looked-at cards are discarded and the test is over. */
function finish(state: ScenarioState, looked: readonly string[], ctx: ReduceContext): ScenarioState {
  let next = state;
  const discarded: string[] = [];
  for (const id of looked) {
    if (next.cards[id]?.zone !== "encounterDeck") continue;
    next = moveCard(next, id, { zone: "encounterDiscard" });
    discarded.push(id);
    // "After this Sailing test ends" (904904:A:2): a card whose record hears the discard is told once the test is over (the heading is final).
    if (effectsOf(ctx, next.cards[id]?.code ?? "").some((effect) => "trigger" in effect && effect.trigger === "discardedInSailingTest")) next = queueEvent(next, { trigger: "discardedInSailingTest", seat: null, subject: id });
  }
  next = noteDiscarded(next, discarded);
  const { sailing: _done, ...sea } = next.sea ?? { heading: null, headingCard: null, routes: {} };
  return { ...next, sea, window: null, passed: [] };
}

/** The test, from the committed characters (an empty list commits none): steps 2 and 3 at once, then the first player's answers to step 4. */
export function performSailing(state: ScenarioState, ids: readonly string[], ctx: ReduceContext, steps: EngineStep[]): ScenarioState {
  let next = state;
  // 2. The characters are exhausted, committed to the test.
  let count = 0;
  for (const id of ids) {
    count += committedWeight(next, id);
    next = updateCard(next, id, { exhausted: true });
    // A hero committed to the test is announced, and so is the commitment (families/stormcaller/commit.ts).
    if (next.cards[id]?.zone === "heroes") next = committedToSailing(next, tester(next), id);
  }
  next = committedTo(next, tester(next), count);
  next = noteSailors(noteCommitted(next, ids, ctx), ids, ctx);
  // 3. As many cards from the top of the encounter deck as characters, and the additional cards a card in play says to look at ("look at 2 additional cards",
  // 11050:A:1); a deck too short is first shuffled with its discard pile.
  count += Math.max(0, heldAmount(next, "table", "sailingLook"));
  if (count > next.encounterDeck.length && next.encounterDiscard.length > 0) {
    steps.push({ kind: "resetEncounterDeck", count: next.encounterDiscard.length, cause: ruleCause("dcce.sailing-tests") });
    next = shuffleDiscardIn(next);
  }
  const looked = next.encounterDeck.slice(0, count);
  // A card whose starred Forced effect hears the looked-at cards is told before the symbols are counted (sailing-nightmare.ts).
  const held = holdForLooked(next, looked, ctx);
  if (held) return held;
  // 4. Each Sailing success symbol allows one shift on-course.
  const symbols = sailingSymbols(next, looked, ctx.cards).counted;
  if (looked.length === 0) return finish(next, looked, ctx);
  if (symbols === 0 || headingIs(next, "onCourse") || next.sea?.heading == null) return askLookDone(next, looked);
  return askShift(next, looked, symbols);
}

// The cards looked at stay on the deck, face up for the table, until the first player answers Done.
export function askLookDone(state: ScenarioState, looked: readonly string[]): ScenarioState {
  const sea = state.sea;
  if (!sea) return state;
  return { ...state, sea: { ...sea, sailing: { step: "look", looked } }, window: { kind: "choose", seat: tester(state), options: ["done"] }, activeSeat: tester(state), passed: [] };
}

/** The first player's Done over the cards looked at: they are discarded and the test is over. */
export function chooseLookDone(state: ScenarioState, ctx: ReduceContext): ScenarioState {
  const test = state.sea?.sailing;
  return test?.step === "look" ? finish(state, test.looked, ctx) : state;
}

export function askShift(state: ScenarioState, looked: readonly string[], left: number): ScenarioState {
  const sea = state.sea;
  if (!sea) return state;
  return { ...state, sea: { ...sea, sailing: { step: "shift", looked, left } }, window: { kind: "choose", seat: tester(state), options: ["shift", "keep"] }, activeSeat: tester(state), passed: [] };
}

/** The first player's answer to one success symbol: shift on-course, or keep the heading for that symbol. The next symbol asks again. */
export function chooseShift(state: ScenarioState, optionId: string, ctx: ReduceContext): ScenarioState {
  const test = state.sea?.sailing;
  if (test?.step !== "shift") return state;
  const shifted = optionId === "shift" ? announceShift(shiftHeading(state, "onCourse"), ctx, true) : state;
  const left = test.left - 1;
  if (left <= 0) return finish(shifted, test.looked, ctx);
  if (headingIs(shifted, "onCourse")) return askLookDone(shifted, test.looked);
  return askShift(shifted, test.looked, left);
}
