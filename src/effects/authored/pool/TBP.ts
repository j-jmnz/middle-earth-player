import type { Condition, Effect, PickSpec } from "../../../catalog/boundary.ts";

import { stagingTrap } from "../families/attachments.ts";

// Records for the TBP (The Brandywine Pursuit, ALeP) player cards (data/cards/TBP.json, 310074 to 310084): the Drúedain heroes, allies and attachments. The mechanics only the ALeP packs print are in src/catalog/families/fellsummer.ts;
// side B of Masters of the Forest (310084) is in families/player-objectives.ts. docs/scenarios/alep-player-cards.md, The Brandywine Pursuit, holds the readings.
const STAGING_LOCATION: PickSpec = { type: "location", control: "any", staging: true, stagingOnly: true };
const THREAT_20: Condition = { kind: "threat", max: 20 };
const ACTIVE_THREAT_4: Condition = { kind: "fellActiveThreat", min: 4 };
const BOTH: Condition = { kind: "all", conditions: [THREAT_20, ACTIVE_THREAT_4] };
const LORE_ENCOUNTER_ATTACHMENT: PickSpec = { type: "attachment", control: "any", sphere: "lore", hostedBy: "encounter" };
const WOSE_OR_SCOUT: PickSpec = { type: "character", control: "any", traits: ["Wose", "Scout"], state: "exhausted" };
// "Gets +1 X while your threat is 20 or less, and +1 X while the active location has at least 4 Threat. If both are true, ... also gains Y": three constants on one line.
const twoBonuses = (code: string, stat: "defense" | "attack", gain: "sentinel" | "ranged"): Effect[] => [
  { id: `${code}:constant:1`, cardCode: code, lines: [`${code}:A:1`], timing: "constant", condition: THREAT_20, instructions: [{ verb: "ModifyStat", stat, amount: 1, until: "whileSourceInPlay", target: "self" }] },
  { id: `${code}:constant:2`, cardCode: code, lines: [`${code}:A:1`], timing: "constant", condition: ACTIVE_THREAT_4, instructions: [{ verb: "ModifyStat", stat, amount: 1, until: "whileSourceInPlay", target: "self" }] },
  { id: `${code}:constant:3`, cardCode: code, lines: [`${code}:A:1`], timing: "constant", condition: BOTH, instructions: [{ verb: "ModifyStat", stat: gain, amount: 1, until: "whileSourceInPlay", target: "self" }] },
];

export const RECORDS: readonly Effect[] = [
  // 310074 Ghân-buri-Ghân: the top 10 of the encounter deck are searched for a location, which is revealed; the encounter deck is shuffled; then the top 10 of the player's deck are searched for a Lore attachment, which is played for no cost (a Trap goes into the staging area, `placed`).
  { id: "310074:action:1", cardCode: "310074", lines: ["310074:A:1"], timing: "action", limit: "oncePerRound", condition: { kind: "phase", is: "Planning" }, instructions: [
    { verb: "SearchReveal", type: "location", top: 10, who: "actor", full: true },
    { verb: "ShuffleEncounterDeck" },
    { verb: "PlayFrom", pick: { type: "card", control: "you", from: "deck", top: 10, cardType: "attachment", sphere: "lore" }, free: true, placed: true, when: { kind: "thenResolves" } },
    { verb: "ShuffleDeck", when: { kind: "thenResolves" } },
  ] },
  // 310075 Ose-bori-Ose: the played Lore attachment is on no character (unattached, or on an enemy, a location, a quest).
  { id: "310075:response:1", cardCode: "310075", lines: ["310075:A:1"], timing: "response", trigger: "played", eventSeat: "you", subject: { type: "card", control: "you", cardType: "attachment", sphere: "lore" }, condition: { kind: "matches", card: "subject", pick: { type: "attachment", control: "any", notOnCharacter: true } }, instructions: [{ verb: "ModifyStat", stat: "threatConsidered", amount: 20, until: "endOfRound", target: "actorSeat" }] },
  ...twoBonuses("310076", "defense", "sentinel"),
  // 310077 Mushroom Gatherer (Secrecy 1 is a keyword).
  { id: "310077:action:1", cardCode: "310077", lines: ["310077:A:2"], timing: "action", cost: { kind: "exhaustSelf" }, condition: { kind: "phase", is: "Refresh" }, instructions: [{ verb: "Choose", who: "actor", options: [
    { id: "damage", requires: { kind: "canPick", pick: { type: "enemy", control: "any", staging: true } }, instructions: [{ verb: "Pick", pick: { type: "enemy", control: "any", staging: true } }, { verb: "DamageCard", amount: 1, target: "picked" }] },
    { id: "heal", requires: { kind: "canPick", pick: { type: "character", control: "any", damaged: true } }, instructions: [{ verb: "Pick", pick: { type: "character", control: "any", damaged: true } }, { verb: "Heal", amount: 1, target: "picked" }] },
  ] }] },
  // 310078 Drû-buri-Drû: a Lore attachment on an enemy or a location goes to another card it may be attached to (Reattach).
  { id: "310078:response:1", cardCode: "310078", lines: ["310078:A:1"], timing: "response", trigger: "endOfPhase", cost: { kind: "exhaustSelf" }, condition: { kind: "canPick", pick: LORE_ENCOUNTER_ATTACHMENT }, instructions: [{ verb: "Pick", pick: LORE_ENCOUNTER_ATTACHMENT }, { verb: "Reattach", card: "picked", to: "encounterCard" }] },
  // 310079 Drúedain Seer (Secrecy 1 is a keyword).
  { id: "310079:response:1", cardCode: "310079", lines: ["310079:A:2"], timing: "response", trigger: "committed", subject: "self", condition: { kind: "all", conditions: [{ kind: "canPick", pick: STAGING_LOCATION }, { kind: "canPick", pick: WOSE_OR_SCOUT }] }, instructions: [{ verb: "Pick", pick: STAGING_LOCATION }, { verb: "PlaceAttributeToken", stat: "threat", target: "picked" }, { verb: "Pick", pick: WOSE_OR_SCOUT }, { verb: "Ready", target: "picked" }] },
  ...twoBonuses("310080", "attack", "ranged"),
  // 310081 Poisoned Darts: a staging Trap, as Ranger Spikes (05017); the damage the host would take is greater by 1.
  ...stagingTrap("310081", "310081:A:1", "310081:A:2"),
  { id: "310081:constant:2", cardCode: "310081", lines: ["310081:A:3"], timing: "constant", condition: { kind: "matches", card: "host", pick: { type: "enemy", control: "any" } }, instructions: [{ verb: "ModifyStat", stat: "damageIncreaseOffer", amount: 1, until: "whileSourceInPlay", target: "host" }] },
  // "Response: When the attached enemy would take any amount of damage, increase that amount by 1.": optional, offered once the damage is placed and before the enemy is destroyed by it.
  { id: "310081:response:1", cardCode: "310081", lines: ["310081:A:3"], timing: "response", trigger: "damageDealt", subject: "host", instructions: [{ verb: "IncreaseDamageDealt", amount: 1 }] },
  // 310082 Púkel-man: the attached location or enemy has +1 Threat, and at the end of the round the location takes 1 progress or the enemy 1 damage.
  { id: "310082:constant:1", cardCode: "310082", lines: ["310082:A:1"], timing: "constant", instructions: [{ verb: "AttachesTo", hosts: [{ type: "location", control: "any" }, { type: "enemy", control: "any", staging: true }] }, { verb: "ModifyStat", stat: "threat", amount: 1, until: "whileSourceInPlay", target: "host" }] },
  { id: "310082:response:1", cardCode: "310082", lines: ["310082:A:2"], timing: "response", trigger: "endOfRound", instructions: [{ verb: "PlaceProgressOn", amount: 1, target: "host", when: { kind: "matches", card: "host", pick: { type: "location", control: "any" } } }, { verb: "DamageCard", amount: 1, target: "host", when: { kind: "matches", card: "host", pick: { type: "enemy", control: "any", staging: true } } }] },
  // 310083 Chieftain's Staff (A:1 is the template's).
  { id: "310083:constant:2", cardCode: "310083", lines: ["310083:A:2"], timing: "constant", condition: ACTIVE_THREAT_4, instructions: [{ verb: "ModifyStat", stat: "willpower", amount: 1, until: "whileSourceInPlay", holders: { type: "character", control: "you", trait: "Wose" } }] },
  { id: "310083:action:1", cardCode: "310083", lines: ["310083:A:3"], timing: "action", cost: { kind: "exhaustSelf" }, condition: { kind: "all", conditions: [{ kind: "phase", is: "Planning" }, { kind: "canPick", pick: STAGING_LOCATION }] }, instructions: [{ verb: "Pick", pick: STAGING_LOCATION }, { verb: "PlaceAttributeToken", stat: "threat", target: "picked" }, { verb: "ReduceNextCost", pick: { type: "card", control: "you", sphere: "lore" }, amount: 1, until: "endOfPhase" }] },
];

export const REPLACES: readonly string[] = [];
