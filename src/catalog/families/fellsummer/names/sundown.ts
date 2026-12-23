// The words Sundown on the Shire adds to the shared schemas (names.ts gathers them): `CONDITIONS` are the `is` of the condition `fell`, `AMOUNTS` the amount key `fell`, `PICKS` the pick filter `fell`. The hooks `condition`, `amount`, `pick` and `pool` of
// src/rules/families/fellsummer/sundown/ read them. A name starts with `sundown` so that two scenarios never share one. No imports: the schema files read this one while they load.
export const CONDITIONS = ["sundownEarly", "sundownSunset", "sundownLate", "sundownNight", "sundownPackHunts"] as const satisfies readonly string[];
export const AMOUNTS = [] as const satisfies readonly string[];
export const PICKS = [] as const satisfies readonly string[];
