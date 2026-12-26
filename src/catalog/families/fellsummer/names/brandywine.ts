// The words The Brandywine Pursuit adds to the shared schemas (names.ts gathers them): `CONDITIONS` are the `is` of the condition `fell`, `AMOUNTS` the amount key `fell`, `PICKS` the pick filter `fell`. The hooks `condition`, `amount`, `pick` and `pool` of
// src/rules/families/fellsummer/brandywine/ read them. A name starts with `brandywine` so that two scenarios never share one. No imports: the schema files read this one while they load.
// `brandywineActiveExplored`: an active location was explored this round; `brandywineNoneExplored`: none was. `brandywineCanRemove` (`min`): the acting player's Raft holds that many tokens, or Sarn Ford turns the removal into damage. `brandywineCanRemoveActive`: the same for the active location's Threat.
// `brandywineRaftRoom`: the acting player can take one more character without passing the Raft's limit. `brandywineAllyCanEnter`: their hand holds an ally with printed cost 3 or lower that can enter play now (310088:A:2).
export const CONDITIONS = ["brandywineActiveExplored", "brandywineNoneExplored", "brandywineCanRemove", "brandywineCanRemoveActive", "brandywineRaftRoom", "brandywineAllyCanEnter", "brandywineRaftEmpties", "brandywineRaftEmptiesActive"] as const satisfies readonly string[];
export const AMOUNTS = [] as const satisfies readonly string[];
// `brandywineRaftEmpties` (`min`) and `brandywineRaftEmptiesActive`: removing that many tokens (the active location's Threat) leaves the Raft at 0; the choice words warn with them (src/play/words/asks).
// `brandywineLeaves`: a character whose leaving costs the game or the player: Drogo, or its controller's only hero (the same words warn with it).
// `brandywineRaftFodder`: a card counted by the Raft's limit that its controller can discard to get under it; Drogo only when nothing else is.
// `brandywineAllyItemMount`: an ally, or a card with the Item or Mount trait (310095:A:2).
export const PICKS = ["brandywineRaftFodder", "brandywineAllyItemMount", "brandywineLeaves"] as const satisfies readonly string[];
