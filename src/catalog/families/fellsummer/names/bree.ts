// The words Strange News in Bree adds to the shared schemas (names.ts gathers them): `CONDITIONS` are the `is` of the condition `fell`, `AMOUNTS` the amount key `fell`, `PICKS` the pick filter `fell`. The hooks `condition`, `amount`, `pick` and `pool` of
// src/rules/families/fellsummer/bree/ read them. A name starts with `bree` so that two scenarios never share one. No imports: the schema files read this one while they load.
// `breeCanPayMore`: the actor has a hero who could pay 1 more resource for the card the event is about (308013:A:1).
// `breePlayedElsewhere`: the card the event is about was played from somewhere else than a hand. `breeTownTakes`: Control the Town can hold more progress (the Bree side holds at most 10). `breeTownOrLocationTakes`: that, or an active location takes the progress first. `breeTownDamageFits`: the first player's characters can take as much damage as Control the Town holds progress (308033:A:1).
export const CONDITIONS = ["breeCanPayMore", "breePlayedElsewhere", "breeTownTakes", "breeTownOrLocationTakes", "breeTownDamageFits"] as const satisfies readonly string[];
// `breeHalfSusie`: half of Susie the Spider's remaining hit points, rounded up (308012:A:2). `breeHighestCost`: the highest printed cost among the cards the first player controls (308013:A:2). `breeStashCost`: the highest printed cost among the cards under the source (308017:A:1).
export const AMOUNTS = ["breeHalfSusie", "breeHighestCost", "breeStashCost"] as const satisfies readonly string[];
// `breeStash`: the actor's own cards under the source (308017:A:2).
// `breeDamageable`: a card that can take damage.
export const PICKS = ["breeStash", "breeDamageable"] as const satisfies readonly string[];
