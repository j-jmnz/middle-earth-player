// What a revealed card's own When Revealed says and does, for its line under it and the panel beside a card that waits for a tap (docs/design-system-table.md,
// Motion, Reveal; store/reveal-words.ts, motion/reveal-panel.tsx): the printed paragraphs that start "When Revealed", the lasting effects its records add in
// the preview's words (cards/card-effects.ts), and whether its records change nothing a step does not tell. Pure: the screen hands over the context and the text.
import type { Effect, Instruction } from "../../catalog/boundary.ts";
import type { ReduceContext } from "../../rules/engine/reduce.ts";
import { effectsOf } from "../../rules/windows/listen.ts";

import { STAT_WORD, UNTIL, type BadgeStat } from "../cards/card-effects.ts";

/**
 * A revealed card's When Revealed: `text`, its printed paragraphs (null for a card with none); `lasting`, each lasting effect its records add ("+1 Threat to
 * each enemy and location in staging until the end of the phase"); `quiet`, true when every change its records can make is a step the log tells, so a reveal
 * whose steps tell nothing changed nothing.
 */
export type RevealFacts = { text: string | null; lasting: readonly string[]; quiet: boolean };

export const NO_FACTS: RevealFacts = { text: null, lasting: [], quiet: false };

/** The printed paragraphs of a card's text that start "When Revealed", or null. */
export function whenRevealedText(text: string | null): string | null {
  const kept = (text ?? "").split(/\n+/).map((part) => part.trim()).filter((part) => /^When Revealed\b/i.test(part));
  return kept.length > 0 ? kept.join("\n") : null;
}

// The verbs whose every change is a step the log tells (threat raised, damage dealt), and those that only hold others.
const TOLD = new Set(["RaiseThreat", "DamageEach", "DamageCard"]);
const HOLDS = new Set(["ForEachPlayer", "Each"]);

// The holders a ModifyStat names by its target, in words.
const TARGETS: Readonly<Record<string, string>> = {
  self: "itself",
  stagingCards: "each enemy and location in staging",
  stagingLocations: "each location in staging",
  questingCharacters: "each questing character",
  enemies: "each enemy",
  heroes: "each hero",
  characters: "each character",
  allies: "each ally",
};
const PICK_KEYS = new Set(["type", "control", "stagingOnly", "committed"]);
const KNOWN_KEYS = new Set(["verb", "stat", "amount", "until", "target", "holders"]);

type Modify = { stat: BadgeStat; amount: number; until: keyof typeof UNTIL; who: string };

// A ModifyStat whose number, holders and length can all be said plainly; null for any other (a condition, a Trait, a count, a flag).
function modifyOf(instruction: Instruction): Modify | null {
  if (instruction.verb !== "ModifyStat") return null;
  if (Object.keys(instruction).some((key) => !KNOWN_KEYS.has(key))) return null;
  if (typeof instruction.amount !== "number" || !(instruction.stat in STAT_WORD)) return null;
  const holders = instruction.holders as Record<string, unknown> | undefined;
  let who: string | null = null;
  if (holders) {
    if (Object.keys(holders).some((key) => !PICK_KEYS.has(key)) || (holders.control ?? "any") !== "any" || typeof holders.type !== "string") return null;
    who = `each ${holders.committed === true ? "committed " : ""}${holders.type}${holders.stagingOnly === true ? " in staging" : ""}`;
  } else who = TARGETS[instruction.target ?? "self"] ?? null;
  return who == null ? null : { stat: instruction.stat as BadgeStat, amount: instruction.amount, until: instruction.until, who };
}

// "+1 Threat to each enemy and location in staging until the end of the phase": two holders with the same change are said once ("each enemy and location").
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
    return `${modify.amount >= 0 ? "+" : ""}${modify.amount} ${STAT_WORD[modify.stat]} to ${joined} ${UNTIL[modify.until]}`;
  });
}

// "each enemy in staging" and "each location in staging" as "each enemy and location in staging".
function joinEach(a: string, b: string): string {
  const tail = " in staging";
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
      if (instruction.verb === "ModifyStat" || !(TOLD.has(instruction.verb) || HOLDS.has(instruction.verb))) quiet = false;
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
