import type { Condition, Instruction, ModifierStat, PickSpec, SimpleInstruction } from "../../../catalog/boundary.ts";

// The pieces the records of Mustering of the Rohirrim share (mustering-of-the-rohirrim.ts, mustering-of-the-rohirrim-quest.ts, mustering-of-the-rohirrim-side-quests.ts). This file holds no record, so the authored barrel leaves it out.
// The readings of each line are in docs/scenarios/oaths-of-the-rohirrim/mustering-of-the-rohirrim.md; the engine is the eorl family's (src/rules/families/eorl/massing).
export const MASSING = "305168";
export const STAGE_1 = "305179";
export const STAGE_2 = "305180";
export const STAGE_3 = "305181";
export const ASSASSIN_AT_EDORAS = "305165";
export const ROAD_TO_RUIN = "305166";
export const WINTER_IN_WESTEMNET = "305167";
export const ORC_HOST_REMNANT = "305160";
export const IRENSAGA = "305164";
export const ORATORS_HALL = "305175";

/** "Place 1 damage token on Massing at the Isen." */
export const PLACE_TOKEN: SimpleInstruction = { verb: "PlaceDamageOn", code: MASSING, amount: 1 };
/** "Remove 1 damage token from Massing at the Isen" (nothing happens with none on it). */
export const REMOVE_TOKEN: SimpleInstruction = { verb: "RemoveDamageFrom", code: MASSING, amount: 1 };
/** A token can come off Massing at the Isen: the card is in play with at least 1 damage token on it. */
export const TOKEN_ON_MASSING: Condition = { kind: "canPick", pick: { type: "card", control: "any", staging: true, names: ["Massing at the Isen"], damaged: true } };

// The `as never` of the two nesting helpers below: the nested Instruction union is too wide for the checker to compare (TS2590, src/catalog/effect-schema.ts), as in the other authored kits.
/** "Either place 1 damage token on Massing at the Isen, or <the other option>": the chooser is the actor (the defending player for an enemy's Forced or Shadow effect, the player in turn for a When Revealed). */
export const EITHER_TOKEN_OR = (id: string, instructions: readonly Instruction[]): Instruction => ({
  verb: "Choose",
  who: "actor",
  options: [{ id: "token", instructions: [PLACE_TOKEN] }, { id, instructions: [...instructions] as never }],
});

/** "This effect cannot be canceled": the record's own condition, which always holds. */
export const CANNOT_BE_CANCELED: Condition = { kind: "count", pick: { type: "hero", control: "any" }, min: 0 };

export const EACH_PLAYER = (instructions: readonly Instruction[]): Instruction => ({ verb: "ForEachPlayer", order: "firstFirst", instructions: instructions as never });
export const FIRST_PLAYER: Condition = { kind: "firstPlayer" };
export const NOT_FIRST_PLAYER: Condition = { kind: "firstPlayer", is: false };
/** "Each other player reveals an encounter card." */
export const OTHERS_REVEAL: Instruction = EACH_PLAYER([{ verb: "RevealEncounter", when: NOT_FIRST_PLAYER }]);

export const ASSASSIN_ENEMY: PickSpec = { type: "enemy", control: "any", staging: true, trait: "Assassin" };
export const ROHAN_ENEMY: PickSpec = { type: "enemy", control: "any", staging: true, trait: "Rohan" };
export const ANY_ENEMY: PickSpec = { type: "enemy", control: "any", staging: true };

export const SELF_FLAG = (stat: ModifierStat, amount = 1): Instruction => ({ verb: "ModifyStat", stat, amount, until: "whileSourceInPlay", target: "self" });
