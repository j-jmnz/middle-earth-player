// The menu words' types (docs/design-system.md, Settings): a word is a string, or a function when the sentence holds a value, so no call site
// builds a sentence by concatenation. Each Italian area file is typed against its English one, so a missing or extra key, or a function with
// other parameters, fails `pnpm typecheck`.

/** A sentence with values in it: the caller passes the values, the table builds the sentence in its language. */
export type WordFn = (...args: never[]) => string;
export type Word = string | WordFn;

/** The shape a translation of `T` must have: the same keys, a string where English has a string, the same function type where it has a function. */
export type WordsOf<T> = { [K in keyof T]: T[K] extends string ? string : T[K] };

/** The one plural helper: English and Italian both have one and other. */
export function plural(count: number, one: string, other: string): string {
  return count === 1 ? one : other;
}
