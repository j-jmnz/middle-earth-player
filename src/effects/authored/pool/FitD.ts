import type { Effect, PickSpec } from "../../../catalog/boundary.ts";

// Records for the FitD (Fangs in the Dark, ALeP) player cards (data/cards/FitD.json, 309037 to 309050): Castellan Wilhelm, Saruman, the Oathbreaker allies, the Ring Wall Sentry and Edrik, Army of the Dead, Lord of Isengard, the Ring Walls, The White,
// Fulfil Your Oath and side B of the Tower of Orthanc (that one is in families/player-objectives.ts). The mechanics only this pack prints are in src/catalog/families/fellsummer.ts; docs/scenarios/alep-player-cards.md, Fangs in the Dark, holds the readings.
const WALL_CARDS: PickSpec = { type: "attachment", control: "any", trait: "Wall", attached: false };
const READY_WALL: PickSpec = { ...WALL_CARDS, control: "you", state: "ready" };
const SIDE_A = { kind: "faceUp", side: "A" } as const;
const SIDE_B = { kind: "faceUp", side: "B" } as const;
const OATH_IN_VICTORY = { kind: "inVictory", code: "309049", is: true } as const;
const OATHBREAKER_ALLY = (from: "hand" | "deck"): PickSpec => ({ type: "ally", control: "you", trait: "Oathbreaker", from });
// One search of "up to 3 Oathbreaker allies from your hand and deck": the player takes one from the hand, one from the deck or stops, three times.
const oathbreakerSearch = (from: "hand" | "deck") => ({ id: from, requires: { kind: "canPick" as const, pick: OATHBREAKER_ALLY(from) }, instructions: [{ verb: "Pick" as const, pick: OATHBREAKER_ALLY(from) }, { verb: "PutIntoPlay" as const, card: "picked" as const }] });
const FEAR_ATTACHMENT: PickSpec = { type: "attachment", control: "you", trait: "Fear", hostedBy: "enemy" };
const ANY_ENEMY: PickSpec = { type: "enemy", control: "any", staging: true };
const ARTIFACT_ON_SOURCE: PickSpec = { type: "attachment", control: "you", trait: "Artifact", attachedTo: "source" };
const ARTIFACT_IN_HAND: PickSpec = { type: "attachment", control: "you", trait: "Artifact", from: "hand" };
const icon = (stat: "leadershipIcon" | "loreIcon" | "spiritIcon" | "tacticsIcon") => ({ verb: "ModifyStat", stat, amount: 1, until: "whileSourceInPlay", target: "self" }) as const;
const DOOM = { verb: "Doomed", amount: 1 } as const;
const STAFF_ON_HOST: PickSpec = { type: "attachment", control: "you", trait: "Staff", attachedTo: "host", state: "ready" };
const CONDITION_ATTACHMENT: PickSpec = { type: "attachment", control: "any", trait: "Condition" };
const SARUMAN_ATTACHED_PALANTIR: PickSpec = { type: "attachment", control: "you", names: ["Palantir"], state: "exhausted", attachedTo: "host" };
const SEARCH_TOP: PickSpec = { type: "card", control: "you", from: "deck", top: 5, traits: ["Artifact", "Isengard"] };
const SEARCH_DECK: PickSpec = { type: "card", control: "you", from: "deck", traits: ["Artifact", "Isengard"] };

const searchOption = (id: string, pick: PickSpec, requires?: Effect["condition"]) => ({
  id,
  ...(requires ? { requires } : {}),
  instructions: [{ verb: "Pick" as const, pick }, { verb: "MovePicked" as const, to: "hand" as const }],
});

export const RECORDS: readonly Effect[] = [
  // 309037 Castellan Wilhelm. "Increase your threat elimination level by 2 for each ally you control with the word doomed in their text box": a flag the seat holds (eliminationRaise) while he is in play, the count read when the constants are rebuilt (alep.faq-309037).
  { id: "309038:constant:1", cardCode: "309038", lines: ["309038:A:1"], timing: "constant", condition: { kind: "count", pick: ARTIFACT_ON_SOURCE, min: 1 }, instructions: [icon("leadershipIcon"), icon("loreIcon"), icon("spiritIcon"), icon("tacticsIcon")] },
  { id: "309038:constant:2", cardCode: "309038", lines: ["309038:A:1"], timing: "constant", instructions: [{ verb: "ModifyStat", stat: "artifactsBound", amount: 1, until: "whileSourceInPlay", target: "self" }, { verb: "ModifyStat", stat: "cannotBeDiscardedByEncounter", amount: 1, until: "whileSourceInPlay", holders: ARTIFACT_ON_SOURCE }] },
  { id: "309038:action:1", cardCode: "309038", lines: ["309038:A:2"], timing: "action", condition: { kind: "canPick", pick: ARTIFACT_IN_HAND }, instructions: [{ verb: "Pick", pick: ARTIFACT_IN_HAND }, { verb: "AttachPickedToSource" }, { verb: "Delay", until: "endOfRound", subject: "picked", instructions: [{ verb: "Discard", target: { kind: "picked" } }] }] },
  { id: "309037:constant:1", cardCode: "309037", lines: ["309037:A:1"], timing: "constant", instructions: [{ verb: "ModifyStat", stat: "eliminationRaise", amount: { count: { type: "ally", control: "you", doomedWord: true }, times: 2 }, until: "whileSourceInPlay", target: "actorSeat" }] },
  // The Setup: both Walls come from the collection and go into the play area as attachments to it (alep.faq-309037); they stay in play if Wilhelm leaves.
  { id: "309037:setup:1", cardCode: "309037", lines: ["309037:A:2"], timing: "setup", instructions: [{ verb: "TakeCardFromCollection", code: "309046" }, { verb: "PutIntoPlay", card: "picked" }, { verb: "TakeCardFromCollection", code: "309047" }, { verb: "PutIntoPlay", card: "picked" }] },
  // 309046 and 309047 Ring Wall A and B. "Cannot be included in a deck" is a deckbuilding rule and the card's data says it is not deck-legal (data/overrides.json); the Walls are attached to the play area (PlayInto) and are Wall cards (alep.faq-309046).
  { id: "309046:constant:1", cardCode: "309046", lines: ["309046:A:1"], timing: "constant", instructions: [{ verb: "DeckRule", rule: { kind: "notInDeck" } }, { verb: "PlayInto", into: "playArea" }, { verb: "ModifyStat", stat: "immuneToNonWall", amount: 1, until: "whileSourceInPlay", holders: WALL_CARDS }, { verb: "ControlLimit", trait: "Wall", max: 2 }] },
  // 309046:A:2. X is read as the Action is triggered (alep.faq-309046): a new arrangement clears the row, then the actor puts up to X allies in it. An ally is between the Walls while it holds the flag and Ring Wall A stays in play.
  { id: "309046:action:1", cardCode: "309046", lines: ["309046:A:2"], timing: "action", condition: { kind: "phase", is: "Planning" }, instructions: [{ verb: "ClearWallRow" }, { verb: "Each", pick: { type: "ally", control: "you" }, upTo: { threat: "tens" }, instructions: [{ verb: "ModifyStat", stat: "betweenWalls", amount: 1, until: "whileSourceInPlay", target: "picked" }] }] },
  // 309047:A:2. The allies are declared as defenders for the attack (rr.multiple-defenders): AddDefender joins each to the defenders, pooling the Defense; sentinel eligibility is still required (canDefend, alep.faq-309046).
  { id: "309047:response:1", cardCode: "309047", lines: ["309047:A:2"], timing: "response", trigger: "declaredDefender", eventSeat: "you", subject: { type: "ally", control: "you", betweenWalls: true }, condition: { kind: "all", conditions: [{ kind: "exhaustedToDefend" }, { kind: "canPick", pick: READY_WALL }] }, instructions: [{ verb: "Pick", pick: READY_WALL }, { verb: "Exhaust", target: { kind: "picked" } }, DOOM, { verb: "Each", pick: { type: "ally", control: "you", betweenWalls: true, canDefend: true }, upTo: "any", instructions: [{ verb: "AddDefender" }] }] },
  { id: "309047:constant:1", cardCode: "309047", lines: ["309047:A:1"], timing: "constant", instructions: [{ verb: "DeckRule", rule: { kind: "notInDeck" } }, { verb: "PlayInto", into: "playArea" }] },
  // 309049 Fulfil Your Oath. Setup runs as one record with no per-instruction condition (rules/setup/search.ts), so "if Aragorn is in play, place 3 progress" counts the different titles of Aragorn in play (1 or 0) times 3.
  // A:1: the deck rules (traitCards, onePlayer) are read by the deck check and the loadout check; Setup puts the quest into play from the deck, the Forced flips it when it is added to the victory display (it hears the defeat from there).
  { id: "309049:constant:1", cardCode: "309049", lines: ["309049:A:1"], timing: "constant", condition: SIDE_A, instructions: [{ verb: "DeckLimit", copies: 1 }, { verb: "DeckRule", rule: { kind: "traitCards", trait: "Oathbreaker", min: 3 } }, { verb: "DeckRule", rule: { kind: "onePlayer" } }] },
  { id: "309049:setup:1", cardCode: "309049", lines: ["309049:A:2"], timing: "setup", instructions: [{ verb: "PutIntoPlay", card: "self" }, { verb: "ShuffleDeck" }, { verb: "PlaceProgressOn", amount: { count: { type: "character", control: "any", names: ["Aragorn"] }, distinct: true, times: 3 }, target: "self" }] },
  { id: "309049:forced:1", cardCode: "309049", lines: ["309049:A:3"], timing: "forced", trigger: "questDefeated", subject: "self", fromVictory: true, condition: SIDE_A, instructions: [{ verb: "FlipCard" }] },
  { id: "309049:response:1", cardCode: "309049", lines: ["309049:B:1"], timing: "response", trigger: "flipped", subject: "self", fromVictory: true, condition: SIDE_B, instructions: [{ verb: "Pick", pick: { type: "player", control: "any" } }, { verb: "ActAs", who: "pickedPlayer" }, { verb: "Repeat", times: 3, instructions: [{ verb: "Choose", who: "actor", options: [oathbreakerSearch("hand"), oathbreakerSearch("deck"), { id: "stop", instructions: [] }] }] }, { verb: "ShuffleDeck" }] },
  // 309039, 309040 and 309041 Oathbreaker allies. "Cannot enter play unless Fulfil Your Oath is in the victory display" bars playing and putting into play (families/fellsummer/bars.ts).
  { id: "309039:constant:1", cardCode: "309039", lines: ["309039:A:1"], timing: "constant", instructions: [{ verb: "CannotEnterUnless", condition: OATH_IN_VICTORY }] },
  { id: "309040:constant:1", cardCode: "309040", lines: ["309040:A:1"], timing: "constant", instructions: [{ verb: "CannotEnterUnless", condition: OATH_IN_VICTORY }] },
  { id: "309041:constant:1", cardCode: "309041", lines: ["309041:A:1"], timing: "constant", instructions: [{ verb: "CannotEnterUnless", condition: OATH_IN_VICTORY }] },
  // 309049:B:2. The grant is a constant of the quest in the victory display (a record whose condition is sourceIn victory works from there); only side B has the record, so side A grants nothing.
  { id: "309049:constant:2", cardCode: "309049", lines: ["309049:B:2"], timing: "constant", condition: { kind: "sourceIn", zone: "victory" }, instructions: [{ verb: "DiscardPlayGrant", pick: { type: "ally", control: "you", trait: "Oathbreaker" }, threat: 1, perRound: 3 }] },
  // 309039 and 309040: "Action: Attach to an enemy. Counts as a Fear attachment with the text: ...". The ally attaches itself (AttachSourceTo), and while it is attached it counts as an attachment with the trait Fear and gives its host the text; the attached ally is no character (alep.faq-309039).
  { id: "309039:action:1", cardCode: "309039", lines: ["309039:A:2"], timing: "action", condition: { kind: "all", conditions: [{ kind: "sourceIn", zone: "play" }, { kind: "canPick", pick: ANY_ENEMY }] }, instructions: [{ verb: "Pick", pick: ANY_ENEMY }, { verb: "AttachSourceTo", card: "picked" }] },
  { id: "309039:constant:2", cardCode: "309039", lines: ["309039:A:2"], timing: "constant", condition: { kind: "matches", card: "host", pick: ANY_ENEMY }, instructions: [{ verb: "CountsAs", cardType: "attachment", trait: "Fear" }, { verb: "ModifyStat", stat: "fearAttached", amount: 1, until: "whileSourceInPlay", target: "host" }, { verb: "ModifyStat", stat: "noShadowDealt", amount: 1, until: "whileSourceInPlay", target: "host" }] },
  { id: "309040:action:1", cardCode: "309040", lines: ["309040:A:2"], timing: "action", condition: { kind: "all", conditions: [{ kind: "sourceIn", zone: "play" }, { kind: "canPick", pick: ANY_ENEMY }] }, instructions: [{ verb: "Pick", pick: ANY_ENEMY }, { verb: "AttachSourceTo", card: "picked" }] },
  { id: "309040:constant:2", cardCode: "309040", lines: ["309040:A:2"], timing: "constant", condition: { kind: "matches", card: "host", pick: ANY_ENEMY }, instructions: [{ verb: "CountsAs", cardType: "attachment", trait: "Fear" }, { verb: "ModifyStat", stat: "fearAttached", amount: 1, until: "whileSourceInPlay", target: "host" }, { verb: "ModifyStat", stat: "cannotTriggerForced", amount: 1, until: "whileSourceInPlay", target: "host" }] },
  // 309041 King of the Dead.
  { id: "309041:constant:2", cardCode: "309041", lines: ["309041:A:2"], timing: "constant", instructions: [{ verb: "ModifyStat", stat: "attack", amount: 2, until: "whileSourceInPlay", holders: { type: "character", control: "any", trait: "Oathbreaker" }, when: { kind: "attacking", enemy: { type: "enemy", control: "any", fearAttached: true } } }] },
  // 309044 Army of the Dead: "Choose an enemy with a Fear attachment you control" is the pick of that attachment; the effect repeats any number of times (Each, up to any), then the event is removed from the game (RemoveSourceFromGame).
  { id: "309044:constant:1", cardCode: "309044", lines: ["309044:A:1"], timing: "constant", instructions: [{ verb: "PlayOnlyIf", condition: OATH_IN_VICTORY }] },
  { id: "309044:action:1", cardCode: "309044", lines: ["309044:A:2"], timing: "action", instructions: [{ verb: "Each", pick: FEAR_ATTACHMENT, upTo: "any", instructions: [{ verb: "ReturnFearAttachment", damage: 2 }] }, { verb: "RemoveSourceFromGame" }] },
  // 309042 Ring Wall Sentry.
  { id: "309042:action:1", cardCode: "309042", lines: ["309042:A:1"], timing: "action", limit: "oncePerPhase", condition: { kind: "phase", is: "Combat" }, instructions: [DOOM, { verb: "ModifyStat", stat: "sentinel", amount: 1, until: "endOfPhase", holders: { type: "ally", control: "any", names: ["Ring Wall Sentry"] } }] },
  { id: "309042:response:1", cardCode: "309042", lines: ["309042:A:2"], timing: "response", trigger: "defended", subject: "self", limit: "oncePerPhase", instructions: [{ verb: "Ready", target: "self" }] },
  // 309043 Edrik Ravenhelm (alep.errata.309043): up to X different Isengard characters, so the player may stop early; X is the tens digit of the threat when the ability resolves.
  { id: "309043:action:1", cardCode: "309043", lines: ["309043:A:1"], timing: "action", limit: "oncePerPhase", instructions: [DOOM, { verb: "Each", pick: { type: "character", control: "any", trait: "Isengard" }, upTo: { threat: "tens" }, instructions: [{ verb: "ModifyStat", stat: "attack", amount: 1, until: "endOfPhase", target: "picked" }] }] },
  // 309045 Lord of Isengard: "Saruman" is a name; "Palantir" is the card title of 06090.
  { id: "309045:constant:1", cardCode: "309045", lines: ["309045:A:1"], timing: "constant", instructions: [{ verb: "AttachesTo", host: { kind: "hero", name: "Saruman" } }, { verb: "GrantTrait", trait: "Noble" }] },
  { id: "309045:action:1", cardCode: "309045", lines: ["309045:A:2"], timing: "action", cost: { kind: "exhaustSelf" }, instructions: [{ verb: "Choose", who: "actor", options: [
    searchOption("deck", SEARCH_DECK, { kind: "canPick", pick: SARUMAN_ATTACHED_PALANTIR }),
    searchOption("top", SEARCH_TOP),
    { id: "none", instructions: [] },
  ] }, { verb: "ShuffleDeck" }] },
  // 309048 The White: Doomed 1 is the keyword; the discard bar is both flags a card effect is told apart by.
  { id: "309048:constant:1", cardCode: "309048", lines: ["309048:A:1"], timing: "constant", instructions: [{ verb: "DeckLimit", copies: 1 }] },
  { id: "309048:constant:2", cardCode: "309048", lines: ["309048:A:2"], timing: "constant", instructions: [{ verb: "AttachesTo", host: { kind: "character" }, hosts: [{ type: "character", control: "any", trait: "Istari" }] }, { verb: "ModifyStat", stat: "cannotBeDiscardedByEncounter", amount: 1, until: "whileSourceInPlay", target: "host" }, { verb: "ModifyStat", stat: "cannotBeDiscardedByPlayer", amount: 1, until: "whileSourceInPlay", target: "host" }] },
  { id: "309048:action:1", cardCode: "309048", lines: ["309048:A:3"], timing: "action", condition: { kind: "all", conditions: [{ kind: "canPick", pick: STAFF_ON_HOST }, { kind: "canPick", pick: CONDITION_ATTACHMENT }] }, instructions: [{ verb: "Pick", pick: STAFF_ON_HOST }, { verb: "Exhaust", target: { kind: "picked" } }, { verb: "Pick", pick: CONDITION_ATTACHMENT }, { verb: "Discard", target: { kind: "picked" } }] },
];

export const REPLACES: readonly string[] = [];
