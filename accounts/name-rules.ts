// The display name a player picks (docs/plans/online-multiplayer.md, Decisions, A display name): what the server accepts and the key two names are compared by.
import { NAME_MAX, NAME_MIN } from "./limits.ts";

/** Why a name was refused. */
export type NameFault = "too_short" | "too_long" | "characters" | "spaces";

/** Letters and digits of any script, and inside the name a space, a hyphen and an apostrophe. A combining mark that no letter absorbs (NFKC joins `e` and an accent) is refused. */
const ALLOWED = /^[\p{L}\p{Nd}][\p{L}\p{Nd} '-]*$/u;
const ENDS = /[\p{L}\p{Nd}]$/u;

/**
 * A name as it is stored: trimmed, NFKC-normalised, the typographic apostrophe made the plain one. At most one inner space. Null with the fault when it is refused.
 * Length counts characters, not bytes.
 */
export function readName(value: unknown): { name: string } | { fault: NameFault } {
  if (typeof value !== "string") return { fault: "characters" };
  // The text is cut before it is normalised, so a huge string costs nothing.
  const name = value.slice(0, 200).normalize("NFKC").replace(/’/g, "'").trim();
  const length = [...name].length;
  if (length < NAME_MIN) return { fault: "too_short" };
  if (length > NAME_MAX) return { fault: "too_long" };
  if (!ALLOWED.test(name) || !ENDS.test(name)) return { fault: "characters" };
  if ((name.match(/ /g) ?? []).length > 1) return { fault: "spaces" };
  return { name };
}

/** The look-alikes the key folds together: a digit or a letter of another script that reads as a Latin letter. Not a full confusables table: a name that passes is still the player's to choose. */
const LOOK_ALIKES: Readonly<Record<string, string>> = {
  "0": "o",
  "1": "l",
  i: "l",
  "5": "s",
  // The dotless i, and the Cyrillic and Greek letters that are drawn like a Latin one.
  "ı": "l",
  "а": "a",
  "е": "e",
  "о": "o",
  "р": "p",
  "с": "c",
  "х": "x",
  "у": "y",
  "і": "l",
  "ј": "j",
  "ѕ": "s",
  "ο": "o",
};

/**
 * The key two names are compared by: NFKC, lower case, accents taken off, the look-alikes of `LOOK_ALIKES` folded, and the space, hyphen and apostrophe left out. `Frodo`, `FRODO`, `Fr0d0`
 * and `Frodó` have one key; so do `Bilbo` and `BiIbo`. A fold is made after the lower case, so `I` and `l` and `1` meet.
 */
export function nameKey(name: string): string {
  const plain = name.normalize("NFKC").toLowerCase().normalize("NFD").replace(/\p{M}/gu, "").replace(/[ '-]/g, "");
  return [...plain].map((char) => LOOK_ALIKES[char] ?? char).join("");
}
