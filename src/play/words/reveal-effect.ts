// What a revealed card's own When Revealed says and does, for its line under it and the panel beside a card that waits for a tap (docs/design-system-table.md,
// Motion, Reveal; store/reveal-words.ts, motion/reveal-panel.tsx): the printed paragraphs that start "When Revealed", the lasting effects its records add in
// the preview's words (cards/card-effects.ts), and whether its records change nothing a step does not tell. Pure: the screen hands over the context and the text.
import type { Effect, Instruction, ModifierUntil } from "../../catalog/boundary.ts";
import type { EngineStep } from "../../rules/core/intents.ts";
import type { ReduceContext } from "../../rules/engine/reduce.ts";
import { effectsOf } from "../../rules/windows/listen.ts";

import { STAT_WORD, type BadgeStat } from "../cards/card-effects.ts";
import { statChangeOf } from "./instruction.ts";
import { UNTIL } from "./until.ts";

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
 * (store/outcome.ts, momentOf) tell each of those kinds; reveal-effect.test.ts holds the two in line.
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
