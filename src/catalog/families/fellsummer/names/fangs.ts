// The words Fangs in the Dark adds to the shared schemas (names.ts gathers them): `CONDITIONS` are the `is` of the condition `fell`, `AMOUNTS` the amount key `fell`, `PICKS` the pick filter `fell`. The hooks `condition`, `amount`, `pick` and `pool` of
// src/rules/families/fellsummer/fangs/ read them. A name starts with `fangs` so that two scenarios never share one. No imports: the schema files read this one while they load.
// `fangsBreeDeckHasCards`: the Bree-landers deck holds a card to reveal (alep.bree-landers-deck). `fangsSeatPicked`: the effect's last step chose a player (309066:A:1).
export const CONDITIONS = ["fangsBreeDeckHasCards", "fangsSeatPicked"] as const satisfies readonly string[];
// `fangsBreeAllies`: the allies the Bree-landers player controls (309064:A:1).
export const AMOUNTS = ["fangsBreeAllies"] as const satisfies readonly string[];
export const PICKS = [] as const satisfies readonly string[];
