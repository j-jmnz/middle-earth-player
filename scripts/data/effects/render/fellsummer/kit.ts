// The shape of one Fell Summer part's words, the same for the shared sets and every scenario.
import type { Ctx, Obj } from "../kit.ts";
import type { Made, Samples, Templates } from "../family-kit.ts";

export type FellWords = {
  readonly templates: Templates;
  readonly samples: Samples;
  /** By the `is` of a `fell` condition: the words and the keys they read, `is` left out. */
  readonly conditions: Readonly<Record<string, (c: Obj, ctx: Ctx) => Made>>;
  readonly conditionSamples: readonly Obj[];
  /** By the name the amount key `fell` holds. */
  readonly amounts: Readonly<Record<string, string>>;
  /** By the name the pick filter `fell` holds: the qualifier the pick's noun phrase gains. */
  readonly picks: Readonly<Record<string, string>>;
  /** A pick of each name, for the read-fields check (read-fields-picks.test.ts). */
  readonly pickSamples: readonly Obj[];
  /** By a stat flag of the part: what it means, after the bare name (stat-notes.ts). */
  readonly statNotes?: Readonly<Record<string, string>>;
};
