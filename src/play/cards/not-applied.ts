// The app's own "not applied" check (src/catalog/active-text.ts) over the effect records it ships and the printed-text
// ledger: which lines of a card no record reads, and what the player loses with them. One check for the table, the
// preview, the card screen, the pool, the deck screens and the briefing (docs/brief.md, Three layers).
import { inactiveCodes, textCheck, textLoss, unappliedLines, type CardLine, type TextCheck, type TextLoss } from "../../catalog/active-text.ts";
import type { Effect } from "../../catalog/boundary.ts";
import { shippedLedger } from "../../catalog/printed-ledger.ts";
import { EFFECTS } from "../../effects/index.ts";
import { wordsNow, type Words } from "../../ui/words/index.ts";

/** The loss in a few words, for a row's detail and the briefing: "Ability not applied", "Cannot be played". */
const lossWords = (loss: TextLoss, w: Words): string => (loss === "ability" ? w.notAppliedAbility : loss === "cannotPlay" ? w.notAppliedCannotPlay : w.notAppliedText);

const checks = new WeakMap<readonly Effect[], TextCheck>();

/** The check over these records (the reducer context's) and the shipped ledger, worked out once per record list. */
export function checkFor(effects: readonly Effect[]): TextCheck {
  let found = checks.get(effects);
  if (!found) {
    found = textCheck(effects, shippedLedger());
    checks.set(effects, found);
  }
  return found;
}

/** The check over the shipped records and ledger. */
export function shippedCheck(): TextCheck {
  return checkFor(EFFECTS);
}

export type NotApplied = { lines: readonly CardLine[]; loss: TextLoss; words: string };

/** What the app leaves unapplied on a card, and what that costs; null when it applies every line. */
export function notApplied(code: string, type: string | null | undefined, text: string | null | undefined, against: TextCheck = shippedCheck(), w: Words = wordsNow()): NotApplied | null {
  const lines = unappliedLines(code, text, against);
  if (lines.length === 0) return null;
  const loss = textLoss(type, code, against);
  return { lines, loss, words: lossWords(loss, w) };
}

/** The sentence under the "Not applied" eyebrow: what the card still does, and what it does not. */
export function lossSentence(loss: TextLoss, w: Words = wordsNow()): string {
  return loss === "ability" ? w.notAppliedAbilitySaid : loss === "cannotPlay" ? w.notAppliedCannotPlaySaid : w.notAppliedTextSaid;
}

/** The codes among these with a line the app does not apply. */
export function notAppliedCodes(texts: Iterable<readonly [string, string | null]>): ReadonlySet<string> {
  return inactiveCodes(texts, shippedCheck());
}


/**
 * What playing a card the app does not fully apply costs, said before it is confirmed: an attachment with no record attaches
 * and does nothing (the confirm arms on its first tap); an ally plays with its printed numbers. Null when every line is
 * applied. Events with no record are never offered (src/rules/player/planning.ts), so they have no caution.
 */
export function playCaution(code: string, type: string, text: string | null, cost: number, against: TextCheck = shippedCheck(), w: Words = wordsNow()): { words: string; armed: string | null } | null {
  const lines = unappliedLines(code, text, against);
  if ((type === "attachment" || type === "treasure") && !against.recorded.has(code) && lines.length > 0) {
    return cost > 0
      ? { words: w.notAppliedPayWords({ cost }), armed: w.notAppliedPayArmed({ cost }) }
      : { words: w.notAppliedNoEffectWords, armed: w.notAppliedNoEffectArmed };
  }
  // An ally with no text, or only keywords the engine reads (Ranged), loses nothing.
  if (type === "ally" && lines.length > 0) return { words: "Its ability is not applied: it plays with its printed numbers", armed: null };
  return null;
}

/** The few words a list row adds for a card the app does not fully apply: "Ability not applied", "Cannot be played". */
export function notAppliedWords(code: string, type: string | null | undefined, against: TextCheck = shippedCheck(), w: Words = wordsNow()): string {
  return lossWords(textLoss(type, code, against), w);
}
