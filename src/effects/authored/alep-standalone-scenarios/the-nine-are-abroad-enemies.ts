import type { Condition, Effect } from "../../../catalog/boundary.ts";

// The eight enemies of The Nine are Abroad (501027 to 501034). Readings: docs/scenarios/alep-standalone-scenarios/the-nine-are-abroad.md (Readings). "While not engaged, place this card on X" is a constant record whose
// PlaceOnRegion the family reads when the enemy is revealed and when it returns to the staging area (families/alep-standalone/regions/hooks.ts, placeOnReveal); the Rumor effects of the last four engage the enemy with the first player, who then chooses where the token goes.
const WHILE = { until: "whileSourceInPlay" } as const;
const ARNOR = "501002";
const RHOVANION = "501003";
const ERIADOR = "501005";
const ENEDWAITH = "501007";
const THE_OUTLANDS = "501009";
const GONDOR = "501010";
type Region = string;
const place = (code: string, where: Region | "current", line = `${code}:A:1`): Effect => ({
  id: `${code}:constant:1`,
  cardCode: code,
  lines: [line],
  timing: "constant",
  instructions: [{ verb: "PlaceOnRegion", where: where === "current" ? "current" : { code: where } }],
});
// "Rumor: The first player engages this enemy. Choose either the region <a> or <b> of your current region and place 1 resource token on it."
const engagingRumor = (code: string, line: string, first: "north" | "east" | "northeast" | "southeast", second: "south" | "west" | "southwest" | "northwest"): Effect => ({
  id: `${code}:triggered:1`,
  cardCode: code,
  lines: [line],
  timing: "triggered",
  trigger: "rumorChosen",
  instructions: [{ verb: "MoveEncounterCard", card: "self", to: "engaged" }, { verb: "PlaceRegionTokens", amount: 1, where: { oneOf: [first, second] } }],
});
const NO_SHADOW_EFFECT_YET: Condition = { kind: "flag", stat: "shadowEffectDealt", holder: "self", is: false };
// "Dealt a shadow card with a shadow effect this round" is read when it attacks, after the shadow cards are dealt and before the defender is declared: one such card is enough, a blank one beside it does not matter.
const HAS_SHADOW_EFFECT: Condition = { kind: "shadowEffectDealt" };

export const ENEMY_RECORDS: readonly Effect[] = [
  // 501027 Johnny Goblin-fingers. A:1 lies on Eriador. A:2 Forced: when he is defeated your group investigates rumors. A:3 Shadow: reveal him.
  place("501027", ERIADOR),
  { id: "501027:forced:1", cardCode: "501027", lines: ["501027:A:2"], timing: "forced", trigger: "enemyDestroyed", subject: "self", instructions: [{ verb: "InvestigateRumors" }] },
  { id: "501027:shadow:1", cardCode: "501027", lines: ["501027:A:3"], timing: "shadow", instructions: [{ verb: "RevealCard", card: "self" }] },

  // 501028 Pursuing Wargs. A:1 lies on the current region. A:2 it takes no combat damage unless it has been dealt a shadow card with a shadow effect this round (the flag is set when an attack starts with at least one such card dealt). A:3 Shadow: engage it.
  place("501028", "current"),
  { id: "501028:constant:2", cardCode: "501028", lines: ["501028:A:2"], timing: "constant", condition: NO_SHADOW_EFFECT_YET, instructions: [{ verb: "ModifyStat", stat: "combatDamageCanceled", amount: 1, ...WHILE, target: "self" }] },
  { id: "501028:forced:1", cardCode: "501028", lines: ["501028:A:2"], timing: "forced", trigger: "attacks", subject: "self", condition: HAS_SHADOW_EFFECT, instructions: [{ verb: "ModifyStat", stat: "shadowEffectDealt", amount: 1, until: "endOfRound", target: "self" }] },
  { id: "501028:shadow:1", cardCode: "501028", lines: ["501028:A:3"], timing: "shadow", instructions: [{ verb: "EngageShadowCard" }] },

  // 501029 Roaming Easterling. A:1 lies on Rhovanion. A:2 +2 Attack unless it entered play this round. A:3 Rumor.
  place("501029", RHOVANION),
  { id: "501029:constant:2", cardCode: "501029", lines: ["501029:A:2"], timing: "constant", condition: { kind: "flag", stat: "enteredThisRound", holder: "self", is: false }, instructions: [{ verb: "ModifyStat", stat: "attack", amount: 2, ...WHILE, target: "self" }] },
  engagingRumor("501029", "501029:A:3", "north", "south"),

  // 501030 South Downs Troll. A:1 lies on Eriador. A:2 excess combat damage it deals raises the defending player's threat. A:3 Shadow: the attacker gets +1 Attack; if the attack destroys a character, it makes an additional attack against you.
  place("501030", ERIADOR),
  { id: "501030:constant:2", cardCode: "501030", lines: ["501030:A:2"], timing: "constant", instructions: [{ verb: "ModifyStat", stat: "excessToThreat", amount: 1, ...WHILE, target: "self" }] },
  {
    id: "501030:shadow:1",
    cardCode: "501030",
    lines: ["501030:A:3"],
    timing: "shadow",
    instructions: [{ verb: "ModifyStat", stat: "attack", amount: 1, until: "endOfAttack", target: "attacker" }, { verb: "AfterAttack", instructions: [{ verb: "ImmediateAttackBy", target: "self", when: { kind: "x", min: 1 } }] }],
  },

  // 501031 Barrow-wight. A:1 lies on Arnor. A:2 characters attacking or defending it use their Willpower in place of Attack and Defense (the attack side is the flag Spectral reads; the defense side is the Willpower defense against a Wight, the Trait it prints). A:3 Rumor.
  place("501031", ARNOR),
  {
    id: "501031:constant:2",
    cardCode: "501031",
    lines: ["501031:A:2"],
    timing: "constant",
    instructions: [{ verb: "ModifyStat", stat: "attackedByWillpower", amount: 1, ...WHILE, target: "self" }, { verb: "ModifyStat", stat: "defenseFromWillpower", amount: 1, ...WHILE, holders: { type: "character", control: "any" }, when: { kind: "defendingAgainst", trait: "Wight" } }],
  },
  engagingRumor("501031", "501031:A:3", "east", "west"),

  // 501032 Dunlending Warband. A:1 lies on Enedwaith. A:2 X (its Attack and its hit points) is the cards in the fullest hand. A:3 Shadow: 1 damage to the defending character.
  place("501032", ENEDWAITH),
  { id: "501032:constant:2", cardCode: "501032", lines: ["501032:A:2"], timing: "constant", instructions: [{ verb: "ModifyStat", stat: "attack", amount: { handMost: true }, ...WHILE, target: "self" }, { verb: "ModifyStat", stat: "hitPoints", amount: { handMost: true }, ...WHILE, target: "self" }] },
  { id: "501032:shadow:1", cardCode: "501032", lines: ["501032:A:3"], timing: "shadow", instructions: [{ verb: "DamageCard", amount: 1, target: "defender" }] },

  // 501033 Morgul Scout. A:1 lies on Gondor. A:2 Forced: after it is destroyed, reveal an encounter card. A:3 Rumor.
  place("501033", GONDOR),
  { id: "501033:forced:1", cardCode: "501033", lines: ["501033:A:2"], timing: "forced", trigger: "enemyDestroyed", subject: "self", instructions: [{ verb: "RevealEncounter" }] },
  engagingRumor("501033", "501033:A:3", "northeast", "southwest"),

  // 501034 Anfalas Pillager. A:1 lies on The Outlands and gets +1 Defense for each resource token on it. A:2 Forced: after it attacks, 1 resource moves from a hero you control to it. A:3 Rumor.
  place("501034", THE_OUTLANDS),
  { id: "501034:constant:2", cardCode: "501034", lines: ["501034:A:1"], timing: "constant", instructions: [{ verb: "ModifyStat", stat: "defense", amount: { stat: "resources", of: "self" }, ...WHILE, target: "self" }] },
  {
    id: "501034:forced:1",
    cardCode: "501034",
    lines: ["501034:A:2"],
    timing: "forced",
    trigger: "attackResolved",
    subject: "self",
    instructions: [{ verb: "Pick", pick: { type: "hero", control: "you", hasResources: true } }, { verb: "Pick", pick: { type: "enemy", control: "any", isSource: true, staging: true } }, { verb: "MoveResources", amount: 1 }],
  },
  engagingRumor("501034", "501034:A:3", "southeast", "northwest"),
];
