// The words the shared encounter sets of the cycle add to the shared schemas (names.ts gathers them; names/pies.ts says what each list is). Their hooks are in src/rules/families/fellsummer/shared/.
// The source enemy has a shadow card of the card type `name` (307036:A:1).
export const CONDITIONS = ["sharedShadowType"] as const satisfies readonly string[];
export const AMOUNTS = [] as const satisfies readonly string[];
// sharedEngagedWithDefender: an enemy engaged with the player the source is attacking (307043:A:1).
// A card whose printed cost matches the top card of the picking player's discard pile (307042:A:1).
export const PICKS = ["sharedMatchingDiscarded", "sharedEngagedWithDefender"] as const satisfies readonly string[];
