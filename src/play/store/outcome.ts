// Rules: rr.step-3-4, rr.quest-advancement, rr.travel, rr.step-6-4-3, rr.step-6-8-3, rr.damage, rr.step-7-3 (data/rules/entries.json).
//
// What the last accepted intent did, in a few words, for the last move's line and for a screen reader (docs/design-system-table.md, Last move): the quest's result (willpower against
// threat, then the threat raised or the progress placed and the stage it advanced to), each attack's numbers and damage, travel, the cards revealed and the enemies that engaged. Every number is one the engine put in a step. The log keeps
// the whole round; the banner keeps what changed the table.
import type { EngineStep } from "../../rules/core/intents.ts";
import type { ScenarioState } from "../../rules/core/state.ts";

import type { LogMark } from "./log/log.ts";
import { plural } from "../words/list.ts";
import { mayRead, searchResult, searchTitle } from "./log/search-words.ts";
import { raceTestLine, raceTestTitle } from "../words/scenarios/mordor/race-test.ts";
import { reshuffleWords } from "./pile-ids.ts";
import { detachLine, grappleLine } from "../words/scenarios/grapple.ts";
import { attachedWords } from "../words/scenarios/haradrim/capture.ts";
import { randomStageDetail } from "../words/scenarios/haradrim/poros-table.ts";
import { deckDiscardWords } from "../words/scenarios/mordor/deck-discard.ts";
import { discardedRandomWords } from "../words/scenarios/haradrim/random-discard.ts";
import { boardingWords } from "../words/scenarios/sea.ts";
import type { FateNames } from "../words/scenarios/fate-beats.ts";
import { ignoredRevealNote } from "../readouts/ettenmoors.ts";
import { raiseSource, trapLine } from "../readouts/standalone-scenarios/barrow-downs.ts";
import { firstTreacheryNote, stageArrivalNote, stageBeats } from "../words/scenarios/gundabad-beats.ts";
import { escapeCountedWords, escapeResultTitle } from "../words/scenarios/escape.ts";
import { locateResultTitle } from "../words/scenarios/locate.ts";
import { TRAPPED_TITLE } from "../readouts/standalone-scenarios/barrow-downs-words.ts";
import { eliminationWords, lastHeroesDestroyed } from "../../rules/core/elimination-words.ts";
import { tellTrack } from "../words/scenarios/haradrim/track.ts";
import { discoverLines, discoverTitle, POOL_COPY } from "../words/scenarios/wilderland.ts";
import { poisonLine, unconsciousLine } from "../words/scenarios/the-hobbit/poison.ts";
import { STAT_WORD } from "../cards/card-effects.ts";
import { progressAttack, willpowerAttack } from "../readouts/against-the-shadow/druadan.ts";
import { damageIsProgress } from "../readouts/fell-summer/oldforest.ts";
import { controlChanges, changeWords } from "../readouts/against-the-shadow/osgiliath.ts";
import { stateBeats } from "./state-beats.ts";
import { leftPlayVerb } from "./left-play.ts";
import { backBeat } from "../readouts/quest-reset.ts";
import { deadVillagers, heldBeat, onVillagers, villagerLines } from "../readouts/against-the-shadow/amon-din.ts";
import { underHost } from "../readouts/against-the-shadow/stewards-fear.ts";
import { hiddenChanges, hiddenLines } from "../readouts/against-the-shadow/blood-steps.ts";
import { valeFrom, valeOf, valeQuiet, valeStepWords } from "../readouts/against-the-shadow/vale-steps.ts";
import { tellEngage } from "../words/engage-line.ts";
import { HIDDEN_TITLE } from "../words/scenarios/against-the-shadow/blood.ts";
import { NO_HERO_DAMAGE, VILLAGERS_TITLE } from "../words/scenarios/against-the-shadow/amon-din.ts";
import { releasedWords, UNDERWORLD_TITLE } from "../words/scenarios/against-the-shadow/stewards-fear.ts";
import { seatInText, seatName, seatOwns } from "../words/seat.ts";

// `cards`: the cards a line touches (the shadow card, the card damaged or destroyed), ringed on the table while the last move's line shows it.
export type MomentLine = { text: string; mark: LogMark; cards?: readonly string[] };
export type MomentTone = "good" | "bad" | "plain";
export type Moment = { title: string; tone: MomentTone; lines: readonly MomentLine[]; search?: string }; // `search`: a deck search's result, kept across a tap (last-move-time.ts).

export const MOST = 5;

// `shadow` gives the printed shadow line of a card, or null when it has no shadow effect; `stage` the printed lines of a quest
// stage that say how it is won or held (not its When Revealed effects), or null.
// `revealed` gives the printed When Revealed lines of a card (the Stormcaller's stage the C side of which was just revealed), or null.
const SIDE_QUEST_TITLE = "End of the planning phase";
type Names = { searcher?: number; spotlit?: (targetId: string) => boolean; seat?: number; card: (cardId: string) => string; typeOf?: (cardId: string) => string | null; back?: (cardId: string) => { name: string | null; typeName?: string; traits?: readonly string[] } | undefined; questStat?: (before: ScenarioState) => "willpower" | "attack" | "defense"; passes?: (cardId: string) => boolean; shadow?: (cardId: string) => string | null; stage?: (cardId: string) => string | null; revealed?: (cardId: string) => string | null; stageName?: (cardId: string) => string | null; mustBypass?: (cardId: string) => string | null; atStaging?: (cardId: string) => boolean; fate?: FateNames; forestAdvance?: (before: ScenarioState, after: ScenarioState, stageId: string) => string | null; immuneProgress?: (before: ScenarioState, step: Extract<EngineStep, { kind: "progress" }>) => string | null };

// "stage 3 of 4" for the Stormcaller's stage `cardId` (the area's current stage once it has advanced), or "its next stage" for a state that moved on.
function stormcallerStageWords(state: ScenarioState, cardId: string): string {
  const area = state.sea?.stormcaller;
  return area && area.stage === cardId ? `stage ${area.number} of ${area.number + area.deck.length}` : "its next stage";
}

const seatWord = (state: ScenarioState, seat: number): string => (state.seatCount > 1 ? `${seatName(state, seat)} threat` : "Threat");

// `whole`: the group's lines are kept together, uncut, and come last (Discover's, whose last line lays the look strip). `firm`: the group's lines are never cut, the cut falls on the other lines (a location taken or lost in Assault on Osgiliath).
// `early`: the group is told right after the lead, ahead of the other groups (the villager tokens of Encounter at Amon Dîn, which the quest result moved).
// `seen` on a line or a group: the table shows that fact once the intent is resolved (the card in its row, the tokens, the dial, the spotlight), so the last-move line leaves it out; a reader still hears it.
type Told = MomentLine & { seen?: boolean; lead?: boolean };
type Group = { rank: number; title: string; tone: MomentTone; lines: Told[]; whole?: boolean; early?: true; firm?: true; seen?: true; brief?: string };

/**
 * The banner for one accepted intent, or null when it changed nothing worth one (a draw, a resource, a pass that only moved
 * to the next window). `before` is the state the intent was sent in, `after` the state it left.
 */
export function momentOf(before: ScenarioState, after: ScenarioState, steps: readonly EngineStep[], names: Names): Moment | null {
  return momentsOf(before, after, steps, names).full;
}

/**
 * The same intent told twice: `full`, every line (what a screen reader hears), and `lean`, only what the table does not show once the
 * intent is resolved (docs/design-system-table.md, Last move), or null when the table shows all of it.
 */
export function momentsOf(before: ScenarioState, after: ScenarioState, steps: readonly EngineStep[], names: Names): { full: Moment | null; lean: Moment | null } {
  // A stage of Mount Gundabad's quest deck is told by its reading: the stages print one title (families/wilderland/gundabad.ts, stageName).
  const stageNamed = (cardId: string): string => names.stageName?.(cardId) ?? names.card(cardId);
  const groups: Group[] = [];
  let current: Group | null = null;
  const open = (rank: number, title: string, tone: MomentTone): Group => {
    const group: Group = { rank, title, tone, lines: [] };
    groups.push(group);
    current = group;
    return group;
  };
  // The group a step closes: the next line opens a group of its own.
  const close = () => {
    current = null;
  };
  const line = (text: string, mark: LogMark = null, cards: readonly string[] = [], seen = false) => {
    (current ?? open(9, "", "plain")).lines.push({ text, mark, ...(cards.length > 0 ? { cards } : {}), ...(seen ? { seen } : {}) });
  };
  // The seat the table draws (`names.seat`; the first when none is given): the other seat's rows, heroes and allies are not on screen.
  const drawn = (seat: number | null | undefined) => after.seatCount < 2 || seat == null || seat === (names.seat ?? 0);
  // A card that stands faceup in a row the table draws after the intent, so its reveal or its engagement needs no words.
  const onTable = (cardId: string) => {
    const card = after.cards[cardId];
    if (!card) return false;
    if (card.zone === "engaged") return drawn(card.controller);
    if (card.zone === "staging" && after.separate === true) return after.seats[names.seat ?? 0]?.staging?.includes(cardId) === true;
    return card.zone === "staging" || card.zone === "activeLocation" || card.zone === "secondActiveLocation";
  };
  // Tokens on a card are on screen unless the card is the other seat's.
  const tokensShown = (cardId: string) => { const card = after.cards[cardId]; return card == null || !["heroes", "play", "attached", "engaged"].includes(card.zone) || drawn(card.controller); };
  // A line of the Staging beat that the staging step's own cards share.
  const staging = (text: string, cards: readonly string[]) => {
    if (!current || current.rank !== 3 || current.whole) open(3, "Staging", "plain");
    line(text, null, cards);
  };

  // Boarding (dcce.boarding): the Corsair cards a ship-enemy's Boarding revealed engage after it in the same steps (the engine names the ship on each: `boarding`). They are one beat of the ship's own, "Boarding 2 · Corsair Warship: 2 Corsairs engage Player 1", not a beat each; a Corsair card another effect revealed keeps its own engage beat.
  const boarded = new Map<number, number>();
  const joined = new Set<number>();
  steps.forEach((step, index) => {
    if (step.kind !== "engage" || step.boarding == null) return;
    const shipAt = steps.findLastIndex((earlier, at) => at < index && earlier.kind === "engage" && earlier.enemyId === step.boarding);
    if (shipAt < 0) return;
    joined.add(index);
    boarded.set(shipAt, (boarded.get(shipAt) ?? 0) + 1);
  });

  // The cards of The Blood of Gondor turned faceup in this intent: an enemy among them engages under its turn line (hiddenLines), not in a beat of its own.
  const hidden = hiddenChanges(before, after, steps, after.questStage != null && after.cards[after.questStage]?.code === "06118", names.typeOf);
  const turnedEngaged = new Set(hidden?.seats.flatMap((entry) => entry.turned.filter((turned) => turned.fate.kind === "engaged").map((turned) => turned.id)) ?? []);
  // Two or more engagements in one intent are one beat with a line each (words/engage-line.ts).
  const manyEngaged = steps.filter((step, index) => step.kind === "engage" && !joined.has(index) && !turnedEngaged.has(step.enemyId) && valeOf(step)?.by == null).length > 1;

  steps.forEach((step, index) => {
    switch (step.kind) {
      case "quest": {
        const [title, tone]: [string, MomentTone] = step.willpower > step.threat ? ["Quest succeeded", "good"] : step.willpower < step.threat ? ["Quest failed", "bad"] : ["Quest held even", "plain"];
        const group = open(0, title, tone);
        // The stat the stage counted, read on the state before the intent: Attack under Battle, Defense under Siege (hon.battle, hon.siege). The step holds the total as `willpower` whatever the stat was.
        const stat = names.questStat?.(before) ?? "willpower";
        group.lines.push({ text: `${STAT_WORD[stat]} ${step.willpower} against threat ${step.threat}`, mark: stat });
        if (tone === "plain") group.lines.push({ text: "No progress, no threat", mark: null, seen: true });
        return;
      }
      // A search of a deck (rr.search) shows nothing on the table (log/search-words.ts). The result is the title, so a cut never takes it.
      case "search": {
        const who = after.seatCount > 1 ? seatName(after, step.seat) : null;
        const result = searchResult(step, true, names.card, mayRead(step.seat, names.searcher));
        open(2, result, "plain").brief = who ? `${who}: ${result}` : result;
        line(searchTitle(step, who));
        close();
        return;
      }
      case "push": {
        // A shadow card turned up for an attack: its effect, in its printed words. (A frame of an enemy's own after-attack instructions is also a "shadow" frame; its card is not a shadow card.)
        const dealt = step.cardId != null && (before.cards[step.cardId]?.zone === "shadow" || after.cards[step.cardId]?.zone === "shadow");
        if (step.frame !== "shadow" || !step.cardId || !dealt) return;
        const text = names.shadow?.(step.cardId);
        if (text) line(`Shadow, ${names.card(step.cardId)}: ${text}`, null, [step.cardId]);
        return;
      }
      case "threat": {
        // A threat raise stage 3B of Fog on the Barrow-downs made for an elimination says where it came from (148003:B:2).
        const from = "line" in step.cause ? raiseSource(after, step.cause.line, names.card) : null;
        line(`${seatWord(after, step.seat)} ${step.amount >= 0 ? "+" : ""}${step.amount}${from ? ` (${from})` : ""}`, "threat", [], !from);
        return;
      }
      case "progress": {
        // The tokens are on the card; The Morgul Vale's own words say more than the tokens do.
        const vale = valeStepWords(step, names.card, valeFrom(after, step.cause, names.card)) ?? names.immuneProgress?.(before, step) ?? null;
        line(vale ?? (step.amount < 0 ? `${-step.amount} progress removed from ${stageNamed(step.targetId)}` : `${step.amount} progress on ${stageNamed(step.targetId)}`), "progress", [], vale == null);
        return;
      }
      case "advance": {
        // The Stormcaller's stage advance (dcce.stormcallers-area-stages): its C side's When Revealed is the beat's second line.
        if (step.stormcaller === true) {
          open(1, "The Stormcaller advances", "bad");
          line(`The Stormcaller advances to ${stormcallerStageWords(after, step.cardId)}: ${names.card(step.cardId)}`);
          const text = names.revealed?.(step.cardId);
          if (text) line(text, null, [step.cardId]);
          return;
        }
        // A stage 4A a Great Barrow trapped a player at is a trap, not the quest's last stage (148007:A:2); a reset of the quest deck to an earlier stage is a return, told since the table does not say why the stage is back (02013:B:1, readouts/quest-reset.ts).
        const trapped = trapLine(after, step.cardId, names.card);
        const turn = trapped ? { rank: 1, title: TRAPPED_TITLE, text: trapped } : backBeat(before, after, steps, index, stageNamed);
        if (turn) {
          // A return leads the lean line too, ahead of the cards a quest explored or destroyed.
          open(turn.rank, turn.title, "bad").lines.push({ text: turn.text, mark: null, cards: [step.cardId], lead: turn.rank < 1 });
          return;
        }
        if (!current) open(1, "The quest advances", "good");
        line(`The quest advances to ${stageNamed(step.cardId)}`, null, [], true);
        // A stage of Mount Gundabad's quest deck arrives side A up (emce.gundabad-quest-deck).
        const arrival = stageArrivalNote(after, step.cardId, names.atStaging?.(step.cardId) === true);
        if (arrival) line(arrival, null, [step.cardId]);
        // The Old Forest's stage 2: which side of its Victory points test the advance fell on.
        const forest = names.forestAdvance?.(before, after, step.cardId);
        if (forest) line(forest, null, [step.cardId]);
        // A stage whose When Revealed swaps the encounter sets (Change of Plans, 12040:B:1) reads its printed words as the beat: its flips, the set that leaves and the set shuffled in are in the log.
        if (steps.slice(index + 1).some((later) => later.kind === "removeSet")) {
          const text = names.revealed?.(step.cardId);
          if (text) line(text, null, [step.cardId]);
        }
        // A stage a branch led to ("proceed to one of the 2 A Chosen Path stages, at random", 01120:B:1): the stages share a name, so the banner says the pick was the shuffle's and what the stage asks of the players.
        const code = after.cards[step.cardId]?.code;
        if (code != null && after.stages.some((stage) => stage.branch?.includes(code))) {
          line("The path was chosen at random");
          const text = names.stage?.(step.cardId);
          if (text) line(text, null, [step.cardId]);
        }
        // A stage 2 of Roam Across Rhovanion (19047:B:2, 19048:B:2): the three are played in a random order, each once, so the banner says the seed chose this one and what it asks.
        if (code != null && after.stages.some((stage) => stage.randomNext?.codes.includes(code))) {
          line(step.random ? randomStageDetail(steps.slice(index + 1), names.card) : "The stage was chosen at random");
          const text = names.stage?.(step.cardId);
          if (text) line(text, null, [step.cardId]);
        }
        return;
      }
      case "strike": {
        const enemy = names.card(step.enemyId);
        const target = names.card(step.targetId);
        // The spotlight played this attack: its numbers and its damage were on screen.
        const spot = names.spotlit?.(step.side === "enemy" ? step.targetId : step.enemyId) === true;
        if (step.side === "enemy") {
          open(2, `${enemy} attacks`, "bad");
          // A defender the shadow card destroyed leaves the attack undefended (rr.step-6-4-3): say why it is.
          const declared = before.pendingAttack?.enemyId === step.enemyId ? before.pendingAttack.defenderId : undefined;
          if (step.undefended && declared && declared !== step.targetId && steps.slice(0, index).some((earlier) => earlier.kind === "destroy" && earlier.targetId === declared)) {
            line(`With ${names.card(declared)} gone, the attack is undefended`, null, [declared]);
          }
          line(step.undefended ? `Attack ${step.attack} on ${target}, undefended` : `Attack ${step.attack} against ${target}'s defense ${step.defense}`, "attack", [step.enemyId, step.targetId], spot);
          // The enemy that discards the top card of the encounter deck for its Threat (The Fate of Wilderland).
          const discarded = names.fate?.strike(before, after, step.enemyId);
          if (discarded) line(discarded, null, [step.enemyId]);
        } else {
          open(2, `Attack on ${enemy}`, "plain");
          // Stage 3 of The Drúadan Forest: the characters attack with Willpower (06044:B:2).
          const withWillpower = willpowerAttack(before);
          line(`${withWillpower ? "Willpower" : "Attack"} ${step.attack} against defense ${step.defense}`, withWillpower ? "willpower" : "attack", [step.enemyId], spot);
        }
        // The damage the strike placed comes before the next attack: say so when there is none.
        const rest = steps.slice(index + 1);
        const end = rest.findIndex((later) => later.kind === "strike" || later.kind === "attack");
        // Progress the attack placed on the enemy (stage 3 of The Drúadan Forest, Secrets of the Old Forest) is what it dealt: no "No damage" line after it.
        const placed = (end < 0 ? rest : rest.slice(0, end)).some((later) => (later.kind === "damage" || (later.kind === "progress" && (progressAttack(before) || damageIsProgress(before)))) && later.amount > 0 && (later.targetId === step.targetId || valeOf(later)?.for === step.targetId));
        // An undefended attack on Rescued Villagers (06067:B:1) damages no hero: the villager tokens it discards come in their own beat below.
        if (!placed) line(onVillagers(before, step.targetId) ? NO_HERO_DAMAGE : "No damage", null, [], spot && !onVillagers(before, step.targetId));
        // The enemy that takes no damage until he has attacked says why (The Fate of Wilderland).
        const shielded = !placed && step.side === "player" ? names.fate?.shielded(before, step.enemyId) : null;
        if (shielded) line(shielded, null, [step.enemyId]);
        return;
      }
      case "damage": {
        // The damage tokens put on Dead Villagers (06069:A:1) are told once, with the villager tokens that caused them (villagerLines).
        if (deadVillagers(after, step.targetId) || valeQuiet(step)) return;
        // A heal is a damage step with a negative amount (rr.damage).
        const vale = valeStepWords(step, names.card);
        // The tokens are on the card.
        line(vale ?? (step.amount < 0 ? `${-step.amount} damage healed on ${names.card(step.targetId)}` : `${step.amount} damage on ${names.card(step.targetId)}`), "damage", [step.targetId], vale == null && tokensShown(step.targetId));
        return;
      }
      case "destroy": {
        // A location placed facedown underneath The Havens Burn is hidden from now on: the line does not name it and rings no card (dcce.aflame).
        if (step.under) {
          line("A location burns and is placed facedown underneath The Havens Burn");
          return;
        }
        // A location leaves play explored or discarded, an enemy defeated, a character destroyed (left-play.ts).
        const verb = leftPlayVerb(before, steps, index, step.targetId, names.typeOf);
        line(`${names.card(step.targetId)} is ${verb}`, null, [step.targetId]);
        // The line has two rows: a card that left play is told before the numbers that did it.
        const last = current?.lines[current.lines.length - 1];
        if (last) last.lead = true;
        return;
      }
      case "reveal":
        // The Hazard a Discover revealed is told in Discover's own lines.
        if (steps.slice(0, index).some((earlier) => earlier.kind === "discover" && earlier.hazard === step.cardId) || valeQuiet(step)) return;
        // A card of the side quest deck (emce.side-quests) is revealed at the end of the planning phase, not by the staging step: it joins the staging area, and nothing cancels its When Revealed effect.
        if (before.cards[step.cardId]?.zone === "sideQuestDeck") {
          if (!current || current.title !== SIDE_QUEST_TITLE) open(3, SIDE_QUEST_TITLE, "plain");
          const cancel = names.revealed?.(step.cardId) ? " Its When Revealed effect cannot be canceled by player cards." : "";
          line(`Revealed ${names.card(step.cardId)} from the side quest deck: it is added to the staging area.${cancel}`, null, [step.cardId]);
          return;
        }
        // A card of The Steward's Fear's underworld stack, revealed because the location it lay under left play: the line says where it came from.
        const stackedUnder = underHost(before, step.cardId);
        if (stackedUnder) {
          if (!current || current.title !== UNDERWORLD_TITLE) open(2, UNDERWORLD_TITLE, "plain");
          line(releasedWords(names.card(step.cardId), names.card(stackedUnder)), null, [step.cardId]);
          return;
        }
        if (!current || current.rank !== 3 || current.whole) open(3, "Staging", "plain");
        const valeReveal = valeStepWords(step, names.card);
        // An enemy or a location stands in its row; a treachery is in the discard pile, so its name is told.
        line(valeReveal ?? `Revealed ${names.card(step.cardId)}`, null, [], valeReveal == null && onTable(step.cardId));
        // The first treachery of a round, while a stage bars canceling its When Revealed effect (19137:B:1).
        const first = firstTreacheryNote(after, step.cardId, names.card(step.cardId));
        if (first) line(first, null, [step.cardId]);
        // A treachery revealed while a safe location is active: its When Revealed effects are ignored (Across the Ettenmoors).
        const ignored = ignoredRevealNote(after, step.cardId, names.card);
        if (ignored) line(ignored, null, [step.cardId]);
        // A treachery that raises the Threat of the staging area for the phase says what it does (The Fate of Wilderland).
        const raised = names.fate?.revealed(after, step.cardId, before.phase === "Quest" && !steps.slice(0, index).some((earlier) => earlier.kind === "quest"));
        if (raised) line(raised, null, [step.cardId]);
        return;
      // The enemy was faceup when it was revealed: the line names it and the location it is facedown under now (dcce.grapple). A random Capture lies on a Wild Mûmak (17027:A:1): the Capture, the Mûmak and where it stands.
      case "grapple":
        staging(grappleLine(names.card(step.enemyId), names.card(step.locationId)), [step.locationId]);
        return;
      case "attachDrawn":
      case "claim":
      case "captive":
        staging(attachedWords(step, names.card, after.seatCount), [step.cardId, step.kind === "claim" ? step.heroId : step.hostId]);
        return;
      // The enemies grappled with a location that became the active location or was explored come out from under it, faceup, into the staging area (dcce.grapple).
      case "detach":
        if (!current || current.rank !== 2) open(2, "", "plain");
        line(detachLine(names.card(step.enemyId), names.card(step.locationId)), null, [step.enemyId]);
        return;
      case "engage": {
        if (joined.has(index) || turnedEngaged.has(step.enemyId)) return;
        const valeEngage = valeStepWords(step, names.card, null, { count: after.seatCount });
        tellEngage({ id: step.enemyId, name: names.card(step.enemyId), seat: step.seat, ...(after.ally === step.seat ? { ally: true as const } : {}) }, after.seatCount, manyEngaged, valeEngage, valeOf(step)?.by != null, { open, line: (text, mark, cards) => line(text, mark, cards, valeEngage == null && onTable(step.enemyId)), title: () => current?.title });
        const count = boarded.get(index);
        // The ship's ring follows this beat.
        if (count) line(boardingWords({ ship: names.card(step.enemyId), count, seat: step.seat, seats: after.seatCount }), null, [step.enemyId]);
        return;
      }
      case "returnToStaging": return void line(valeStepWords(step, names.card) ?? `${names.card(step.enemyId)} returns to the staging area`, null, [step.enemyId]);
      case "fortitudeTest":
        open(1, step.success ? "Fortitude test passed" : "Fortitude test failed", step.success ? "good" : "bad");
        line(`Willpower ${step.willpower} against ${plural(step.eyes, "Sauron's Eye icon")}`, "willpower");
        return;
      case "escapeTest":
        open(1, escapeResultTitle(step.success, step.seat, after.seatCount > 1), step.success ? "good" : "bad");
        line(escapeCountedWords(step.stat ?? "willpower", step.committed, step.escape), step.stat ?? "willpower");
        return;
      case "locateTest":
        open(1, locateResultTitle(step.success, step.seat, after.seatCount > 1), step.success ? "good" : "bad");
        // Each try: the hand card and the encounter card it discarded, and whether that card prints PASS (dwd.locate-test).
        step.dealtIds.forEach((dealt, at) => {
          const held = step.handIds[at];
          line(`${held ? `${names.card(held)} discarded, ` : ""}${names.card(dealt)} ${names.passes?.(dealt) ? "has PASS" : "has no PASS"}`, null, held ? [held, dealt] : [dealt]);
        });
        if (step.dealtIds.length === 0) line("No card discarded");
        return;
      case "raceTest":
        open(1, raceTestTitle(step.stat, step.success), step.success ? "good" : "bad");
        line(raceTestLine(step, names.card, after.seatCount > 1 ? `Player ${step.seat + 1}` : null), step.stat, step.characterId ? [step.characterId] : undefined);
        return;
      case "hideTest":
        open(1, step.success ? "Hide test passed" : "Hide test failed", step.success ? "good" : "bad");
        line(`Willpower ${step.willpower} against threat ${step.threat}`, "willpower");
        return;
      // A revealed card a stage's own effect canceled (Trapped Inside a Barrow, 148004:B:1): which stage did it and what was discarded.
      case "cancel":
        if (!step.by) return;
        if (!current || current.rank !== 3 || current.whole) open(3, "Staging", "plain");
        line(`${names.card(step.by)}: ${names.card(step.cardId)} is canceled and discarded`, null, [step.cardId]);
        return;
      case "eliminate":
        open(0, `Player ${step.seat + 1} is eliminated`, "bad").lines.push(...[eliminationWords(after, step.seat, (seat) => lastHeroesDestroyed(before, steps, seat))].flatMap((text) => (text ? [{ text, mark: null }] : [])));
        return;
      // Discover X (emce.discover): one beat for the look and one for each result, kept together and last; the cards that went to the discard pile lie in the look strip on the last beat (the Hazard's own reveal is not told again).
      case "discover": {
        open(3, discoverTitle(step.looked.length), "plain").whole = true;
        const rest = step.looked.filter((id) => id !== step.loot && id !== step.hazard);
        const loot = step.loot ? { id: step.loot, name: names.card(step.loot) } : null;
        // A Hazard that is not in the staging area after the step was a treachery: resolved and discarded, not added to staging.
        const hazard = step.hazard ? { id: step.hazard, name: names.card(step.hazard), staged: after.cards[step.hazard]?.zone === "staging" } : null;
        for (const beat of discoverLines({ location: { id: step.locationId, name: names.card(step.locationId) }, looked: step.looked.length, loot, hazard, rest })) line(beat.text, null, beat.cards);
        close();
        return;
      }
      // A Growing Threat sets a card of the discard pile aside (12167:A:2): the card, and what winning does with it.
      case "setAsideForPool":
        if (!current || current.rank !== 3 || current.whole) open(3, "Staging", "plain");
        line(`${names.card(step.sourceId)} sets ${names.card(step.cardId)} aside`, null, [step.cardId]);
        line(POOL_COPY);
        return;
      // Poison and unconscious (hob.venom-poison, hob.unconscious-characters): the character's table pill and its turn follow each line.
      case "poison": return void line(poisonLine(names.card(step.targetId), step.count, step.of), null, [step.targetId]);
      case "discardedRandom": return void line(discardedRandomWords(names.card(step.cardId), after.seatCount > 1 ? `Player ${step.seat + 1}` : null), null, [step.cardId]);
      case "deckDiscard": return void line(deckDiscardWords(step.count, after.seatCount > 1 ? `Player ${step.seat + 1}` : null), null, []);
      case "flipsOver": return void line(`${names.card(step.cardId)} flips over`, null, [step.cardId]);
      case "exhaust": return; // one banner group in readouts/eorl/gap.ts gapBeats, not a line each
      case "unconscious": return void line(unconsciousLine(names.card(step.targetId), step.ready === true), null, [step.targetId]);
      case "resetEncounterDeck":
        line("The encounter discard pile is shuffled into the encounter deck", null, [], true);
        return;
      case "reshuffleDeck": return void line(reshuffleWords(step.deck), null, [], true);
      // Beneath the Sands' Track keyword and the Search objective's flips (hrd.track): the discarded cards lie in the look strip.
      case "track": case "searchFlip":
        tellTrack(step, names.card, { open, line, close });
        return;
    }
  });

  // The villager tokens of Encounter at Amon Dîn that moved or were discarded in this intent, and the defeat of stage 2B that Ghulat holds: no step of their own.
  const villagers = villagerLines(before, after, names.card);
  if (villagers.length > 0) groups.push({ rank: 8, title: VILLAGERS_TITLE, tone: "plain", lines: villagers.map((text) => ({ text, mark: null })), early: true });
  // The locations a player took control of or lost in this intent (Assault on Osgiliath): the location is moved by the engine without a step.
  const control = controlChanges(before, after).map((change) => changeWords(change, after.seatCount, names.card(change.id)));
  if (control.length > 0) groups.push({ rank: 8, title: "", tone: "plain", lines: control.map((text) => ({ text, mark: null })), firm: true });
  // The hidden cards of The Blood of Gondor taken or turned in this intent: a count and a name only once a card is faceup, never a facedown card. It leads the banner (rank 3, before the engage and damage lines), and tells each enemy it turned under its own turn line.
  if (hidden) groups.push({ rank: 3, title: HIDDEN_TITLE, tone: "plain", lines: hiddenLines(hidden, names.card).map((text) => ({ text, mark: null })) });
  const held = heldBeat(before, after);
  if (held) groups.push({ rank: 8, title: held.title, tone: "plain", lines: held.lines.map((text) => ({ text, mark: null })) });

  // A stage of Mount Gundabad's quest deck flipped to side B at the beginning of the quest phase, or bypassed (emce.bypassing): no step of its own.
  const stage = stageBeats(before, after, { card: stageNamed, ...(names.mustBypass ? { mustBypass: names.mustBypass } : {}), ...(names.atStaging ? { atStaging: names.atStaging } : {}) });
  if (stage) groups.push({ rank: stage.rank, title: stage.title, tone: "plain", lines: stage.lines.map((text) => ({ text, mark: null })) });

  // Where the objective of The Fate of Wilderland stands after progress moved on it, and the resources on the card that counts them.
  for (const beat of names.fate?.beats(before, after) ?? []) groups.push({ rank: beat.rank, title: beat.title, tone: "plain", lines: beat.lines.map((text) => ({ text, mark: null })) });

  // Travel leaves no step of its own: the location that became active from staging. Once stages are separate each seat has an active location of its own (`Seat.active`), and in two-handed play the line names the seat that traveled.
  if (after.separate === true && before.separate === true) {
    for (let seat = 0; seat < after.seatCount; seat += 1) {
      const arrived = after.seats[seat]?.active;
      if (!arrived || arrived === before.seats[seat]?.active || !before.staging.includes(arrived)) continue;
      const who = after.seatCount > 1 ? `Player ${seat + 1} traveled` : "Traveled";
      groups.push({ rank: 1, title: `${who} to ${names.card(arrived)}`, tone: "plain", lines: [{ text: "It is the active location now", mark: null }], ...(drawn(seat) ? { seen: true as const } : {}) });
    }
    // An enemy sent to another seat's staging area out of an engagement area (Growing Threat's choice, its Shadow effect): where it went.
    for (let seat = 0; seat < after.seatCount; seat += 1) {
      for (const id of after.seats[seat]?.staging ?? []) {
        const was = before.cards[id];
        if (was?.zone !== "engaged" || was.controller == null || was.controller === seat) continue;
        groups.push({ rank: 5, title: `${names.card(id)} leaves ${seatInText(after, was.controller)}`, tone: "plain", lines: [{ text: after.seatCount > 1 ? `It is in ${seatOwns(after, seat)} staging area now` : "It is in the staging area now", mark: null }], ...(drawn(seat) ? { seen: true as const } : {}) });
      }
    }
  } else if (after.activeLocation && after.activeLocation !== before.activeLocation && after.activeLocation !== before.secondActiveLocation && before.staging.includes(after.activeLocation)) {
    groups.push({ rank: 1, title: `Traveled to ${names.card(after.activeLocation)}`, tone: "plain", lines: [{ text: "It is the active location now", mark: null }], seen: true });
  }

  // The beats no step tells (the Underworld's takes, the Orcs' advance, a return to stage 3B) read the two states (store/state-beats.ts).
  groups.push(...stateBeats(before, after, names.card, steps, names.back));

  // The lean telling drops what the table shows, and with it a group that has nothing else to say (its title too: "Staging", "… engages").
  const untold = groups.filter((group) => !group.seen).map((group) => ({ ...group, lines: group.lines.filter((told) => !told.seen), bare: group.lines.length === 0 }));
  return { full: compose(groups, MOST), lean: compose(untold.filter((group) => group.lines.length > 0 || group.bare), null) };
}

const plainLine = ({ text, mark, cards }: Told): MomentLine => ({ text, mark, ...(cards ? { cards } : {}) });

// One moment from its groups: the lead (the lowest rank) gives the title and the tone, the others follow with their titles as lines. `most` cuts the lines of the full telling; the lean one is never cut.
function compose(groups: readonly Group[], most: number | null): Moment | null {
  const shown = groups.filter((group) => group.lines.length > 0 || group.title !== "");
  if (shown.length === 0) return null;
  // A whole group (Discover's) comes last and is never cut: its last line lays the look strip.
  const flow = shown.filter((group) => !group.whole);
  const lead = [...(flow.length > 0 ? flow : shown)].sort((a, b) => a.rank - b.rank)[0] ?? shown[0];
  if (!lead) return null;
  const told = (group: Group): MomentLine[] => (group === lead || !group.title ? group.lines.map(plainLine) : [{ text: group.title, mark: null }, ...group.lines.map(plainLine)]);
  const rest = flow.filter((group) => group !== lead);
  const ordered = flow.includes(lead) ? [lead, ...rest.filter((group) => group.early), ...rest.filter((group) => !group.early)] : [];
  // A firm group's lines stay whole, so the cut takes the others' (the line that says who took control of the location a quest just explored is never behind "more in the log").
  const firm = ordered.filter((group) => group.firm).flatMap(told);
  const loose = ordered.filter((group) => !group.firm).flatMap(told);
  // The lean telling, never cut, leads with the lines marked `lead`; a title that became a line keeps its place among the rest.
  const flowLines: Told[] = ordered.filter((group) => !group.firm).flatMap((group) => (group === lead || !group.title ? group.lines : group.brief && most == null ? [{ text: group.brief, mark: null }] : [{ text: group.title, mark: null }, ...group.lines]));
  const kept = most == null ? [...flowLines.filter((told) => told.lead), ...flowLines.filter((told) => !told.lead)].map(plainLine) : loose.slice(0, Math.max(most - firm.length, 1));
  kept.push(...firm);
  const cut = most == null ? 0 : loose.length - (kept.length - firm.length);
  if (cut > 0) kept.push({ text: `And ${cut} more in the log`, mark: null });
  return { title: lead.title || "This turn", tone: lead.tone, lines: [...kept, ...shown.filter((group) => group.whole).flatMap(told)], search: shown.flatMap((group) => group.brief ?? []).join(" · ") || undefined };
}

/**
 * The round in a few lines, for the banner when it ends: each seat's threat from the start of the round to its end, the
 * progress placed, the damage players' cards took and enemies took, the enemies defeated and the cards drawn. Every number is
 * a sum of the engine's own steps. `after` is the state the round ended in.
 */
export function roundSummary(round: number, steps: readonly EngineStep[], after: ScenarioState, isPlayerCard: (cardId: string) => boolean): Moment | null {
  if (steps.length === 0) return null;
  const lines: MomentLine[] = [];
  for (let seat = 0; seat < after.seatCount; seat += 1) {
    const raised = steps.reduce((sum, step) => sum + (step.kind === "threat" && step.seat === seat ? step.amount : 0), 0);
    const end = after.seats[seat]?.threat ?? 0;
    if (raised !== 0) lines.push({ text: `${seatWord(after, seat)} ${end - raised} → ${end}`, mark: "threat" });
  }
  const progress = steps.reduce((sum, step) => sum + (step.kind === "progress" && step.amount > 0 ? step.amount : 0), 0);
  if (progress > 0) lines.push({ text: `${progress} progress placed`, mark: "progress" });
  const taken = steps.reduce((sum, step) => sum + (step.kind === "damage" && step.amount > 0 && isPlayerCard(step.targetId) ? step.amount : 0), 0);
  const dealt = steps.reduce((sum, step) => sum + (step.kind === "damage" && step.amount > 0 && !isPlayerCard(step.targetId) ? step.amount : 0), 0);
  if (taken > 0 || dealt > 0) lines.push({ text: `${taken} damage taken, ${dealt} dealt`, mark: "damage" });
  const defeated = steps.filter((step) => step.kind === "destroy" && !isPlayerCard(step.targetId)).length;
  if (defeated > 0) lines.push({ text: `${defeated} encounter ${defeated === 1 ? "card" : "cards"} defeated or explored`, mark: null });
  const drawn = steps.filter((step) => step.kind === "draw").length;
  if (drawn > 0) lines.push({ text: `${drawn} ${drawn === 1 ? "card" : "cards"} drawn`, mark: null });
  return { title: `Round ${round} ends`, tone: "plain", lines };
}
