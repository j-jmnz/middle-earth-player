// The table's log: a round's engine steps in words, each with its cause from phase 8d (the rule title, or the card and
// its printed line), so a player can check a number against its source. It is text, not a control.
import type { PlayInto } from "../../cards/host-words.ts";
import { listAnd, plural } from "../../words/list.ts";
import { mayRead, searchLogLine } from "./search-words.ts";
import { countedOf } from "../counted.ts";
import { nowFirstOf, nowFirstWords } from "../first-player.ts";
import { isBackStep } from "../../readouts/quest-reset.ts";
import { villagersOf } from "../villager-steps.ts";
import { controlOf } from "../../readouts/against-the-shadow/osgiliath-steps.ts";
import { hiddenLines, hiddenOf } from "../../readouts/against-the-shadow/blood-steps.ts";
import { valeQuiet, valeStepWords } from "../../readouts/against-the-shadow/vale-steps.ts";
import { changeWords } from "../../readouts/against-the-shadow/osgiliath.ts";
import { changedWords } from "../../words/scenarios/against-the-shadow/amon-din.ts";
import { barredWords } from "../../words/scenarios/against-the-shadow/osgiliath.ts";
import { reshuffleWords } from "../pile-ids.ts";
import { escapeCountedWords, escapeResultTitle } from "../../words/scenarios/escape.ts";
import { attachedWords } from "../../words/scenarios/haradrim/capture.ts";
import { deckDiscardWords } from "../../words/scenarios/mordor/deck-discard.ts";
import { discardedRandomWords } from "../../words/scenarios/haradrim/random-discard.ts";
import { detachLine, grappleLine } from "../../words/scenarios/grapple.ts";
import { trackLogLine } from "../../words/scenarios/haradrim/track.ts";
import { raceTestLine } from "../../words/scenarios/mordor/race-test.ts";
import { stageStepLine } from "../../words/stage-steps.ts";
import { discoverLogLine, setAsideLine } from "../../words/scenarios/wilderland.ts";
import { poisonLine, unconsciousLine } from "../../words/scenarios/the-hobbit/poison.ts";
import { fordsStepWords } from "../../words/scenarios/blood-in-the-isen/steps.ts";
import type { Cause } from "../../../rules/core/cause.ts";
import type { EngineStep } from "../../../rules/core/intents.ts";
import { seatInText, seatName, seatSubject } from "../../words/seat.ts";

export type LogNames = {
  // The game's extra seat (ScenarioState.ally), named by its title in place of "Player N".
  ally?: number;
  // The one seat whose searched cards this device may name (online play; -1 for a spectator); absent, every seat's.
  searcher?: number;
  // A card instance by id.
  card: (cardId: string) => string;
  // A card code (the card an effect record belongs to).
  code: (code: string) => string;
  // The picture key of the card an effect record belongs to (`causeKey`): its code, or the Lost Island key for a line of the Lost Island side.
  effectCard: (effectId: string, lineId: string) => string | null;
  rule: (ruleId: string) => string | null;
  // The words that lead a rule's title in a cause ("Rule: "), in the table's language; English when absent.
  rulePrefix?: string;
  line: (lineId: string) => string | null;
  // The printed type of a card instance ("location", "enemy"), when the table can tell it; a log with no answer reads every card as a character.
  typeOf?: (cardId: string) => string | null;
  // What an attachment is played into when its host is not a card (host-words.ts).
  into?: (cardId: string) => PlayInto;
};

// The mark beside a log line: a game icon (threat, willpower), or a token coin for damage, progress and a resource (no
// high-resolution source of those tokens exists; docs/design-system.md, Icons).
export type LogMark = "threat" | "willpower" | "attack" | "defense" | "damage" | "progress" | "resource" | null;

export type LogLine = { key: string; text: string; cause: string | null; mark: LogMark };

function markOf(step: EngineStep, stat: LogMark = null): LogMark {
  switch (step.kind) {
    case "threat":
      return "threat";
    case "hideTest":
    case "fortitudeTest":
      return "willpower";
    case "raceTest":
      return step.stat;
    // The quest's mark is the stat the stage counted (Attack under Battle, Defense under Siege); none for a step kept without it.
    case "quest":
      return stat;
    case "escapeTest":
      return step.stat ?? "willpower";
    case "strike":
      return "attack";
    case "damage":
      return "damage";
    case "progress":
      return "progress";
    case "gainResource":
    case "fordsTokens":
      return "resource";
    // Life lost wears the damage token: no icon of its own exists (docs/design-system.md, Icons).
    case "life":
      return "damage";
    default:
      return null;
  }
}

// The seats by name: "Player 2", "Bree-landers". The Bree-landers are plural, so a sentence they open takes an article and its own verb.
export const seatsOf = (names: Pick<LogNames, "ally">): { ally?: number } => (names.ally != null ? { ally: names.ally } : {});

/** A change with its sign, a loss with the minus sign (never a hyphen, which a screen reader leaves out). */
export function signed(amount: number): string {
  return amount >= 0 ? `+${amount}` : `−${-amount}`;
}

/** The picture key a cause names its card by: a line of the B side of a double-sided location is the Lost Island side's, which never says which location it is (dcce.uncharted). */
export function causeKey(code: string, lineId: string, uncharted: boolean): string {
  return uncharted && lineId.split(":")[1] === "B" ? `${code}.B` : code;
}

/** The cause of a step in words: "Rule: <title>", or "<card>: <printed line>". */
export function causeText(cause: Cause, names: LogNames): string {
  if ("rule" in cause) return `${names.rulePrefix ?? "Rule: "}${names.rule(cause.rule) ?? cause.rule}`;
  const code = names.effectCard(cause.effect, cause.line);
  const card = code ? names.code(code) : cause.effect;
  const line = names.line(cause.line);
  return line ? `${card}: ${line}` : card;
}

function words(step: EngineStep, names: LogNames, questStat: string | null): string | null {
  switch (step.kind) {
    case "push":
    case "pop":
    case "searching":
      return null;
    case "search":
      return searchLogLine(step, seatSubject(seatsOf(names), step.seat), names.ally === step.seat, names.card, mayRead(step.seat, names.searcher));
    case "draw":
      return `${seatName(seatsOf(names), step.seat)} draws a card`;
    case "gainResource":
      return `${names.card(step.heroId)} gains 1 resource`;
    case "damage":
      // A heal is a damage step with a negative amount (rr.damage).
      return valeQuiet(step) ? null : valeStepWords(step, names.card) ?? (step.amount < 0 ? `${-step.amount} damage healed on ${names.card(step.targetId)}` : `${step.amount} damage on ${names.card(step.targetId)}`);
    case "threat":
      return `${seatName(seatsOf(names), step.seat)} threat ${signed(step.amount)}`;
    case "life":
      return `The Ring-bearer's life ${signed(step.amount)}`;
    case "progress":
      // A removal (141026:B:2) is a step with a negative amount: say what left the card, never a minus sign.
      return valeStepWords(step, names.card) ?? (step.amount < 0 ? `${-step.amount} progress removed from ${names.card(step.targetId)}` : step.amount === 0 ? barredWords(names.card(step.targetId)) : `${step.amount} progress on ${names.card(step.targetId)}`);
    case "destroy":
      // A location placed facedown underneath The Havens Burn is out of play and hidden: the line never names it (dcce.aflame).
      // A location leaves play explored or discarded, never destroyed (rr.destroy: a hero, ally or enemy).
      return step.under ? "A location burns and is placed facedown underneath The Havens Burn" : names.typeOf?.(step.targetId) === "location" ? `${names.card(step.targetId)} leaves play` : `${names.card(step.targetId)} is destroyed`;
    case "eliminate":
      return `${seatName(seatsOf(names), step.seat)} is eliminated`;
    case "reveal":
      return valeQuiet(step) ? null : valeStepWords(step, names.card) ?? `${seatSubject(seatsOf(names), step.seat)} ${names.ally === step.seat ? "reveal" : "reveals"} ${names.card(step.cardId)}`;
    case "engage":
      return valeStepWords(step, names.card, null, { count: 2 }) ?? `${names.card(step.enemyId)} engages ${seatInText(seatsOf(names), step.seat)}`;
    case "returnToStaging":
      return valeStepWords(step, names.card) ?? `${names.card(step.enemyId)} returns to the staging area`;
    case "commit":
      return `${names.card(step.cardId)} commits to the quest`;
    case "hideCommit":
      return `${names.card(step.cardId)} commits to the Hide test`;
    case "fortitudeCommit":
      return `${names.card(step.cardId)} commits to the Fortitude test`;
    case "escapeCommit":
      return `${names.card(step.cardId)} commits to the escape test`;
    case "escapeTest":
      return `${escapeResultTitle(step.success, step.seat, true)}: ${escapeCountedWords(step.stat ?? "willpower", step.committed, step.escape)}`;
    case "locateTest":
      return `${step.success ? "Locate test passed" : "Locate test failed"}: ${plural(step.handIds.length, "card")} discarded from the hand, ${plural(step.dealtIds.length, "encounter card")} discarded`;
    case "burgle":
      return `${step.success ? "Burgle attempt succeeded" : "Burgle attempt failed"}: ${plural(step.dealtIds.length, "encounter card")} discarded, ${plural(step.discardedIds.length, "card")} discarded from the hand`;
    case "fortitudeTest":
      return `Fortitude test ${step.success ? "passed" : "failed"}: willpower ${step.willpower} against ${plural(step.eyes, "Sauron's Eye icon")}`;
    case "raceTest":
      return raceTestLine(step, names.card, seatName(seatsOf(names), step.seat));
    case "hideTest":
      return `Hide test ${step.success ? "passed" : "failed"}: willpower ${step.willpower} against threat ${step.threat}`;
    case "quest":
      return `Quest: ${questStat ? `${questStat} ` : ""}${step.willpower} against threat ${step.threat}`;
    case "strike":
      return step.undefended ? `Attack ${step.attack}, undefended, on ${names.card(step.targetId)}` : `Attack ${step.attack} against defense ${step.defense} on ${names.card(step.targetId)}`;
    case "advance":
      // A return to an earlier stage the table marked when the intent was accepted (readouts/quest-reset.ts, stampBack).
      if (isBackStep(step)) return `The quest goes back to ${names.card(step.cardId)}`;
      return step.stormcaller === true ? `The Stormcaller advances to ${names.card(step.cardId)}` : `The quest advances to ${names.card(step.cardId)}${step.random ? `, chosen at random from ${listAnd(step.random.from.map((id) => names.card(id)))}` : ""}`;
    case "stageLeaves":
    case "controlPasses":
      return stageStepLine(step, names.card);
    case "attack":
      return step.side === "enemy" ? `${names.card(step.enemyId)} attacks ${seatInText(seatsOf(names), step.seat)}` : `${seatSubject(seatsOf(names), step.seat)} ${names.ally === step.seat ? "attack" : "attacks"} ${names.card(step.enemyId)}`;
    case "cancel":
      return step.by ? `${names.card(step.by)}: ${names.card(step.cardId)} is canceled and discarded` : `${names.card(step.cardId)} is canceled`;
    // The enemy was faceup when it was revealed: the line names it and the location it is facedown under now (dcce.grapple).
    case "grapple":
      return grappleLine(names.card(step.enemyId), names.card(step.locationId));
    case "attachDrawn":
    case "claim":
    case "captive":
      return attachedWords(step, names.card, 2);
    case "detach":
      return detachLine(names.card(step.enemyId), names.card(step.locationId));
    case "flip":
      return `${names.card(step.cardId)} flips to its objective side, and ${seatName(seatsOf(names), step.seat)} takes it`;
    case "removeSet":
      return step.count === 0 ? null : `${step.count} ${step.count === 1 ? "card" : "cards"} of ${step.set} ${step.count === 1 ? "leaves" : "leave"} the game`;
    case "shuffleSet":
      return step.count === 0 ? null : `${step.count} ${step.count === 1 ? "card" : "cards"} of ${step.set} ${step.count === 1 ? "is" : "are"} shuffled into the encounter deck`;
    case "setAsideForPool":
      return setAsideLine(names.card(step.sourceId), names.card(step.cardId));
    case "placeUnder":
      return step.count != null ? `${seatName(seatsOf(names), step.seat)} places ${step.count} ${step.count === 1 ? "card" : "cards"} facedown under ${names.card(step.hostId)}` : `${seatName(seatsOf(names), step.seat)} puts a card from their hand facedown underneath ${names.card(step.hostId)}`;
    case "poison":
      return poisonLine(names.card(step.targetId), step.count, step.of);
    case "unconscious":
      return unconsciousLine(names.card(step.targetId), step.ready === true);
    case "discardedRandom":
      return discardedRandomWords(names.card(step.cardId), seatName(seatsOf(names), step.seat));
    case "deckDiscard":
      return deckDiscardWords(step.count, seatName(seatsOf(names), step.seat));
    case "flipsOver":
      return `${names.card(step.cardId)} flips over`;
    case "exhaust":
      return `${names.card(step.cardId)} is exhausted`;
    case "caveMove":
      return `${seatName(seatsOf(names), step.seat)} moves from ${names.card(step.from)} to ${names.card(step.to)}`;
    case "fordsTokens":
      return fordsStepWords(step, names.card(step.cardId), step.to ? names.card(step.to) : null);
    case "resetEncounterDeck":
      return `The encounter discard pile (${step.count}) is shuffled into the encounter deck`;
    case "reshuffleDeck":
      return reshuffleWords(step.deck, step.count);
    case "track":
    case "searchFlip":
      return trackLogLine(step, names.card);
    case "discover":
      return discoverLogLine({ location: names.card(step.locationId), looked: step.looked.length, loot: step.loot ? names.card(step.loot) : null, hazard: step.hazard ? names.card(step.hazard) : null });
  }
}

/** Whether the steps give the log a line: a frame push or pop gives none, unless the table kept a scenario's change with it (the stamps below). */
export const hasWords = (steps: readonly EngineStep[]): boolean =>
  steps.some((step) => (step.kind !== "push" && step.kind !== "pop") || villagersOf(step).length > 0 || controlOf(step) != null || hiddenOf(step) != null);

/** The round's steps as log lines, oldest first. Frame pushes and pops are bookkeeping and are left out. A quest step names the stat it counted when the table kept it (counted.ts), else it names none. */
export function logLines(steps: readonly EngineStep[], names: LogNames): LogLine[] {
  const lines: LogLine[] = [];
  steps.forEach((step, index) => {
    const stat = countedOf(step);
    // A location a player took control of is explored, not destroyed: the intent's last step says who took it (osgiliath-steps.ts).
    const explored = step.kind === "destroy" && steps.some((other) => controlOf(other)?.changes.some((change) => change.kind === "took" && change.id === step.targetId));
    const text = explored && step.kind === "destroy" ? `${names.card(step.targetId)} is explored` : words(step, names, stat);
    if (text) lines.push({ key: `${index}`, text, cause: "cause" in step ? causeText(step.cause, names) : step.kind === "advance" && step.random ? causeText(step.random.cause, names) : null, mark: markOf(step, stat) });
    // The villager tokens of Encounter at Amon Dîn that moved in the intent this step ended: no engine step tells them (villager-steps.ts).
    villagersOf(step).forEach((change, at) => lines.push({ key: `${index}-v${at}`, text: changedWords(names.card(change.id), change.was, change.now), cause: null, mark: "resource" }));
    // The control of Osgiliath locations taken or lost in the intent this step ended (Assault on Osgiliath): no engine step tells it (readouts/against-the-shadow/osgiliath-steps.ts).
    controlOf(step)?.changes.forEach((change, at) => lines.push({ key: `${index}-c${at}`, text: changeWords(change, controlOf(step)?.seatCount ?? 1, names.card(change.id)), cause: null, mark: null }));
    // The hidden cards of The Blood of Gondor taken, turned or discarded and the allies placed under Captured! in the intent this step ended (readouts/against-the-shadow/blood-steps.ts).
    const hidden = hiddenOf(step);
    if (hidden) hiddenLines(hidden, names.card, true).forEach((text, at) => lines.push({ key: `${index}-h${at}`, text, cause: null, mark: null }));
    // The first player token that moved in the intent this step ended: no engine step tells it (first-player.ts).
    const first = nowFirstOf(step);
    if (first != null) lines.push({ key: `${index}-f`, text: nowFirstWords(first), cause: null, mark: null });
  });
  return lines;
}
