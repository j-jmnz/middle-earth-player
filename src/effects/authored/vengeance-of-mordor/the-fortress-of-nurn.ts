import type { Condition, Effect, Instruction, PickSpec } from "../../../catalog/boundary.ts";

// Records for The Fortress of Nurn (Vengeance of Mordor part 9, standalone, no campaign card): the two quest stages, Thane Ulchor, the encounter side quest The Dungeons of Dol Rhugar, the four Storm the Castle side quests and the sets The Fortress of Nurn (Ulchor's Guard, Under Guard and
// The Power of Mordor are read in the-temple-of-doom.ts). Every line is read from the scan ledger (data/printed/vengeance-of-mordor.json). The readings are in docs/scenarios/vengeance-of-mordor/the-fortress-of-nurn.md; the vocabulary the scenario adds (LimitDeckSize, the cards under the
// quest deck and the side quests, DamageExhaustedDiscardAttachment, the flag mainNotChoosable) is in src/catalog/families/mordor.ts.
// Rules: rr.damage, rr.forced, rr.cannot, rr.reveal, rr.travel, rr.setup, rr.shadow-effects, rr.cancel, rr.victory, rr.staging-area, rr.attacks-outside-the-combat-phase, rr.discard-pile-and-victory-display (data/rules/entries.json).
const ULCHOR = "22148";
const STAGE_1 = "22159";
const STAGE_2 = "22160";
// An instruction that a ForEachPlayer and an AfterAttack both hold.
type Simple = Exclude<Extract<Instruction, { verb: "AfterAttack" }>["instructions"][number], { verb: "ForEachPlayer" }>;
const EACH_PLAYER = (instructions: Extract<Instruction, { verb: "ForEachPlayer" }>["instructions"]): Instruction => ({ verb: "ForEachPlayer", order: "firstFirst", instructions });
// "Castle side quests in the victory display", whichever face is up (both faces print the trait).
const CASTLE_VICTORY: PickSpec = { type: "card", control: "any", from: "victory", cardType: "encounter-side-quest", trait: "Castle" };
// "A Castle side quest": one in the staging area, the current quest included (a current side quest stays there).
const CASTLE_IN_PLAY: PickSpec = { type: "card", control: "any", cardType: "encounter-side-quest", trait: "Castle", staging: true };
// "X is 1 more than the number of Castle side quests in the victory display".
const X = { count: CASTLE_VICTORY, plus: 1 } as const;
const AT_LEAST_THREE_CASTLES: Condition = { kind: "not", condition: { kind: "less", left: { count: CASTLE_VICTORY }, right: 3 } };
const ULCHOR_ENEMY: PickSpec = { type: "enemy", control: "any", names: ["Thane Ulchor"], staging: true };
const MY_CHARACTER: PickSpec = { type: "character", control: "you" };
const READY_CHARACTER: PickSpec = { type: "character", control: "you", state: "ready" };
// "If this attack destroys a character": the attack's X is the characters it destroyed.
const DESTROYED_A_CHARACTER: Condition = { kind: "x", min: 1 };
const IN_STAGING: Condition = { kind: "sourceIn", zone: "staging" };
// "Place 1 card from your hand facedown under a Castle side quest": the player chooses the card and the quest (docs/scenarios/vengeance-of-mordor/the-fortress-of-nurn.md, Readings).
const PLACE_HAND_CARD_UNDER: Simple[] = [{ verb: "Pick", pick: { type: "card", control: "you", from: "hand" } }, { verb: "Pick", pick: CASTLE_IN_PLAY }, { verb: "PlaceUnderPicked" }];
const whenDestroyed = (instruction: Simple): Simple => ({ ...instruction, when: DESTROYED_A_CHARACTER }) as Simple;
const EXHAUST_A_CHARACTER: Simple[] = [{ verb: "Pick", pick: READY_CHARACTER }, { verb: "Exhaust", target: { kind: "picked" } }];

// "Storm the Castle" (22161 to 22164): the same A side on each, a different side quest on the B side.
const STORM = (code: string, back: Effect): readonly Effect[] => [
  // A:1: a card under a card is out of play, so no record of it holds; this record owns the line.
  { id: `${code}:constant:1`, cardCode: code, lines: [`${code}:A:1`], timing: "constant", instructions: [] },
  { id: `${code}:forced:1`, cardCode: code, lines: [`${code}:A:2`], timing: "forced", trigger: "becameCurrentQuest", subject: "self", instructions: [{ verb: "RevealFaceupUnder" }, { verb: "FlipCard" }, { verb: "ResolveWhenRevealed", card: "self" }] },
  back,
  { id: `${code}:forced:2`, cardCode: code, lines: [`${code}:B:2`], timing: "forced", trigger: "questDefeated", subject: "self", instructions: [{ verb: "ShuffleUnderIntoDecks", draw: 1 }] },
];
const BACK = (code: string, instructions: Instruction[]): Effect => ({ id: `${code}:whenRevealed:1`, cardCode: code, lines: [`${code}:B:1`], timing: "whenRevealed", instructions });

export const AUTHORED_EFFECTS: readonly Effect[] = [
  // 22148 Thane Ulchor (Immune to player card effects is a keyword). X, his Threat, is 1 more than the Castle side quests in the victory display. Forced: after he attacks the top card of the encounter deck is revealed.
  { id: `${ULCHOR}:constant:1`, cardCode: ULCHOR, lines: [`${ULCHOR}:A:2`], timing: "constant", instructions: [{ verb: "ModifyStat", stat: "threat", amount: X, until: "whileSourceInPlay", target: "self" }] },
  { id: `${ULCHOR}:forced:1`, cardCode: ULCHOR, lines: [`${ULCHOR}:A:3`], timing: "forced", trigger: "attackResolved", subject: "self", instructions: [{ verb: "RevealEncounter", who: "firstPlayer" }] },

  // 22149 Soldier of Nurn. Forced: after it attacks, you place 1 card from your hand facedown under a Castle side quest. Shadow: +1 Attack; if the attack destroys a character, the same placement.
  { id: "22149:forced:1", cardCode: "22149", lines: ["22149:A:1"], timing: "forced", trigger: "attackResolved", subject: "self", instructions: PLACE_HAND_CARD_UNDER },
  {
    id: "22149:shadow:1",
    cardCode: "22149",
    lines: ["22149:A:2"],
    timing: "shadow",
    instructions: [{ verb: "ModifyStat", stat: "attack", amount: 1, until: "endOfAttack", target: "attacker" }, { verb: "AfterAttack", instructions: PLACE_HAND_CARD_UNDER.map(whenDestroyed) }],
  },

  // 22150 Easterling Mercenary. When Revealed: the first player chooses either one more encounter card revealed or no progress on the current quest this phase. Shadow: +1 Attack for each Castle side quest in the victory display.
  {
    id: "22150:whenRevealed:1",
    cardCode: "22150",
    lines: ["22150:A:1"],
    timing: "whenRevealed",
    instructions: [{ verb: "Choose", who: "firstPlayer", options: [{ id: "reveal", instructions: [{ verb: "RevealEncounter", who: "firstPlayer" }] }, { id: "noProgress", instructions: [{ verb: "ModifyStat", stat: "noQuestProgress", amount: 1, until: "endOfPhase", target: "table" }] }] }],
  },
  { id: "22150:shadow:1", cardCode: "22150", lines: ["22150:A:2"], timing: "shadow", instructions: [{ verb: "ModifyStat", stat: "attack", amount: { count: CASTLE_VICTORY }, until: "endOfAttack", target: "attacker" }] },

  // 22151 Mordor Olog-hai (Cannot have attachments and the Shadow are read in the-temple-of-doom.ts style by the templates). Forced: after it attacks and destroys a character you control, you exhaust a character you control.
  { id: "22151:forced:1", cardCode: "22151", lines: ["22151:A:2"], timing: "forced", trigger: "characterDestroyedByAttack", subject: { type: "character", control: "any" }, condition: { kind: "matches", card: "other", pick: { type: "enemy", control: "any", isSource: true, engaged: "you" } }, instructions: EXHAUST_A_CHARACTER },

  // 22152 Guard Dogs (Surge is a keyword). Forced: after it engages you, 1 damage to a character you control. Shadow: it is put into play engaged with you.
  { id: "22152:forced:1", cardCode: "22152", lines: ["22152:A:2"], timing: "forced", trigger: "engaged", subject: "self", instructions: [{ verb: "Pick", pick: MY_CHARACTER }, { verb: "DamageCard", amount: 1, target: "picked" }] },
  { id: "22152:shadow:1", cardCode: "22152", lines: ["22152:A:3"], timing: "shadow", instructions: [{ verb: "EngageShadowCard" }] },

  // 22153 Fortress Walls (location). In the staging area each ally costs 1 more to play. Travel: each player places 1 card from his hand under a Castle side quest.
  { id: "22153:constant:1", cardCode: "22153", lines: ["22153:A:1"], timing: "constant", condition: IN_STAGING, instructions: [{ verb: "IncreaseCost", amount: 1, pick: { type: "card", control: "any", cardType: "ally" } }] },
  { id: "22153:travel:1", cardCode: "22153", lines: ["22153:A:2"], timing: "travel", instructions: [EACH_PLAYER(PLACE_HAND_CARD_UNDER)] },

  // 22154 Guard Tower (location). In the staging area player card effects cannot draw cards or gain resources. Travel: each player exhausts a character he controls.
  {
    id: "22154:constant:1",
    cardCode: "22154",
    lines: ["22154:A:1"],
    timing: "constant",
    condition: IN_STAGING,
    instructions: [
      { verb: "ModifyStat", stat: "cannotDrawByPlayerCard", amount: 1, until: "whileSourceInPlay", target: "table" },
      { verb: "ModifyStat", stat: "cannotGainResourcesByPlayerCard", amount: 1, until: "whileSourceInPlay", target: "table" },
    ],
  },
  { id: "22154:travel:1", cardCode: "22154", lines: ["22154:A:2"], timing: "travel", instructions: [{ verb: "EachExhaustsOne" }] },

  // 22155 Plaza of Nurn (location). X, its Threat, is 1 more than the Castle side quests in the victory display. Travel: each player assigns X damage among the characters he controls.
  { id: "22155:constant:1", cardCode: "22155", lines: ["22155:A:1"], timing: "constant", instructions: [{ verb: "ModifyStat", stat: "threat", amount: X, until: "whileSourceInPlay", target: "self" }] },
  { id: "22155:travel:1", cardCode: "22155", lines: ["22155:A:1", "22155:A:2"], timing: "travel", instructions: [{ verb: "AssignDamage", who: "eachSeat", amount: X, pick: MY_CHARACTER }] },

  // 22156 Determined Defense (treachery). When Revealed: until the end of the phase 2 Threat, and 2 more for each Castle side quest in the victory display, are added to the staging area. Shadow: you exhaust a character you control.
  { id: "22156:whenRevealed:1", cardCode: "22156", lines: ["22156:A:1"], timing: "whenRevealed", instructions: [{ verb: "RaiseStagingThreat", amount: { count: CASTLE_VICTORY, times: 2, plus: 2 }, until: "endOfPhase" }] },
  { id: "22156:shadow:1", cardCode: "22156", lines: ["22156:A:2"], timing: "shadow", instructions: EXHAUST_A_CHARACTER },

  // 22157 The Dark Lord's Reach (treachery). When Revealed: 1 damage to each exhausted character, then an attachment is discarded from each character damaged. Shadow: you discard an attachment you control.
  { id: "22157:whenRevealed:1", cardCode: "22157", lines: ["22157:A:1"], timing: "whenRevealed", instructions: [{ verb: "DamageExhaustedDiscardAttachment", amount: 1 }] },
  { id: "22157:shadow:1", cardCode: "22157", lines: ["22157:A:2"], timing: "shadow", instructions: [{ verb: "Pick", pick: { type: "attachment", control: "you" } }, { verb: "Discard", target: { kind: "picked" } }] },

  // 22158 The Dungeons of Dol Rhugar (encounter side quest, Surge is a keyword). No more than 4 progress on the current quest each round. When it is defeated the first player chooses a Castle side quest and each player adds 1 of his facedown cards under it to his hand .
  { id: "22158:constant:1", cardCode: "22158", lines: ["22158:A:2"], timing: "constant", instructions: [{ verb: "ModifyStat", stat: "questProgressCap", amount: 4, until: "whileSourceInPlay", target: "table" }] },
  { id: "22158:response:1", cardCode: "22158", lines: ["22158:A:3"], timing: "response", trigger: "questDefeated", subject: "self", condition: { kind: "canPick", pick: CASTLE_IN_PLAY }, instructions: [{ verb: "Pick", pick: { ...CASTLE_IN_PLAY, who: "firstPlayer" } }, EACH_PLAYER([{ verb: "TakeFromUnderPicked" }])] },

  // 22159 Assault on Dol Rhugar (stage 1). A: Setup in printed order: the decks are limited to 50 cards; the Power of Mordor deck is shuffled; each player puts 1 Ulchor's Guard into play engaged with him (Thane Ulchor and the four Storm the Castle cards are staged by the piles); the top Power of Mordor card lies faceup
  // under each side quest; each player places 8 cards from the top of his deck under the quest deck and under each side quest (docs/scenarios/vengeance-of-mordor/the-fortress-of-nurn.md, Readings).
  {
    id: `${STAGE_1}:setup:1`,
    cardCode: STAGE_1,
    lines: [`${STAGE_1}:A:1`],
    timing: "setup",
    instructions: [EACH_PLAYER([{ verb: "LimitDeckSize", max: 50 }]), { verb: "ShufflePile", pile: "powerOfMordor" }, EACH_PLAYER([{ verb: "EngageSetAside", code: "21058" }]), { verb: "ShuffleStagedCodes", codes: ["22161", "22162", "22163", "22164"] }, { verb: "PlacePowerCardUnderSideQuests" }, EACH_PLAYER([{ verb: "PlaceDeckCardsUnder", count: 8 }])],
  },
  // B:1 Thane Ulchor cannot leave the staging area. B:2 with 3 progress on the stage it cannot be the current quest (the main quest is not offered). B:3 it cannot be defeated unless it is the end of the round and 3 Castle side quests are in the victory display.
  { id: `${STAGE_1}:constant:1`, cardCode: STAGE_1, lines: [`${STAGE_1}:B:1`], timing: "constant", instructions: [{ verb: "ModifyStat", stat: "cannotLeaveStaging", amount: 1, until: "whileSourceInPlay", holders: ULCHOR_ENEMY }] },
  {
    id: `${STAGE_1}:constant:2`,
    cardCode: STAGE_1,
    lines: [`${STAGE_1}:B:2`],
    timing: "constant",
    condition: { kind: "not", condition: { kind: "less", left: { stat: "progress", of: "self" }, right: 3 } },
    instructions: [{ verb: "ModifyStat", stat: "cannotBeCurrentQuest", amount: 1, until: "whileSourceInPlay", target: "self" }, { verb: "ModifyStat", stat: "mainNotChoosable", amount: 1, until: "whileSourceInPlay", target: "table" }],
  },
  { id: `${STAGE_1}:constant:3`, cardCode: STAGE_1, lines: [`${STAGE_1}:B:3`], timing: "constant", condition: { kind: "flag", stat: "roundEnding", holder: "table", is: false }, instructions: [{ verb: "Restrict", what: "advance" }] },
  { id: `${STAGE_1}:forced:1`, cardCode: STAGE_1, lines: [`${STAGE_1}:B:3`], timing: "forced", trigger: "endOfRound", condition: AT_LEAST_THREE_CASTLES, instructions: [{ verb: "ModifyStat", stat: "roundEnding", amount: 1, until: "endOfPhase", target: "table" }] },

  // 22160 The Final Confrontation (stage 2). A: the top Power of Mordor card is revealed, the encounter discard pile is shuffled into the deck, and Thane Ulchor attacks each player in turn order. B:1 encounter card effects cannot be canceled. B:2 the damage on Ulchor cannot exceed the progress
  // on the stage (no progress, no damage). B:3 when Ulchor is defeated the players win (the stage holds the win: 12 progress alone does not).
  {
    id: `${STAGE_2}:whenRevealed:1`,
    cardCode: STAGE_2,
    lines: [`${STAGE_2}:A:1`],
    timing: "whenRevealed",
    instructions: [{ verb: "RevealPowerOfMordor", onEmpty: "nothing" }, { verb: "ShuffleEncounterDiscard" }, EACH_PLAYER([{ verb: "Pick", pick: ULCHOR_ENEMY }, { verb: "AttackFromStaging", orEngaged: true }])],
  },
  { id: `${STAGE_2}:constant:1`, cardCode: STAGE_2, lines: [`${STAGE_2}:B:1`], timing: "constant", instructions: [{ verb: "ModifyStat", stat: "encounterUncancelable", amount: 1, until: "whileSourceInPlay", target: "table" }] },
  { id: `${STAGE_2}:constant:2`, cardCode: STAGE_2, lines: [`${STAGE_2}:B:2`], timing: "constant", condition: { kind: "less", left: 0, right: { stat: "progress", of: "self" } }, instructions: [{ verb: "ModifyStat", stat: "damageCeiling", amount: { stat: "progress", of: "self" }, until: "whileSourceInPlay", holders: ULCHOR_ENEMY }] },
  { id: `${STAGE_2}:constant:3`, cardCode: STAGE_2, lines: [`${STAGE_2}:B:2`], timing: "constant", condition: { kind: "not", condition: { kind: "less", left: 0, right: { stat: "progress", of: "self" } } }, instructions: [{ verb: "ModifyStat", stat: "cannotTakeDamage", amount: 1, until: "whileSourceInPlay", holders: ULCHOR_ENEMY }] },
  { id: `${STAGE_2}:constant:4`, cardCode: STAGE_2, lines: [`${STAGE_2}:B:3`], timing: "constant", instructions: [{ verb: "ModifyStat", stat: "holdsWin", amount: 1, until: "whileSourceInPlay", target: "self" }] },
  { id: `${STAGE_2}:forced:1`, cardCode: STAGE_2, lines: [`${STAGE_2}:B:3`], timing: "forced", trigger: "enemyDestroyed", subject: { type: "enemy", control: "any", names: ["Thane Ulchor"] }, instructions: [{ verb: "WinGame" }] },

  // 22161 to 22164 Storm the Castle. A:1 the faceup card under it is not in play (a card under another is inert). A:2 Forced: when it becomes the current quest the faceup card under it is revealed, then it is flipped and its B side's When Revealed resolves. B:2 when defeated each player
  // shuffles his cards under it into his deck and draws 1 card.
  ...STORM("22161", BACK("22161", [{ verb: "DiscardUntilEnemies", perPlayer: 1, to: "staging" }])),
  ...STORM("22162", BACK("22162", [{ verb: "DamageEach", amount: 1, pick: { type: "character", control: "any" } }])),
  ...STORM("22163", BACK("22163", [EACH_PLAYER([{ verb: "DiscardRandomUnder", count: 4 }, { verb: "DiscardCopiesOfLooked" }])])),
  ...STORM("22164", BACK("22164", [{ verb: "DiscardUntilEnemies", perPlayer: 1, to: "staging", cardType: "location" }])),
];

export const AUTHORED_REPLACES: readonly string[] = [];
