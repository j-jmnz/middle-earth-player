import { z } from "zod";

import { ALLOWABLE_CHECKS } from "./checks.ts";

// data/overrides-es.json: the hand work on the Spanish card text (docs/architecture.md, Spanish card text). A row that no longer does anything fails the build, so the file holds only what is needed.
export const FIELDS = ["name", "nameB", "text", "shadow", "textB"] as const;

export const spanishOverridesSchema = z.strictObject({
  /** Each English trait with its one Spanish word. A trait with no clear word is left out, and its cards show English traits. */
  traits: z.record(z.string(), z.string().min(1)),
  /** A wrong letter or word of the site's record: `from` stands once in the field. */
  corrections: z.array(z.strictObject({ code: z.string(), field: z.enum(FIELDS), from: z.string().min(1), to: z.string(), reason: z.string().min(1) })),
  /** A card a person read: the checks its text fails and why it is right all the same. */
  allow: z.array(z.strictObject({ code: z.string(), checks: z.array(z.enum(ALLOWABLE_CHECKS)).min(1), reason: z.string().min(1) })),
  /** A card a person read and found wrong, which no check sees: its name or its text stays English. */
  hold: z.array(z.strictObject({ code: z.string(), part: z.enum(["name", "text"]), reason: z.string().min(1) })),
});

export type SpanishOverrides = z.infer<typeof spanishOverridesSchema>;

export const NO_OVERRIDES: SpanishOverrides = { traits: {}, corrections: [], allow: [], hold: [] };
