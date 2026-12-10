import type { Condition, Effect, Instruction, PickSpec, SimpleInstruction } from "../../../catalog/boundary.ts";

import { withCopies } from "../reprint.ts";
import { ACT_AS_FIRST, CAN_CAPTURE, CAPTURED_STEEDS, CAPTURE_EACH, EACH_PLAYER, ENEMIES_IN_PLAY, MORE_WILD, TABLE_FLAG, WILD_STEEDS } from "./fire-on-the-eastemnet-kit.ts";
import { QUEST_RECORDS } from "./fire-on-the-eastemnet-quest.ts";

// Records for Fire on the Eastemnet (Oaths of the Rohirrim part 5, fan-made; no campaign card). Every line is read from the scan ledger (data/printed/oaths-of-the-rohirrim.json); a line a template already writes (pnpm data build) or another card prints word for word needs no record here. The three
// quest cards and the stage constants are in fire-on-the-eastemnet-quest.ts, the shared pieces in fire-on-the-eastemnet-kit.ts. The steeds are the eorl family's (src/rules/families/eorl/steeds.ts, steeds-sweep.ts, steeds-verbs.ts, steeds-verdict.ts); the readings of each line are in
// docs/scenarios/oaths-of-the-rohirrim/fire-on-the-eastemnet.md. The Steeds X keyword lines, Immune, Surge and Doomed are read by the engine from the printed keywords: no record.
// Rules: alep.steeds, alep.wild-steeds, alep.capturing-steeds, rr.forced, rr.shadow-effects, rr.travel, rr.cost, rr.effects, rr.first-player, rr.setup (data/rules/entries.json).
const SELF_THREAT: Instruction = { verb: "ModifyStat", stat: "threat", amount: { steeds: "self" }, until: "whileSourceInPlay", target: "self" };
const ATTACKER_PLUS = (amount: number, when?: Condition): Instruction => ({ verb: "ModifyStat", stat: "attack", amount, until: "endOfAttack", target: "attacker", ...(when ? { when } : {}) });
// "If there are fewer than 1 Per Player enemies in play": fewer enemies than players, counted when the step runs.
const FEWER_ENEMIES: Condition = { kind: "less", left: { count: ENEMIES_IN_PLAY }, right: { players: true } };
const ANY_ENEMY = { type: "enemy", control: "any" } as const satisfies PickSpec;
/** The steed an enemy takes as it enters play (302052:A:1): the verb notes the enemy, so an enemy that only engages later takes none. */
const ENTERING_STEED: Instruction = { verb: "MoveSteeds", from: "wild", to: "subject", entering: true };
const END_OF_COMBAT = { kind: "phase", is: "Combat" } as const satisfies Condition;
const CAMPS_FREE: PickSpec = { type: "location", control: "any", notTraits: ["Camp"], hasSteeds: true };
// "After <this enemy> attacks and destroys a character": the destroyed character is the subject, whoever controls it, and the attacker the event's other card.
const DESTROYS_A_CHARACTER = { trigger: "characterDestroyedByAttack", subject: { type: "character", control: "any" }, condition: { kind: "matches", card: "other", pick: { type: "enemy", control: "any", isSource: true } } } as const satisfies Partial<Effect>;
/** "<Either A, or the enemy captures its steeds>": the capture is offered when it would change something. */
const EITHER_CAPTURE = (id: string, instructions: SimpleInstruction[], from: "self" | "attacker"): Instruction => ({
  verb: "Choose",
  who: "actor",
  options: [{ id, instructions }, { id: "capture", requires: CAN_CAPTURE(from), instructions: [{ verb: "CaptureSteeds", ...(from === "attacker" ? { of: "attacker" as const } : {}) }] }],
});

const OBJECTIVES: readonly Effect[] = [
  // 302052 Wild Steeds. A:1 After an enemy enters play it takes a steed from Wild Steeds: a Forced effect of Wild Steeds, heard when the enemy is added to the staging area or put into play engaged (the first player orders it with the other Forced effects of the moment; the enemy that engages from the staging area has taken its steed and takes none). The table flag `claimsSteeds` turns the settle sweep on (eorl/steeds-sweep.ts), which places each Steeds X.
  // A:2 at the end of the round with no steeds on Wild Steeds the players lose; it names no Forced effect, so it is a triggered ability and resolves before the Forced effects of the same end of the round (the reading in the scenario file).
  { id: "302052:constant:1", cardCode: WILD_STEEDS, lines: ["302052:A:1"], timing: "constant", instructions: [TABLE_FLAG("claimsSteeds")] },
  { id: "302052:forced:1", cardCode: WILD_STEEDS, lines: ["302052:A:1"], timing: "forced", trigger: "addedToStaging", subject: ANY_ENEMY, condition: { kind: "matches", card: "subject", pick: { ...ANY_ENEMY, awaitsSteed: true } }, instructions: [ENTERING_STEED] },
  { id: "302052:forced:2", cardCode: WILD_STEEDS, lines: ["302052:A:1"], timing: "forced", trigger: "engaged", subject: ANY_ENEMY, condition: { kind: "matches", card: "subject", pick: { ...ANY_ENEMY, awaitsSteed: true } }, instructions: [ENTERING_STEED] },
  { id: "302052:triggered:1", cardCode: WILD_STEEDS, lines: ["302052:A:2"], timing: "triggered", trigger: "endOfRound", instructions: [{ verb: "LoseGame", reason: "No steeds ran free", when: { kind: "less", left: { steeds: "wild" }, right: 1 } }] },
  // 302053 Captured Steeds. A:1 an enemy and A:2 a location that leaves play other than defeated or explored sends its steeds here (the table flags `capturesLeavers` and `capturesLocations`, read by the settle sweep and by the call in core/destroy.ts).
  { id: "302053:constant:1", cardCode: CAPTURED_STEEDS, lines: ["302053:A:1"], timing: "constant", instructions: [TABLE_FLAG("capturesLeavers")] },
  { id: "302053:constant:2", cardCode: CAPTURED_STEEDS, lines: ["302053:A:2"], timing: "constant", instructions: [TABLE_FLAG("capturesLocations")] },
];

const ENEMIES: readonly Effect[] = [
  // 302054 Morgahk. A:2 at the beginning of the quest phase he attacks the first player at once (from the staging area, or engaged). A:3 after he attacks and destroys a character each enemy in the staging area captures its steeds.
  { id: "302054:forced:1", cardCode: "302054", lines: ["302054:A:2"], timing: "forced", trigger: "beginningOfPhase", condition: { kind: "phase", is: "Quest" }, instructions: [{ verb: "AttackFromStaging", target: "self", who: "firstPlayer", orEngaged: true }] },
  { id: "302054:forced:2", cardCode: "302054", lines: ["302054:A:3"], timing: "forced", ...DESTROYS_A_CHARACTER, limit: "oncePerAttack", instructions: [CAPTURE_EACH("enemyInStaging")] },
  // 302055 Shores of Anduin. A:2 while it is in the victory display, a Response of its own (the current quest gains it): when an enemy is destroyed, X steeds move from Captured Steeds to Wild Steeds, X the destroyed enemy's printed Threat. A:3 Travel: each enemy in the staging area captures its steeds.
  {
    id: "302055:response:1",
    cardCode: "302055",
    lines: ["302055:A:2"],
    timing: "response",
    trigger: "enemyDestroyed",
    fromVictory: true,
    condition: { kind: "all", conditions: [{ kind: "sourceIn", zone: "victory" }, { kind: "less", left: 0, right: { steeds: "captured" } }, { kind: "less", left: 0, right: { stat: "threat", of: "subject", printed: true } }] },
    instructions: [{ verb: "MoveSteeds", from: "captured", to: "wild", amount: { stat: "threat", of: "subject", printed: true } }],
  },
  { id: "302055:travel:1", cardCode: "302055", lines: ["302055:A:3"], timing: "travel", instructions: [CAPTURE_EACH("enemyInStaging")] },
  // 302056 White Mountain Beastmaster. A:1 after it engages you, you choose: it makes an immediate attack, or it captures its steeds. A:2 Shadow: the defending player chooses: the attacking enemy makes an additional attack after this one, or it captures its steeds.
  { id: "302056:forced:1", cardCode: "302056", lines: ["302056:A:1"], timing: "forced", trigger: "engaged", subject: "self", instructions: [EITHER_CAPTURE("attack", [{ verb: "ImmediateAttack" }], "self")] },
  { id: "302056:shadow:1", cardCode: "302056", lines: ["302056:A:2"], timing: "shadow", instructions: [EITHER_CAPTURE("attack", [{ verb: "ImmediateAttack", afterThis: true }], "attacker")] },
  // 302057 Orc Lookout. A:1 at the end of the combat phase it captures its steeds. A:2 Shadow: the defending player chooses: the attacking enemy cannot take damage this round, or it captures its steeds.
  { id: "302057:forced:1", cardCode: "302057", lines: ["302057:A:1"], timing: "forced", trigger: "endOfPhase", condition: END_OF_COMBAT, instructions: [{ verb: "CaptureSteeds" }] },
  { id: "302057:shadow:1", cardCode: "302057", lines: ["302057:A:2"], timing: "shadow", instructions: [EITHER_CAPTURE("safe", [{ verb: "ModifyStat", stat: "cannotTakeDamage", amount: 1, until: "endOfRound", target: "attacker" }], "attacker")] },
  // 302058 Orcish Wrangler. A:2 when it attacks, a steed moves from the active location to it. A:3 Shadow: with more steeds on Wild Steeds than on Captured Steeds, the attacking enemy captures its steeds.
  { id: "302058:forced:1", cardCode: "302058", lines: ["302058:A:2"], timing: "forced", trigger: "attacks", subject: "self", instructions: [{ verb: "MoveSteeds", from: "activeLocation", to: "self" }] },
  { id: "302058:shadow:1", cardCode: "302058", lines: ["302058:A:3"], timing: "shadow", instructions: [{ verb: "CaptureSteeds", of: "attacker", when: MORE_WILD }] },
];

const LOCATIONS: readonly Effect[] = [
  // 302059 Open Meadows. A:2 in the staging area, at the end of the combat phase the topmost enemy of the encounter discard pile is added to the staging area (not revealed).
  { id: "302059:forced:1", cardCode: "302059", lines: ["302059:A:2"], timing: "forced", trigger: "endOfPhase", condition: { kind: "all", conditions: [END_OF_COMBAT, { kind: "sourceIn", zone: "staging" }] }, instructions: [{ verb: "StageTopmostFromDiscard", type: "enemy" }] },
  // 302060 Entwash Crossings. A:2 Travel: search the encounter discard pile for an enemy and put it into play engaged with the first player (a cost: with no enemy there the players cannot travel here).
  { id: "302060:travel:1", cardCode: "302060", lines: ["302060:A:2"], timing: "travel", instructions: [{ verb: "SearchMove", type: "enemy", to: "engagedFirstPlayer", discardOnly: true, cost: true }] },
  // 302061 Eastemnet Pasture. A:2 no progress can be placed on locations in the staging area.
  { id: "302061:constant:1", cardCode: "302061", lines: ["302061:A:2"], timing: "constant", instructions: [{ verb: "ModifyStat", stat: "noProgressPlaced", amount: 1, until: "whileSourceInPlay", holders: { type: "location", control: "any", stagingOnly: true } }] },
  // 302062 Pillaged Stables. A:2 at the end of the round, with steeds left here, one moves to Captured Steeds unless the first player raises their threat by 2. A:3 Shadow: if the attack destroys a character, the attacking enemy captures its steeds.
  {
    id: "302062:forced:1",
    cardCode: "302062",
    lines: ["302062:A:2"],
    timing: "forced",
    trigger: "endOfRound",
    condition: { kind: "less", left: 0, right: { steeds: "self" } },
    instructions: [
      ACT_AS_FIRST,
      { verb: "Choose", who: "actor", options: [{ id: "cancel", instructions: [{ verb: "RaiseThreat", amount: 2, who: "actor" }] }, { id: "capture", instructions: [{ verb: "MoveSteeds", from: "self", to: "captured" }] }] },
    ],
  },
  { id: "302062:shadow:1", cardCode: "302062", lines: ["302062:A:3"], timing: "shadow", instructions: [{ verb: "AfterAttack", instructions: [{ verb: "CaptureSteeds", when: { kind: "x", min: 1 } }] }] },
  // 302063 Hidden Orc Camp. A:2 +1 Threat for each steed on it. A:3 at the end of the combat phase a steed moves from a non-Camp location (the first player chooses) to it. A:4 Travel: each player exhausts a character they control.
  { id: "302063:constant:1", cardCode: "302063", lines: ["302063:A:2"], timing: "constant", instructions: [SELF_THREAT] },
  { id: "302063:forced:1", cardCode: "302063", lines: ["302063:A:3"], timing: "forced", trigger: "endOfPhase", condition: END_OF_COMBAT, instructions: [ACT_AS_FIRST, { verb: "Pick", pick: CAMPS_FREE }, { verb: "MoveSteeds", from: "picked", to: "self" }] },
  { id: "302063:travel:1", cardCode: "302063", lines: ["302063:A:4"], timing: "travel", instructions: [EACH_PLAYER([{ verb: "Pick", pick: { type: "character", control: "you", state: "ready" } }, { verb: "Exhaust", target: { kind: "picked" } }])] },
];

const TREACHERIES: readonly Effect[] = [
  // 302064 Panicked Horses. A:1 When Revealed: a steed moves from Wild Steeds to each enemy in play (the first player chooses who gets them when they run short); with fewer than 1 Per Player enemies in play, the first player searches the encounter deck and discard pile for an enemy and adds it to the staging area, and the deck is shuffled. A:2 Shadow: +1 Attack (+2 instead with more steeds on Wild Steeds than on Captured Steeds).
  {
    id: "302064:whenRevealed:1",
    cardCode: "302064",
    lines: ["302064:A:1"],
    timing: "whenRevealed",
    instructions: [
      { verb: "MoveSteeds", from: "wild", to: "eachEnemy" },
      // The count is checked once, when the step is reached: the search, the announcement and the shuffle are one branch (a single legal option runs without asking).
      { verb: "Choose", who: "actor", options: [{ id: "search", requires: FEWER_ENEMIES, instructions: [{ verb: "SearchMove", type: "enemy", to: "staging", remember: true }, { verb: "AnnounceAddedToStaging" }, { verb: "ShuffleEncounterDeck" }] }] },
    ],
  },
  { id: "302064:shadow:1", cardCode: "302064", lines: ["302064:A:2"], timing: "shadow", instructions: [ATTACKER_PLUS(1, { kind: "not", condition: MORE_WILD }), ATTACKER_PLUS(2, MORE_WILD)] },
  // 302065 Cracking Horse Whip. A:1 When Revealed: for each ready character a player controls, that player chooses: exhaust it or deal 1 damage to it; with more steeds on Wild Steeds than on Captured Steeds it gains surge.
  { id: "302065:whenRevealed:1", cardCode: "302065", lines: ["302065:A:1"], timing: "whenRevealed", instructions: [EACH_PLAYER([{ verb: "ExhaustOrDamageEachReady", amount: 1 }]), { verb: "GainSurge", when: MORE_WILD }] },
  // 302066 Exhausted Pursuit. A:1 When Revealed: the first player chooses: each enemy in play captures its steeds, or each ready damaged character is exhausted. A:2 Shadow: exhaust a damaged character you control.
  {
    id: "302066:whenRevealed:1",
    cardCode: "302066",
    lines: ["302066:A:1"],
    timing: "whenRevealed",
    instructions: [
      ACT_AS_FIRST,
      {
        verb: "Choose",
        who: "actor",
        options: [
          { id: "capture", requires: { kind: "canPick", pick: ENEMIES_IN_PLAY }, instructions: [CAPTURE_EACH("enemyInPlay")] },
          { id: "exhaust", requires: { kind: "canPick", pick: { type: "character", control: "any", state: "ready", damaged: true } }, instructions: [{ verb: "ExhaustEach", pick: { type: "character", control: "any", state: "ready", damaged: true } }] },
        ],
      },
    ],
  },
  { id: "302066:shadow:1", cardCode: "302066", lines: ["302066:A:2"], timing: "shadow", instructions: [{ verb: "Pick", pick: { type: "character", control: "you", state: "ready", damaged: true } }, { verb: "Exhaust", target: { kind: "picked" } }] },
  // 302067 Expanded Search. A:1 after an enemy is engaged, the first player chooses: a steed moves from Wild Steeds to Captured Steeds, or that enemy gets +3 Attack until the end of the round.
  {
    id: "302067:forced:1",
    cardCode: "302067",
    lines: ["302067:A:1"],
    timing: "forced",
    trigger: "engaged",
    subject: { type: "enemy", control: "any" },
    instructions: [
      ACT_AS_FIRST,
      {
        verb: "Choose",
        who: "actor",
        options: [
          { id: "move", requires: { kind: "less", left: 0, right: { steeds: "wild" } }, instructions: [{ verb: "MoveSteeds", from: "wild", to: "captured" }] },
          { id: "attack", instructions: [{ verb: "ModifyStat", stat: "attack", amount: 3, until: "endOfRound", target: "subject" }] },
        ],
      },
    ],
  },
];

export const AUTHORED_EFFECTS: readonly Effect[] = withCopies([...OBJECTIVES, ...ENEMIES, ...LOCATIONS, ...TREACHERIES, ...QUEST_RECORDS]);
export const AUTHORED_REPLACES: readonly string[] = [];
