// The words Secrets of the Old Forest adds to the shared schemas (names.ts gathers them): `CONDITIONS` are the `is` of the condition `fell`, `AMOUNTS` the amount key `fell`, `PICKS` the pick filter `fell`. The hooks `condition`, `amount`, `pick` and `pool` of
// src/rules/families/fellsummer/oldforest/ read them. A name starts with `oldforest` so that two scenarios never share one. No imports: the schema files read this one while they load.
export const CONDITIONS = [] as const satisfies readonly string[];
export const AMOUNTS = [] as const satisfies readonly string[];
// `oldforestLocation`: a location (an enemy pick of one that is also an enemy keeps only it). `oldforestNotActive`: not an active location.
export const PICKS = ["oldforestLocation", "oldforestNotActive"] as const satisfies readonly string[];
