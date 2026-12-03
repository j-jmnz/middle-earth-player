import type { Condition, Effect, Instruction, PickSpec } from "../../../../catalog/boundary.ts";

import { withCopies } from "../../reprint.ts";

// Assault on Osgiliath Nightmare (deck 9025, data/printed/nightmare.json). The setup card adds Palace Remains to the staging area and, while more Osgiliath locations lie in the staging area than there are players, gains a Response that sends the progress the active
// location cannot take to a chosen location (families/pelargir/nightmare/leftover.ts); side B is the recipe the build applies (its lines are inert). The cards read the locations a player controls, which the scenario's own records take and lose (TakeControlOfLocation, LoseControlOfLocation; families/pelargir/location-control.ts)
// and announce (`controlTaken`, `controlLost`). Only the first player takes control. The readings are in docs/scenarios/against-the-shadow/assault-on-osgiliath.md (Nightmare).
// Rules: ats.controlling-locations, ats.losing-control-of-locations, rr.forced, rr.response, rr.explored, rr.cancel, rr.doomed-x, rr.constant-ability, rr.defending-player, rr.engaged, rr.staging-area (data/rules/entries.json).
const PALACE_REMAINS = "902504";
const OSGILIATH: PickSpec = { type: "location", control: "any", trait: "Osgiliath" };
// The locations the acting player controls, the first player's, and every location a player controls.
const MINE: PickSpec = { type: "location", control: "you", controlled: true };
const FIRST_PLAYERS: PickSpec = { type: "location", control: "you", controlled: true, who: "firstPlayer" };
const ANY_CONTROLLED: PickSpec = { type: "location", control: "any", controlled: true };
const I_CONTROL_THIS: Condition = { kind: "count", pick: { ...MINE, isSource: true }, min: 1 };
const READY_CHARACTER: PickSpec = { type: "character", control: "you", state: "ready" };
// "choose 1 non-unique location": a location in the staging area, the active location or one in a player's play area; the first player chooses.
const NON_UNIQUE_LOCATION: PickSpec = { type: "location", control: "any", nonUnique: true, who: "firstPlayer" };
const FIRST_COUNT = { count: FIRST_PLAYERS } as const;
const ANY_COUNT = { count: ANY_CONTROLLED } as const;
const MINE_COUNT = { count: MINE } as const;
const FOUND_ENEMY: Condition = { kind: "matches", card: "picked", pick: { type: "enemy", control: "any" }, inPlay: false };
// "After X attacks and destroys a character": the character's destruction by the attack names the attacking enemy as the other card.
const DESTROYS_A_CHARACTER = { trigger: "characterDestroyedByAttack", subject: { type: "character", control: "any" }, condition: { kind: "matches", card: "other", pick: { type: "enemy", control: "any", isSource: true } } } as const satisfies Partial<Effect>;
// "If this attack destroys a character, return a location you control to the staging area": read once the attack has dealt its damage; "you" is the defending player, also when a Sentinel character of another player defended and was destroyed (rr.defending-player).
const SHADOW_RETURN_ONE: Instruction[] = [
  { verb: "AfterAttack", instructions: [{ verb: "Pick", pick: MINE, when: { kind: "x", min: 1 } }, { verb: "LoseControlOfLocation", card: "picked", when: { kind: "x", min: 1 } }] },
];
// "After the 'when revealed' effect of a treachery is canceled, return ~ to the staging area": gained while a player controls the location.
const RETURN_WHEN_CANCELED = (code: string, line: string): Effect => ({
  id: `${code}:forced:2`,
  cardCode: code,
  lines: [line],
  timing: "forced",
  trigger: "whenRevealedCanceled",
  subject: { type: "treachery", control: "any" },
  condition: I_CONTROL_THIS,
  instructions: [{ verb: "LoseControlOfLocation", card: "self" }],
});

export const AUTHORED_EFFECTS: readonly Effect[] = withCopies(
  [
    // 902501 setup card. A:2: Palace Remains is found in the encounter deck and added to the staging area, not revealed; the deck is shuffled. A:3: while more Osgiliath locations lie in the staging area than there are players, the card has the Response: at the beginning of the quest
    // phase the first player chooses a non-unique location; if the players quest successfully this phase, the progress beyond the active location's quest points goes on the chosen location.
    { id: "902501:setup:1", cardCode: "902501", lines: ["902501:A:2"], timing: "setup", instructions: [{ verb: "SearchToStaging", code: PALACE_REMAINS }, { verb: "ShuffleEncounterDeck" }] },
    {
      id: "902501:response:1",
      cardCode: "902501",
      lines: ["902501:A:3"],
      timing: "response",
      trigger: "beginningOfPhase",
      condition: { kind: "all", conditions: [{ kind: "phase", is: "Quest" }, { kind: "less", left: { players: true }, right: { count: { ...OSGILIATH, stagingOnly: true } } }, { kind: "canPick", pick: NON_UNIQUE_LOCATION }] },
      instructions: [{ verb: "Pick", pick: NON_UNIQUE_LOCATION }, { verb: "ModifyStat", stat: "leftoverProgressHere", amount: 1, until: "endOfPhase", target: "picked" }],
    },

    // 902502 Invading Orc. A:1: after its own attack destroys a character, that character's controller returns a location he controls (his choice) to the staging area, if able. A:2 (Shadow): the same once the attack has dealt its damage.
    { id: "902502:forced:1", cardCode: "902502", lines: ["902502:A:1"], timing: "forced", ...DESTROYS_A_CHARACTER, instructions: [{ verb: "Pick", pick: MINE }, { verb: "LoseControlOfLocation", card: "picked" }] },
    { id: "902502:shadow:1", cardCode: "902502", lines: ["902502:A:2"], timing: "shadow", instructions: SHADOW_RETURN_ONE },

    // 902503 Haradrim Warrior. A:1 and A:2: Archery X and a Threat of X, X the locations the first player controls, read live. A:3: after it engages a player it gets +X Attack and +X Defense until the end of the round, X read live. A:4 (Shadow): 1 damage to the defending character (none when undefended).
    { id: "902503:constant:1", cardCode: "902503", lines: ["902503:A:1", "902503:A:2"], timing: "constant", instructions: [{ verb: "ModifyStat", stat: "archery", amount: FIRST_COUNT, until: "whileSourceInPlay", target: "self" }] },
    { id: "902503:constant:2", cardCode: "902503", lines: ["902503:A:2"], timing: "constant", instructions: [{ verb: "ModifyStat", stat: "threat", amount: FIRST_COUNT, until: "whileSourceInPlay", target: "self" }] },
    {
      id: "902503:forced:1",
      cardCode: "902503",
      lines: ["902503:A:3"],
      timing: "forced",
      trigger: "engaged",
      subject: "self",
      instructions: [{ verb: "ModifyStat", stat: "attack", amount: FIRST_COUNT, until: "endOfRound", target: "self" }, { verb: "ModifyStat", stat: "defense", amount: FIRST_COUNT, until: "endOfRound", target: "self" }],
    },
    { id: "902503:shadow:1", cardCode: "902503", lines: ["902503:A:4"], timing: "shadow", instructions: [{ verb: "DamageCard", amount: 1, target: "defender" }] },

    // 902504 Palace Remains. A:1: Immune to player card effects (the keyword); +1 Threat for each resource token on it. A:2: the players cannot travel here with fewer than 5 resource tokens on it. A:3: while it is in the staging area it has the Forced: after a player takes control of a location, 1 resource goes on it.
    { id: "902504:constant:1", cardCode: PALACE_REMAINS, lines: ["902504:A:1"], timing: "constant", instructions: [{ verb: "ModifyStat", stat: "threat", amount: { stat: "resources", of: "self" }, until: "whileSourceInPlay", target: "self" }] },
    { id: "902504:constant:2", cardCode: PALACE_REMAINS, lines: ["902504:A:2"], timing: "constant", condition: { kind: "less", left: { stat: "resources", of: "self" }, right: 5 }, instructions: [{ verb: "Restrict", what: "travel" }] },
    { id: "902504:forced:1", cardCode: PALACE_REMAINS, lines: ["902504:A:3"], timing: "forced", trigger: "controlTaken", condition: { kind: "sourceIn", zone: "staging" }, instructions: [{ verb: "PlaceResourceTokens", amount: 1, on: "self" }] },

    // 902505 Crumbled Battlements. A:1: when a player takes control of it he shuffles the encounter discard pile into the encounter deck and discards cards from the deck until an enemy is discarded, which is put into play engaged with him.
    {
      id: "902505:forced:1",
      cardCode: "902505",
      lines: ["902505:A:1"],
      timing: "forced",
      trigger: "controlTaken",
      subject: "self",
      instructions: [{ verb: "ShuffleEncounterDiscard" }, { verb: "DiscardUntil", type: "enemy" }, { verb: "MoveEncounterCard", card: "picked", to: "engaged", when: FOUND_ENEMY }],
    },

    // 902506 Eastern Quarter. A:1: when a player takes control of it he discards each event card in his hand. A:2: while a player controls it, it returns to the staging area after the When Revealed effect of a treachery is canceled.
    { id: "902506:forced:1", cardCode: "902506", lines: ["902506:A:1"], timing: "forced", trigger: "controlTaken", subject: "self", instructions: [{ verb: "DiscardEach", pick: { type: "card", control: "you", from: "hand", cardType: "event" } }] },
    RETURN_WHEN_CANCELED("902506", "902506:A:2"),

    // 902507 Western Quarter. A:1: when a player takes control of it he discards the highest cost attachment he controls (his choice among those tied). A:2: as Eastern Quarter's.
    {
      id: "902507:forced:1",
      cardCode: "902507",
      lines: ["902507:A:1"],
      timing: "forced",
      trigger: "controlTaken",
      subject: "self",
      instructions: [{ verb: "Pick", pick: { type: "attachment", control: "you", highestCost: true } }, { verb: "Discard", target: { kind: "picked" } }],
    },
    RETURN_WHEN_CANCELED("902507", "902507:A:2"),

    // 902508 Relentless Attack (Doomed 1 is the keyword). A:2: it attaches to the current quest card as a Condition attachment. Each enemy gets -X engagement cost, X the locations the players control; at the beginning of the encounter phase, with fewer than X enemies in the staging area, 1 encounter card is revealed.
    { id: "902508:whenRevealed:1", cardCode: "902508", lines: ["902508:A:2"], timing: "whenRevealed", instructions: [{ verb: "AttachToQuest" }] },
    { id: "902508:constant:1", cardCode: "902508", lines: ["902508:A:2"], timing: "constant", instructions: [{ verb: "CountsAs", cardType: "attachment", trait: "Condition" }] },
    {
      id: "902508:constant:2",
      cardCode: "902508",
      lines: ["902508:A:2"],
      timing: "constant",
      instructions: [{ verb: "ModifyStat", stat: "engagementCost", amount: ANY_COUNT, subtract: true, until: "whileSourceInPlay", holders: { type: "enemy", control: "any", staging: true } }],
    },
    {
      id: "902508:forced:1",
      cardCode: "902508",
      lines: ["902508:A:2"],
      timing: "forced",
      trigger: "beginningOfPhase",
      condition: { kind: "all", conditions: [{ kind: "phase", is: "Encounter" }, { kind: "less", left: { count: { type: "enemy", control: "any", stagingOnly: true } }, right: ANY_COUNT }] },
      instructions: [{ verb: "RevealEncounter" }],
    },

    // 902509 Overrun Defenses. A:1: until the end of the phase the total Threat in the staging area grows by X, the locations the players control; with X under 4 the card gains Doomed 2, so each player raises his threat by 2. A:2 (Shadow): the defending player exhausts a character he controls, 2 when he controls 4 or more locations.
    {
      id: "902509:whenRevealed:1",
      cardCode: "902509",
      lines: ["902509:A:1"],
      timing: "whenRevealed",
      instructions: [{ verb: "RaiseStagingThreat", amount: ANY_COUNT, until: "endOfPhase" }, { verb: "RaiseThreat", amount: 2, who: "eachSeat", when: { kind: "count", pick: ANY_CONTROLLED, max: 3 } }],
    },
    {
      id: "902509:shadow:1",
      cardCode: "902509",
      lines: ["902509:A:2"],
      timing: "shadow",
      instructions: [
        { verb: "Pick", pick: READY_CHARACTER },
        { verb: "Exhaust", target: { kind: "picked" } },
        { verb: "Pick", pick: READY_CHARACTER, when: { kind: "count", pick: MINE, min: 4 } },
        { verb: "Exhaust", target: { kind: "picked" }, when: { kind: "count", pick: MINE, min: 4 } },
      ],
    },

    // 902510 Pressed on All Sides. A:1: when the total Threat of the locations the players control is greater than the total Threat in the staging area, each player raises his threat by 2 and the quest phase ends at once without resolving the quest. A:2 (Shadow): the attacker gets +1 Attack for each location the defending player controls.
    {
      id: "902510:whenRevealed:1",
      cardCode: "902510",
      lines: ["902510:A:1"],
      timing: "whenRevealed",
      instructions: [
        { verb: "RaiseThreat", amount: 2, who: "eachSeat", when: { kind: "less", left: { stagingThreat: true }, right: { stat: "threat", totalOf: ANY_CONTROLLED } } },
        { verb: "EndQuestPhase", when: { kind: "all", conditions: [{ kind: "phase", is: "Quest" }, { kind: "less", left: { stagingThreat: true }, right: { stat: "threat", totalOf: ANY_CONTROLLED } }] } },
      ],
    },
    { id: "902510:shadow:1", cardCode: "902510", lines: ["902510:A:2"], timing: "shadow", instructions: [{ verb: "ModifyStat", stat: "attack", amount: MINE_COUNT, until: "endOfAttack", target: "attacker" }] },
  ],
  {},
);

export const AUTHORED_REPLACES: readonly string[] = [];
