// The words The Brandywine Pursuit adds to the shared schemas (names.ts gathers them): `CONDITIONS` are the `is` of the condition `fell`, `AMOUNTS` the amount key `fell`, `PICKS` the pick filter `fell`. The hooks `condition`, `amount`, `pick` and `pool` of
// src/rules/families/fellsummer/brandywine/ read them. A name starts with `brandywine` so that two scenarios never share one. No imports: the schema files read this one while they load.
export const CONDITIONS = [] as const satisfies readonly string[];
export const AMOUNTS = [] as const satisfies readonly string[];
export const PICKS = [] as const satisfies readonly string[];
