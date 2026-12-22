// The verbs, triggers and stat flags only Secrets of the Old Forest (secrets-of-the-old-forest) adds to effect records. fellsummer.ts spreads them into the family's manifest; src/rules/families/fellsummer/oldforest/ runs them. A verb that pushes effects or asks a player in a
// Shadow line is flagged `runsInFrame`, one a quest card's Setup uses `setupRuns` (../../verb-flags.ts). Each entry has a comment that says what the engine does.
import type { VerbSchema } from "../../family-manifest.ts";

export const VERBS = [] as const satisfies readonly VerbSchema[];
export const TRIGGERS = [] as const satisfies readonly string[];
export const FLAGS = [] as const satisfies readonly string[];
