import type { Condition, Effect, Instruction } from "../../../catalog/boundary.ts";

// The encounter cards of The Glittering Caves 304113 to 304129 (docs/scenarios/oaths-of-the-rohirrim/the-glittering-caves.md, Helm Hammerhand and the pack's encounter cards). Rules: alep.caves-movement, alep.cave, rr.shadow-effects, rr.forced, rr.explored, rr.travel (data/rules/entries.json).
const HOLD = "whileSourceInPlay";
const HELM = "304112";
const NOT_MOVED: Condition = { kind: "cave", where: "moved", is: false };
const ATTACKER_PLUS = (amount: Extract<Instruction, { verb: "ModifyStat" }>["amount"]): Instruction => ({ verb: "ModifyStat", stat: "attack", amount, until: "endOfAttack", target: "attacker" });
const stat = (name: Extract<Instruction, { verb: "ModifyStat" }>["stat"]): Instruction => ({ verb: "ModifyStat", stat: name, amount: 1, until: HOLD, target: "self" });
const SHADOW_BLOCK: Effect["timing"] = "shadow";

function shade(code: string): Effect[] {
  return [
    // A:1: the engagement cost is 30 less in an engagement check against a player whose token has not moved this round. A:2: no damage while engaged with such a player.
    { id: `${code}:constant:1`, cardCode: code, lines: [`${code}:A:1`], timing: "constant", instructions: [stat("lessEngagementVsUnmoved")] },
    { id: `${code}:constant:2`, cardCode: code, lines: [`${code}:A:2`], timing: "constant", condition: { kind: "cave", where: "engagedUnmoved" }, instructions: [stat("cannotTakeDamage")] },
  ];
}

function radiant(code: string): Effect[] {
  return [
    // A:2 Forced: after it is explored it is dealt facedown to Helm as a shadow card. A:3 Shadow: +1 Attack for each shadow card dealt to the attacker; a character destroyed raises the defending player's threat by 2.
    { id: `${code}:forced:1`, cardCode: code, lines: [`${code}:A:2`], timing: "forced", trigger: "leftPlay", subject: "self", condition: { kind: "subjectExplored" }, instructions: [{ verb: "DealToHelm", code: HELM }] },
    { id: `${code}:shadow:1`, cardCode: code, lines: [`${code}:A:3`], timing: SHADOW_BLOCK, instructions: [ATTACKER_PLUS({ stat: "shadowCards", of: "attacker" }), { verb: "AfterAttack", instructions: [{ verb: "RaiseThreat", amount: 2, who: "actor", when: { kind: "x", min: 1 } }] }] },
  ];
}

const FEAR_DAMAGE: Instruction = {
  verb: "ForEachPlayer",
  order: "firstFirst",
  instructions: [
    { verb: "Each", pick: { type: "character", control: "you", state: "exhausted" }, instructions: [{ verb: "DamageCard", amount: 1, target: "picked" }], when: { kind: "cave", where: "helmNear" } },
    { verb: "Each", pick: { type: "enemy", control: "any", trait: "Dunland", engaged: "you" }, instructions: [{ verb: "DamageCard", amount: 1, target: "picked" }], when: { kind: "cave", where: "helmNear" } },
  ],
};

function fear(code: string): Effect {
  return { id: `${code}:whenRevealed:1`, cardCode: code, lines: [`${code}:A:1`], timing: "whenRevealed", instructions: [FEAR_DAMAGE, { verb: "MoveHelm", to: "nearest" }] };
}
function echoes(code: string): Effect {
  return { id: `${code}:whenRevealed:1`, cardCode: code, lines: [`${code}:A:1`], timing: "whenRevealed", instructions: [{ verb: "MoveHelm", to: "nearest" }, { verb: "HelmAttacks", code: HELM, surgeIfNone: true }] };
}

export const KIT_RECORDS: readonly Effect[] = [
  // 304113 Lurking Ghûl. In the staging area it gains: Forced: after a player moves it makes an immediate attack against that player (limit once per round).
  { id: "304113:forced:1", cardCode: "304113", lines: ["304113:A:1"], timing: "forced", trigger: "playerMoved", condition: { kind: "sourceIn", zone: "staging" }, limit: "oncePerRound", instructions: [{ verb: "AttackFromStaging", target: "self", who: "eventSeat" }] },
  // 304114 Small Stream. Travel: each player discards a card at random. Travel Action from the victory display: a player at a Stream cave removes it from the game to move to an adjacent cave. Shadow: +1 Attack; no move this round, another shadow card.
  { id: "304114:travel:1", cardCode: "304114", lines: ["304114:A:1"], timing: "travel", instructions: [{ verb: "DiscardRandomFromHand", amount: 1, who: "eachSeat", travelCost: true }] },
  { id: "304114:action:1", cardCode: "304114", lines: ["304114:A:2"], timing: "action", fromVictory: true, anyPlayer: true, condition: { kind: "all", conditions: [{ kind: "phase", is: "Travel" }, { kind: "cave", where: "atStream" }, { kind: "cave", where: "canMoveAdjacent" }] }, instructions: [{ verb: "MovePlayerToken", to: "adjacent" }, { verb: "RemoveSourceFromGame" }] },
  { id: "304114:shadow:1", cardCode: "304114", lines: ["304114:A:3"], timing: SHADOW_BLOCK, instructions: [ATTACKER_PLUS(1), { verb: "DealShadow", additional: true, when: NOT_MOVED }] },
  // 304115 Wonders of Aglarond. Forced: after it leaves play, 4 progress on a cave with no player token and an encounter card is revealed. Shadow: Helm moves a cave toward the nearest player or the defending player raises their threat by 2.
  { id: "304115:forced:1", cardCode: "304115", lines: ["304115:A:1"], timing: "forced", trigger: "leftPlay", subject: "self", instructions: [{ verb: "PlaceProgressOnCave", amount: 4 }, { verb: "RevealEncounter", who: "firstPlayer" }] },
  { id: "304115:shadow:1", cardCode: "304115", lines: ["304115:A:2"], timing: SHADOW_BLOCK, instructions: [{ verb: "Choose", who: "actor", options: [{ id: "helm", requires: { kind: "cave", where: "helmCanStep" }, instructions: [{ verb: "MoveHelm", to: "nearest" }] }, { id: "threat", instructions: [{ verb: "RaiseThreat", amount: 2, who: "actor" }] }] }] },
  // 304116 Alluring Paths. The players must travel here when no location is active. Forced: after it leaves play Helm, at a player's cave, moves to the next player's cave. Shadow: no move this round, the attacker attacks again after this attack.
  { id: "304116:constant:1", cardCode: "304116", lines: ["304116:A:1"], timing: "constant", instructions: [{ verb: "Restrict", what: "travelOnly" }] },
  { id: "304116:forced:1", cardCode: "304116", lines: ["304116:A:2"], timing: "forced", trigger: "leftPlay", subject: "self", condition: { kind: "cave", where: "helmAtPlayer" }, instructions: [{ verb: "MoveHelm", to: "nextPlayer" }] },
  { id: "304116:shadow:1", cardCode: "304116", lines: ["304116:A:3"], timing: SHADOW_BLOCK, instructions: [{ verb: "ImmediateAttack", afterThis: true, when: NOT_MOVED }] },
  // 304117 Guard the Entrance! When Revealed: each player raises their threat by the number of caves connected to their cave. Shadow: discard a resource from each of your heroes.
  { id: "304117:whenRevealed:1", cardCode: "304117", lines: ["304117:A:1"], timing: "whenRevealed", instructions: [{ verb: "ForEachPlayer", order: "firstFirst", instructions: [{ verb: "RaiseThreat", amount: { connectedCaves: true }, who: "actor" }] }] },
  { id: "304117:shadow:1", cardCode: "304117", lines: ["304117:A:2"], timing: SHADOW_BLOCK, instructions: [{ verb: "Each", pick: { type: "hero", control: "you" }, instructions: [{ verb: "DiscardResources", amount: 1, target: "picked" }] }] },
  ...shade("304118"),
  ...shade("304119"),
  ...shade("304120"),
  ...radiant("304121"),
  ...radiant("304122"),
  ...radiant("304123"),
  fear("304124"),
  fear("304125"),
  fear("304126"),
  echoes("304127"),
  echoes("304128"),
  // 304129 Twisting Paths. When Revealed: attached faceup to a cave; it counts as an attachment with a Travel Action: a player at the cave discards it to swap the cave with an adjacent cave. Shadow: resolve its When Revealed.
  { id: "304129:whenRevealed:1", cardCode: "304129", lines: ["304129:A:2"], timing: "whenRevealed", instructions: [{ verb: "AttachToCave" }] },
  { id: "304129:action:1", cardCode: "304129", lines: ["304129:A:2"], timing: "action", anyPlayer: true, cost: { kind: "discardSelf" }, condition: { kind: "all", conditions: [{ kind: "phase", is: "Travel" }, { kind: "cave", where: "atSource" }] }, instructions: [{ verb: "SwapCaves" }] },
  { id: "304129:shadow:1", cardCode: "304129", lines: ["304129:A:3"], timing: SHADOW_BLOCK, instructions: [{ verb: "ResolveWhenRevealed", card: "self" }] },
];
