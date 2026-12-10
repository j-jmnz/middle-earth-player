import type { Condition, Effect, Instruction, PickSpec } from "../../../catalog/boundary.ts";

import { AUTHORED_EFFECTS as ALDBURG } from "./the-aldburg-plot.ts";
import { copyLine, withCopies } from "../reprint.ts";
import { EACH_PLAYER } from "./blood-in-the-isen-kit.ts";
import { STAGES } from "./blood-in-the-isen-quest.ts";

// Records for Blood in the Isen (Oaths of the Rohirrim part 9, fan-made, no campaign card). Every line is read from the scan ledger (data/printed/oaths-of-the-rohirrim.json); a line a template already writes (pnpm data build) or another card prints word for word needs no record here.
// The three quest cards are in blood-in-the-isen-quest.ts. The tokens of the Fords objective, the check against them and the other verbs of the pack are the eorl family's (src/rules/families/eorl/isen); the readings of each line are in docs/scenarios/oaths-of-the-rohirrim/blood-in-the-isen.md.
// Rules: rr.forced, rr.objective-cards, rr.replacement-effects, rr.cannot, rr.first-player, rr.shadow-effects, rr.attachment-cards, rr.damage, rr.engaged (data/rules/entries.json).

const CHARACTER_YOU: PickSpec = { type: "character", control: "you" };
const DAMAGED_CHARACTER_YOU: PickSpec = { type: "character", control: "you", damaged: true };
const DIFFERENT_CHARACTER_YOU: PickSpec = { type: "character", control: "you", different: true };
const HIT_THREE = [1, 2, 3].flatMap(() => [{ verb: "Pick", pick: DIFFERENT_CHARACTER_YOU }, { verb: "DamageCard", amount: 1, target: "picked" }]);
const FORDS_HAS_TOKENS: Condition = { kind: "isen", where: "fordsTokens" };

// "Forced: After resolving the above Forced effect, if the total printed cost of all cards you control is greater than the number of resource tokens here, raise your threat by the difference. (Each player must resolve this effect.)"
const FORDS_CHECK: Instruction = EACH_PLAYER([{ verb: "RaiseThreat", amount: { fordsShortfall: true }, who: "actor" }]);

// "Forced: After <this enemy> engages you, either remove 1 resource token from the Fords objective, or <effect>" (306197:A:1) and the location's version (306200:A:2): the remove option is open while the objective holds a token.
const REMOVE_OR = (who: "actor" | "firstPlayer", id: string, requires: Condition | undefined, instructions: readonly Instruction[]): Instruction => ({
  verb: "Choose",
  who,
  options: [{ id: "remove", requires: FORDS_HAS_TOKENS, instructions: [{ verb: "RemoveFordsTokens", amount: 1 }] }, { id, ...(requires ? { requires } : {}), instructions: instructions as never }],
});

const ATTACKER_PLUS = (amount: number, when?: Condition): Instruction => ({ verb: "ModifyStat", stat: "attack", amount, until: "endOfAttack", target: "attacker", ...(when ? { when } : {}) });
const DUNLAND: PickSpec = { type: "enemy", control: "any", staging: true, trait: "Dunland" };

const REGULAR: readonly (Effect | ReturnType<typeof copyLine>)[] = [
  // 306192 Ealdwulf. A:2 +2 hit points for each resource token on him. A:3 while he is in play a token removed from Hasty Pursuit moves to him instead.
  { id: "306192:constant:1", cardCode: "306192", lines: ["306192:A:2"], timing: "constant", instructions: [{ verb: "ModifyStat", stat: "hitPoints", amount: { stat: "resources", of: "self", times: 2 }, until: "whileSourceInPlay", target: "self" }] },
  { id: "306192:constant:2", cardCode: "306192", lines: ["306192:A:3"], timing: "constant", instructions: [{ verb: "ModifyStat", stat: "removalToSelf", amount: 1, until: "whileSourceInPlay", target: "self" }] },

  // 306193 Narrow Crossing / Hasty Pursuit. The two Forced effects of a side are one record: the check runs after the placement or the removal whatever that did. A:1 and B:1 at the end of the planning phase.
  { id: "306193:forced:1", cardCode: "306193", lines: ["306193:A:1", "306193:A:2"], timing: "forced", trigger: "endOfPhase", condition: { kind: "all", conditions: [{ kind: "phase", is: "Planning" }, { kind: "faceUp", side: "A" }] }, instructions: [{ verb: "PlaceFordsTokens", amount: 3 }, FORDS_CHECK] },
  { id: "306193:forced:2", cardCode: "306193", lines: ["306193:B:1", "306193:B:2"], timing: "forced", trigger: "endOfPhase", condition: { kind: "all", conditions: [{ kind: "phase", is: "Planning" }, { kind: "faceUp", side: "B" }] }, instructions: [{ verb: "RemoveFordsTokens", amount: 1 }, FORDS_CHECK] },

  // 306194 Grimrede. A:1 Threat X is 1 Per Player; no player's threat is reduced by more than 1 a round. A:2 the tax on every placement of tokens on the Fords objective.
  { id: "306194:constant:1", cardCode: "306194", lines: ["306194:A:1"], timing: "constant", instructions: [{ verb: "ModifyStat", stat: "threat", amount: { players: true }, until: "whileSourceInPlay", target: "self" }, { verb: "ModifyStat", stat: "threatReductionCap", amount: 1, until: "whileSourceInPlay", target: "eachSeat" }] },
  { id: "306194:constant:2", cardCode: "306194", lines: ["306194:A:2"], timing: "constant", instructions: [{ verb: "ModifyStat", stat: "placementTax", amount: 1, until: "whileSourceInPlay", target: "table" }] },

  // 306195 West Bank. A:2 the Fords objective holds at most 10 tokens (side A). A:3 at the end of the round every player raises their threat by 1.
  { id: "306195:constant:1", cardCode: "306195", lines: ["306195:A:2"], timing: "constant", instructions: [{ verb: "ModifyStat", stat: "fordsCap", amount: 10, until: "whileSourceInPlay", target: "table" }] },
  copyLine("301014:A:1", "306195:A:3"),

  // 306196 Rohan Renegade. A:1 a hero defending against it does not count its Defense. A:2 after the attack it engages the next player (the Forced effects of that engagement are heard), then attacks at once.
  { id: "306196:constant:1", cardCode: "306196", lines: ["306196:A:1"], timing: "constant", instructions: [{ verb: "ModifyStat", stat: "heroDefenseIgnored", amount: 1, until: "whileSourceInPlay", target: "self" }] },
  { id: "306196:shadow:1", cardCode: "306196", lines: ["306196:A:2"], timing: "shadow", instructions: [{ verb: "AfterAttack", instructions: [{ verb: "EngageNextPlayer", announces: true, when: { kind: "otherPlayer" } }, { verb: "ImmediateAttack", when: { kind: "otherPlayer" } }] }] },

  // 306197 Dunland Axe-hand. A:1 the engaged player chooses: remove 1 token from the Fords objective, or deal 2 damage among their characters. A:2 +3 Attack, less 1 for each card they discard from the hand (0 to 3).
  { id: "306197:forced:1", cardCode: "306197", lines: ["306197:A:1"], timing: "forced", trigger: "engaged", subject: "self", instructions: [REMOVE_OR("actor", "damage", { kind: "canPick", pick: CHARACTER_YOU }, [{ verb: "AssignDamage", amount: 2, pick: CHARACTER_YOU }])] },
  {
    id: "306197:shadow:1",
    cardCode: "306197",
    lines: ["306197:A:2"],
    timing: "shadow",
    instructions: [
      ATTACKER_PLUS(3),
      {
        verb: "Choose",
        who: "actor",
        options: [
          { id: "keep", instructions: [] },
          ...[1, 2, 3].map((cards) => ({ id: `discard ${cards}`, requires: { kind: "not", condition: { kind: "handSize", max: cards - 1, actor: true } } as Condition, instructions: [{ verb: "DiscardFromHand", amount: cards }, { verb: "ModifyStat", stat: "attack", amount: -cards, until: "endOfAttack", target: "attacker" }] as never })),
        ],
      },
    ],
  },

  // 306198 Fleet-footed Dunlending. A:1 the engaged player discards an attachment they control, on any card. A:2 the defending character's attachment of the highest printed cost is discarded (a tie is the defending player's choice).
  { id: "306198:forced:1", cardCode: "306198", lines: ["306198:A:1"], timing: "forced", trigger: "engaged", subject: "self", instructions: [{ verb: "Pick", pick: { type: "attachment", control: "you" } }, { verb: "DiscardPicked" }] },
  { id: "306198:shadow:1", cardCode: "306198", lines: ["306198:A:2"], timing: "shadow", instructions: [{ verb: "Pick", pick: { type: "attachment", control: "any", attachedTo: "defender", printedCost: "highest" } }, { verb: "Discard", target: { kind: "picked" } }] },

  // 306199 Spurned Hillman. A:2 the engaged player raises their threat by 1.
  { id: "306199:forced:1", cardCode: "306199", lines: ["306199:A:2"], timing: "forced", trigger: "engaged", subject: "self", instructions: [{ verb: "RaiseThreat", amount: 1, who: "eventSeat" }] },

  // 306200 Contested Battleground. A:2 after it becomes the active location the first player chooses: remove 1 token from the Fords objective, or the current quest gains battle while it is in play. A:3 after the attack the defending player raises their threat by the damage dealt.
  { id: "306200:forced:1", cardCode: "306200", lines: ["306200:A:2"], timing: "forced", trigger: "becameActive", subject: "self", instructions: [REMOVE_OR("firstPlayer", "battle", undefined, [{ verb: "ModifyStat", stat: "currentQuestBattle", amount: 1, until: "whileSourceInPlay", target: "table" }])] },
  { id: "306200:shadow:1", cardCode: "306200", lines: ["306200:A:3"], timing: "shadow", instructions: [{ verb: "AfterAttack", instructions: [{ verb: "RaiseThreat", amount: { dealt: true }, who: "actor" }] }] },

  // 306201 Defensive Outcrop. A:1 Dunland enemies get +1 Defense (not stacking). A:2 and +1 Attack while it is the active location. A:3 shadow: until the end of the phase each character declared as an attacker against the enemy takes 1 damage.
  { id: "306201:constant:1", cardCode: "306201", lines: ["306201:A:1"], timing: "constant", instructions: [{ verb: "ModifyStat", stat: "defense", amount: 1, until: "whileSourceInPlay", holders: DUNLAND, doesNotStack: true }] },
  { id: "306201:constant:2", cardCode: "306201", lines: ["306201:A:2"], timing: "constant", condition: { kind: "sourceIn", zone: "activeLocation" }, instructions: [{ verb: "ModifyStat", stat: "attack", amount: 1, until: "whileSourceInPlay", holders: DUNLAND }] },
  { id: "306201:shadow:1", cardCode: "306201", lines: ["306201:A:3"], timing: "shadow", instructions: [{ verb: "ModifyStat", stat: "damagesAttackers", amount: 1, until: "endOfPhase", target: "attacker" }] },

  // 306202 North-South Road. A:1 Travel: each player deals 1 damage to a character they control. A:2 Response: after it leaves play as an explored location, 1 token is placed on the Fords objective.
  { id: "306202:travel:1", cardCode: "306202", lines: ["306202:A:1"], timing: "travel", instructions: [EACH_PLAYER([{ verb: "Pick", pick: CHARACTER_YOU }, { verb: "DamageCard", amount: 1, target: "picked" }])] },
  { id: "306202:response:1", cardCode: "306202", lines: ["306202:A:2"], timing: "response", trigger: "locationExplored", subject: "self", condition: { kind: "isen", where: "fordsRoom" }, instructions: [{ verb: "PlaceFordsTokens", amount: 1 }] },

  // 306203 Coordinated Assault. A:1 the first player chooses 3 different kinds of thing they control and discards one of each.
  { id: "306203:whenRevealed:1", cardCode: "306203", lines: ["306203:A:1"], timing: "whenRevealed", instructions: [{ verb: "ActAs", who: "firstPlayer" }, { verb: "DiscardKinds", count: 3 }] },

  // 306204 Heavy Losses. A:1 each player may discard characters; then each player raises their threat by 1 for each damaged character they control; a player who raised nothing deals 1 damage to 3 different characters.
  {
    id: "306204:whenRevealed:1",
    cardCode: "306204",
    lines: ["306204:A:1"],
    timing: "whenRevealed",
    instructions: [
      EACH_PLAYER([{ verb: "DiscardAnyCharacters" }]),
      EACH_PLAYER([
        { verb: "RaiseThreat", amount: { count: DAMAGED_CHARACTER_YOU }, who: "actor" },
        // The option is open to a player who raised nothing: three Picks of different characters, each dealt 1 damage (a Pick with no character left changes nothing).
        { verb: "Choose", who: "actor", options: [{ id: "damage", requires: { kind: "not", condition: { kind: "canPick", pick: DAMAGED_CHARACTER_YOU } }, instructions: HIT_THREE as never }] },
      ]),
    ],
  },

  // 306205 Open Rebellion. A:1 the first player deals 1 damage to each hero they control with a resource, then raises their threat by 1 for each Noble hero damaged. A:2 +1 Attack, +2 against a Noble defender.
  { id: "306205:whenRevealed:1", cardCode: "306205", lines: ["306205:A:1"], timing: "whenRevealed", instructions: [{ verb: "ActAs", who: "firstPlayer" }, { verb: "DamageEachRaiseByTrait", pick: { type: "hero", control: "you", hasResources: true }, amount: 1, trait: "Noble" }] },
  {
    id: "306205:shadow:1",
    cardCode: "306205",
    lines: ["306205:A:2"],
    timing: "shadow",
    instructions: [
      ATTACKER_PLUS(1, { kind: "not", condition: { kind: "matches", card: "defender", pick: { type: "character", control: "any", trait: "Noble" } } }),
      ATTACKER_PLUS(2, { kind: "matches", card: "defender", pick: { type: "character", control: "any", trait: "Noble" } }),
    ],
  },

  // 306206 Chaos and Confusion. A:1 while it lies in the staging area, each Dunland enemy's Forced effect that an engagement triggers resolves a second time, once for each enemy in each phase.
  { id: "306206:constant:1", cardCode: "306206", lines: ["306206:A:1"], timing: "constant", condition: { kind: "sourceIn", zone: "staging" }, instructions: [{ verb: "ModifyStat", stat: "repeatsEngagedForced", amount: 1, until: "whileSourceInPlay", target: "table" }] },
];

export const AUTHORED_EFFECTS: readonly Effect[] = withCopies([...REGULAR, ...STAGES], { pool: ALDBURG });
export const AUTHORED_REPLACES: readonly string[] = [];

