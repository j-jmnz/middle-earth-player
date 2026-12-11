import type { Effect, PickSpec } from "../../../catalog/boundary.ts";

// Records for the TMoG (The Mirror of Galadriel, ALeP) player cards (data/cards/TMoG.json): the Gifts of Galadriel (505001 to 505004) and the contract The Gifts of Galadriel (505062). The mechanics only these ALeP packs print are in src/catalog/families/fellsummer.ts;
// docs/scenarios/alep-player-cards.md, The Mirror of Galadriel, holds the readings.
const HOST_HERO = { kind: "matches", card: "host", pick: { type: "hero", control: "any" } } as const;
const WEAPON_ON_HOST: PickSpec = { type: "attachment", control: "you", trait: "Weapon", attachedTo: "host", state: "ready" };

export const RECORDS: readonly Effect[] = [
  // 505001 Silver Belt: "Attach to a Silvan or Hobbit hero. Limit 1 per hero." Either Trait is enough; the Response is the one of Light-footed Steed (300016) without the ready.
  { id: "505001:constant:1", cardCode: "505001", lines: ["505001:A:1"], timing: "constant", instructions: [{ verb: "AttachesTo", hosts: [{ type: "hero", control: "any", trait: "Silvan" }, { type: "hero", control: "any", trait: "Hobbit" }], limitPerHost: true }] },
  { id: "505001:response:1", cardCode: "505001", lines: ["505001:A:2"], timing: "response", trigger: "leftPlay", subject: { type: "character", control: "you" }, cost: { kind: "exhaustSelf" }, condition: HOST_HERO, instructions: [{ verb: "ModifyStat", stat: "attack", amount: 1, until: "endOfRound", target: "host" }, { verb: "ModifyStat", stat: "defense", amount: 1, until: "endOfRound", target: "host" }] },
  // 505002 Phial of Galadriel (A:1 is the template's): the shadow effect of an attack made by an enemy engaged with the player who uses it is canceled, and the Phial is discarded as the cost.
  { id: "505002:response:1", cardCode: "505002", lines: ["505002:A:2"], timing: "response", trigger: "shadowPending", cost: { kind: "discardSelf" }, condition: { kind: "all", conditions: [HOST_HERO, { kind: "matches", card: "attacker", pick: { type: "enemy", control: "any", engaged: "you" } }] }, instructions: [{ verb: "CancelEffect" }, { verb: "ModifyStat", stat: "attack", amount: 1, until: "endOfPhase", target: "host" }, { verb: "ModifyStat", stat: "defense", amount: 1, until: "endOfPhase", target: "host" }] },
  // 505003 Golden Hair: "Limit 3 copies of Golden Hair in the victory display" bars the add of a fourth (the cost of the Action is that add, rr.cost); the Action also reduces the threat of its player.
  { id: "505003:constant:1", cardCode: "505003", lines: ["505003:A:1"], timing: "constant", instructions: [{ verb: "AttachesTo", host: { kind: "hero", trait: "Dwarf" } }, { verb: "VictoryLimit", copies: 3 }] },
  { id: "505003:action:1", cardCode: "505003", lines: ["505003:A:2"], timing: "action", cost: { kind: "addSelfToVictory" }, instructions: [{ verb: "LowerThreat", amount: 3, who: "actor" }] },
  // 505004 Sword-sheath (A:1 is the template's): after the attached hero attacks and destroys an enemy engaged with the player, the Sword-sheath (the cost) and a ready Weapon attachment on the hero (the first instruction, with a condition that it can be paid) exhaust to draw 1 card.
  { id: "505004:response:1", cardCode: "505004", lines: ["505004:A:2"], timing: "response", trigger: "attackDestroyedEngaged", subject: "host", eventSeat: "you", cost: { kind: "exhaustSelf" }, condition: { kind: "all", conditions: [HOST_HERO, { kind: "canPick", pick: WEAPON_ON_HOST }] }, instructions: [{ verb: "Pick", pick: WEAPON_ON_HOST }, { verb: "Exhaust", target: { kind: "picked" } }, { verb: "Draw", amount: 1 }] },
  // 505062 The Gifts of Galadriel. A:2: the contract is flipped as it is set up (the Setup effects of a contract run before the first round). A:1 (the deck's half and half) is a deckbuilding rule and B:2 (the attachment played on an otherwise ineligible character) are not recorded.
  { id: "505062:setup:1", cardCode: "505062", lines: ["505062:A:2"], timing: "setup", instructions: [{ verb: "FlipCard" }] },
  // 505062 B:1: Galadriel is played from the hand of the player for no cost and with no resource match.
  { id: "505062:action:1", cardCode: "505062", lines: ["505062:B:1"], timing: "action", instructions: [{ verb: "PlayFromHand", pick: { type: "ally", control: "you", names: ["Galadriel"] }, free: true, noMatch: true }] },
];

export const REPLACES: readonly string[] = [];
