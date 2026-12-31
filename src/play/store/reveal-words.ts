// The line under a revealed card while it is shown large and the panel beside a card that waits for a tap (docs/design-system-table.md, Motion,
// Reveal; motion/reveal-panel.tsx): which card of the tap's reveals it is, what its own steps did, in the words the last move's line and the log use
// (outcome.ts), and what its own When Revealed says and does: the printed paragraphs that start "When Revealed", the lasting effects its records add in
// the preview's words (cards/card-effects.ts, words/instruction.ts), and whether its records change nothing a step does not tell. Pure: the screen
// hands over the context and the text, so a test reads it.
import type { Effect, Instruction, ModifierUntil } from "../../catalog/boundary.ts";
import type { EngineStep } from "../../rules/core/intents.ts";
import type { ScenarioState } from "../../rules/core/state.ts";
import type { ReduceContext } from "../../rules/engine/reduce.ts";
import { effectsOf } from "../../rules/windows/listen.ts";

import { STAT_WORD, type BadgeStat } from "../cards/card-effects.ts";
import { statChangeOf } from "../words/instruction.ts";
import { UNTIL } from "../words/list.ts";
import { momentOf } from "./outcome.ts";
import { seatInText } from "../words/seat.ts";

/**
 * A revealed card's When Revealed: `text`, its printed paragraphs (null for a card with none); `lasting`, each lasting effect its records add ("+1 Threat to
 * each enemy and location in the staging area until the end of the phase"); `quiet`, true when every change its records can make is a step the log tells, so a reveal
 * whose steps tell nothing changed nothing.
 */
export type RevealFacts = { text: string | null; lasting: readonly string[]; quiet: boolean };

/** The printed paragraphs of a card's text that start "When Revealed", or null. */
export function whenRevealedText(text: string | null): string | null {
  const kept = (text ?? "").split(/\n+/).map((part) => part.trim()).filter((part) => /^When Revealed\b/i.test(part));
  return kept.length > 0 ? kept.join("\n") : null;
}

/**
 * The verbs whose every change is a step the log tells (a threat raised, damage dealt), with the kind of that step. The last move's words
 * (store/outcome.ts, momentOf) tell each of those kinds; reveal-words.test.ts holds the two in line.
 */
export const TOLD: Readonly<Record<string, EngineStep["kind"]>> = { RaiseThreat: "threat", DamageEach: "damage", DamageCard: "damage" };
// The verbs that only hold others.
const HOLDS = new Set(["ForEachPlayer", "Each"]);

// The keys of a ModifyStat its words say; one with any other (a condition, a Trait, a count, a flag) is not said.
const KNOWN_KEYS = new Set(["verb", "stat", "amount", "until", "target", "holders"]);

type Modify = { stat: BadgeStat; amount: string; until: ModifierUntil; who: string };

// A ModifyStat whose number, holders and length can all be said plainly, in an instruction's words (words/instruction.ts, statChangeOf); null for any other.
function modifyOf(instruction: Instruction): Modify | null {
  if (instruction.verb !== "ModifyStat") return null;
  if (Object.keys(instruction).some((key) => !KNOWN_KEYS.has(key)) || !(instruction.stat in STAT_WORD)) return null;
  const change = statChangeOf(instruction);
  // "it" is a card reference these words cannot name.
  if (change.who == null || change.who === "it" || change.amount == null) return null;
  return { stat: instruction.stat as BadgeStat, amount: change.amount, until: instruction.until, who: change.who };
}

// "+1 Threat to each enemy and location in the staging area until the end of the phase": two holders with the same change are said once ("each enemy and location").
function lastingWords(modifies: readonly Modify[]): string[] {
  const out: { key: string; who: string[]; modify: Modify }[] = [];
  for (const modify of modifies) {
    const key = `${modify.stat}|${modify.amount}|${modify.until}`;
    const same = out.find((entry) => entry.key === key);
    if (same) same.who.push(modify.who);
    else out.push({ key, who: [modify.who], modify });
  }
  return out.map(({ who, modify }) => {
    const joined = who.length === 2 && who.every((part) => part.startsWith("each ")) ? joinEach(who[0] ?? "", who[1] ?? "") : who.join(" and ");
    return `${modify.amount} ${STAT_WORD[modify.stat]} to ${joined} ${UNTIL[modify.until]}`;
  });
}

// "each enemy in the staging area" and "each location in the staging area" as "each enemy and location in the staging area".
function joinEach(a: string, b: string): string {
  const tail = " in the staging area";
  if (a.endsWith(tail) && b.endsWith(tail)) return `${a.slice(0, -tail.length)} and ${b.slice("each ".length)}`;
  return `${a} and ${b}`;
}

/** The facts of a card's When Revealed records (their `whenRevealed` timing) and printed text. */
export function factsOf(records: readonly Effect[], text: string | null): RevealFacts {
  const own = records.filter((record) => record.timing === "whenRevealed");
  const modifies: Modify[] = [];
  let quiet = own.length > 0;
  const walk = (instructions: readonly Instruction[]) => {
    for (const instruction of instructions) {
      const modify = modifyOf(instruction);
      if (modify) {
        modifies.push(modify);
        quiet = false;
        continue;
      }
      if (instruction.verb === "ModifyStat" || !(instruction.verb in TOLD || HOLDS.has(instruction.verb))) quiet = false;
      const inner = (instruction as { instructions?: readonly Instruction[] }).instructions;
      if (inner) walk(inner);
    }
  };
  for (const record of own) {
    // A record that runs only on a condition may not have run: nothing is said of it.
    if ("condition" in record && record.condition != null) quiet = false;
    else walk(record.instructions);
  }
  return { text: whenRevealedText(text), lasting: lastingWords(modifies), quiet };
}

/** The facts of a card code's When Revealed, from the context's records. */
export function revealFacts(ctx: Pick<ReduceContext, "effects">, code: string, text: string | null): RevealFacts {
  return factsOf(effectsOf(ctx, code), text);
}

/** The line of a card whose When Revealed still waits for the player's answer after the intent: the dock or a sheet asks it. */
export const RESOLVING = "Resolving: answer the question shown";

/** The line of a card whose When Revealed ran and whose records change nothing a step does not tell (quiet). */
export const CHANGED_NOTHING = "Resolved, no change";

/** What the line reads of a reveal (motion/reveal.ts, Reveal): the card, the state before the intent that revealed it, the state that intent left and its own steps. */
// `searcher`: the seat whose searched cards may be named (log/search-words.ts, searcherOf).
export type Revealed = { cardId: string; before: ScenarioState; after: ScenarioState; steps: readonly EngineStep[]; searcher?: number };

// Where the card is once the intent is resolved, for a reveal whose steps have no words of their own.
function placeWords(reveal: Revealed): string {
  const card = reveal.after.cards[reveal.cardId];
  switch (card?.zone) {
    case "staging":
      return "Added to the staging area";
    case "engaged":
      return reveal.after.seatCount > 1 && card.controller != null ? `Engages ${seatInText(reveal.after, card.controller)}` : "Engages you";
    case "activeLocation":
    case "secondActiveLocation":
      return "Becomes the active location";
    case "encounterDiscard":
      return "Discarded";
    case "victory":
      return "Added to the victory display";
    default:
      return "Revealed";
  }
}

// The telling of the reveal's own steps. Both states are the one before the intent, so no fact the telling reads from the change of
// state (a skipped phase, a quest that went back: state-beats.ts) is told under each card; the log holds the whole intent's telling.
function tellOwn(reveal: Revealed, card: (cardId: string) => string): string[] {
  return (momentOf(reveal.before, reveal.before, reveal.steps, { card, searcher: reveal.searcher })?.lines ?? []).map((line) => line.text);
}

// Whether the card's When Revealed resolved in the intent (its frame was pushed), and whether it still waits on the stack after it.
function ran(reveal: Revealed): boolean {
  return reveal.steps.some((step) => step.kind === "push" && step.frame === "whenRevealed" && step.cardId === reveal.cardId);
}
function resolving(reveal: Revealed): boolean {
  return reveal.after.stack.some((frame) => frame.frame === "whenRevealed" && frame.cardId === reveal.cardId);
}

/**
 * What a revealed card did, one sentence a step: the telling of its own steps; "Resolving" while its When Revealed waits for an answer; or, when the
 * steps have no words, what its When Revealed records did (`facts`: a lasting effect it added, or that it changed nothing) and then where it went.
 * A lasting effect is said when it holds after the intent, or when the phase or round moved on and it may have ended with it.
 */
export function revealLines(reveal: Revealed, card: (cardId: string) => string, facts?: RevealFacts | null): string[] {
  const lines = tellOwn(reveal, card);
  if (resolving(reveal)) return [...lines, RESOLVING];
  if (lines.length > 0) return lines;
  const place = placeWords(reveal);
  if (!facts || !ran(reveal)) return [place];
  const holds = reveal.after.modifiers.some((modifier) => modifier.sourceId === reveal.cardId);
  const moved = reveal.after.phase !== reveal.before.phase || reveal.after.round !== reveal.before.round;
  if (facts.lasting.length > 0 && (holds || moved)) return [...facts.lasting, place];
  return facts.quiet ? [CHANGED_NOTHING, place] : [place];
}

/**
 * The line as drawn: "1 of 2 · " when the tap revealed more than one card, then as many of its sentences as `fits` allows (two at most),
 * and "+n more" for the rest. With no room for even the first sentence it is cut with an ellipsis, and "+n more" still follows it.
 */
export function revealCaption(index: number, count: number, lines: readonly string[], fits: (text: string) => boolean): string {
  const lead = count > 1 ? `${index + 1} of ${count} · ` : "";
  for (const take of [2, 1]) {
    const shown = lines.slice(0, take);
    if (shown.length < take && take > 1) continue;
    const rest = lines.length - shown.length;
    const text = `${lead}${shown.join(" · ")}${rest > 0 ? ` · +${rest} more` : ""}`;
    if (fits(text)) return text;
  }
  const more = lines.length > 1 ? ` · +${lines.length - 1} more` : "";
  let text = `${lead}${lines[0] ?? ""}`;
  while (text.length > lead.length + 1 && !fits(`${text}…${more}`)) text = text.slice(0, -1);
  return `${text.trimEnd()}…${more}`;
}
