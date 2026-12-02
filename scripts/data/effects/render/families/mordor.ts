// The pieces The Vengeance of Mordor cycle adds (src/catalog/families/mordor.ts): a treachery of the encounter discard pile attached to an enemy, a lasting effect held by a class of cards, and the verbs and the condition of Danger in Dorwinion.
import { amt, pck, type ConditionTemplates, type Samples, type Templates } from "../family-kit.ts";
import { str } from "../kit.ts";
import { renderCondition } from "../conditions.ts";

const HOLDERS: Record<string, string> = {
  exhaustedCharacters: "each character in play that is exhausted, read as the table stands (one exhausted later in the phase is held too, one that readies is not)",
  sourceTitle: "each card in play with the title of this card, in the staging area, engaged or the active location (a copy that enters play later in the phase is held too)",
};

export const MORDOR_TEMPLATES: Templates = {
  LimitDeckSize: (i) => ({ text: `the acting player's deck and hand together are brought down to ${i.max} cards when they hold more, by ${i.outOfGame === true ? "removing cards from the top of the deck from the game (they are not discarded)" : "discarding cards from the top of the deck"} (a smaller deck is left as it is)`, read: ["max", "outOfGame"] }),
  ShuffleStagedCodes: (i) => ({ text: `the cards in the staging area with the codes ${(i.codes as readonly string[]).map(str).join(", ")} exchange their identities by the game seed, so their order never tells which is which (Setup only)`, read: ["codes"] }),
  PlacePowerCardUnderSideQuests: () => ({ text: "for each encounter side quest in the staging area, in order, the top card of the Power of Mordor deck is placed faceup under it, out of play and owned by nobody (nothing for a side quest when the deck is empty)", read: [] }),
  PlaceDeckCardsUnder: (i) => ({ text: `the top ${i.count} cards of the acting player's deck are placed facedown, still his, ${i.underSelf === true ? "under this card alone" : `under the quest stage card (the quest deck) and then under each side quest in the staging area, ${i.count} under each`} (a deck that runs out places all it has)`, read: ["count", "underSelf"] }),
  PlaceUnderPicked: () => ({ text: "the card this effect picked before its last pick (a card in a hand) is placed facedown under the last picked card, still its player's (nothing when either pick found no card)", read: [] }),
  RevealFaceupUnder: () => ({ text: "each card under this card that no player owns is revealed by the acting player as an encounter card that is not from the encounter deck (the cards players placed under it stay)", read: [] }),
  DiscardRandomUnder: (i) => ({ text: `the acting player discards ${i.count} of his own facedown cards from under this card, picked by the game seed (all of them when fewer); they are the cards this effect looked at`, read: ["count"] }),
  TakeFromUnderPicked: () => ({ text: "the acting player looks at his own facedown cards under the last picked card and adds the one he chooses to his hand (nothing with none under it)", read: [] }),
  DamageExhaustedDiscardAttachment: (i, ctx) => ({
    text: `${amt(i.amount, ctx)} damage is dealt to each ${i.pick ? pck(i.pick, ctx) : "exhausted character in play"}; then${i.discardWhen ? `, if ${renderCondition(i.discardWhen, ctx)} (read when the damage is done),` : ""} the first player discards one attachment of his choice from each character that took damage and is still in play, a character at a time (nothing from one with none)`,
    read: ["amount", "left", "pick", "discardWhen"],
  }),
  AttachTreachery: (i) => ({
    text: `${i.from === "picked" ? "the card this effect picked last, if it lies in the encounter discard pile and is a treachery," : i.from !== "discardTop" ? str(i.from) : `the topmost${i.trait ? ` ${str(i.trait)}` : ""} treachery in the encounter discard pile (the last card put there; nothing when none lies there)`} is attached to the ${str(i.to)} enemy as an attachment, its When Revealed effects and Surge not resolved (nothing when the enemy is not in play or cannot have it)`,
    read: ["from", "trait", "to"],
  }),
  AddRandomSetAsideToStaging: (i) => ({ text: `one random set-aside card with the trait ${str(i.trait)} (drawn by the game seed, by the player who resolves this) is added to the staging area, faceup and not revealed (nothing when none is set aside)`, read: ["trait"] }),
  ConvertAttachedAlly: () => ({ text: "the ally this card is attached to loses the ally card type and gains the enemy card type, its text box blank (its own Attack, Defense and hit points stay, its Threat is its Willpower), and it engages its owner (nothing when the host is not an ally in a player's area)", read: [] }),
  ReturnConvertedAlly: (i) => ({
    text: i.ifOwnerGone === true ? "when the owner of the ally this card is attached to is eliminated, that ally goes to its owner's discard pile as the ally card it printed, and this card is discarded" : "each ally made an enemy by Secret Cultist that no Secret Cultist is attached to any more (this one left play, or the enemy was defeated) goes to its owner's discard pile as the ally card it printed",
    read: ["ifOwnerGone"],
  }),
  ResolveActiveTravel: () => ({ text: "the Travel effect of the active location resolves as an effect of that card: its cost is not paid and the players do not travel (nothing with no active location, a blank text box or no Travel effect)", read: [] }),
  KeepDealtShadow: () => ({ text: "the shadow card just dealt to this enemy becomes its first shadow card, the ones it held lying faceup beside it; when it has a shadow effect it is kept faceup on this enemy past the end of the combat phase, until the enemy leaves play", read: [] }),
  ResolveHeldShadowEffects: () => ({ text: "each faceup shadow card this enemy holds with a shadow effect resolves that effect now against the attack in progress, the defending player resolving it, in the order they were dealt", read: [] }),
  PlaceResourcePerDiscarded: (i) => ({ text: `1 resource is placed on this card for each ${str(i.cardType)} card among those this effect discarded from the top of the players' decks, all the decks counted together`, read: ["cardType"] }),
  RevealFacedownUnder: () => ({ text: "each card facedown under this card is revealed by the acting player as an encounter card that is not from the encounter deck (its When Revealed resolves, a location or enemy is added to the staging area)", read: [] }),
  BarDamageToEngaged: (i) => ({ text: `until the end of the round, enemies engaged with the ${i.who === "firstPlayer" ? "first player" : str(i.who)} cannot take damage, read as the table stands (an enemy that engages that player later in the round is held too)`, read: ["who"] }),
  RevealPowerOfMordor: (i) => ({ text: `${i.removeDamage ? `up to ${(i.removeDamage as { amount: number }).amount} damage token(s) come off the card in play with printed code ${(i.removeDamage as { code: string }).code}, then ` : ""}the first player reveals the top card of the Power of Mordor deck as an encounter card (an objective stays in the staging area, an enemy or a location is added to it; whatever leaves play goes to the encounter discard pile, never back to the deck)${i.onEmpty === "loseGame" ? "; with no card to reveal the players lose the game" : "; with no card to reveal nothing happens"}`, read: ["onEmpty", "removeDamage"] }),
  ShuffleStagesUnder: (i) => ({ text: `the quest cards ${(i.codes as readonly string[]).map(str).join(", ")} are shuffled together on top of the quest deck; the quest then advances in the order of its quest deck, each stage that prints Victory is added to the victory display when it is defeated, and defeating the last one wins the game`, read: ["codes"] }),
  AttachShadowToAttacker: (i) => ({ text: `(a shadow effect) when the attacking enemy is titled "${str(i.title)}", this shadow card attaches to it and leaves the shadow cards, so the attack does not discard it; with another attacker nothing happens`, read: ["title"] }),
  PickLowestDefense: (i, ctx) => ({ text: `the card of the pick with the lowest Defense as the table shows it becomes the picked card (the first player chooses among those tied; nothing is picked when none matches): ${pck(i.pick, ctx)}`, read: ["pick"] }),
  AttachRandomCaptives: (i) => ({ text: `each Camp in the staging area, in code order, takes one random set-aside card of ${(i.codes as readonly string[]).map(str).join(", ")} (drawn by the game seed, one draw each): it enters the staging area faceup, controlled by no player, as an objective guarded by that Camp (the Camp is attached to it) (Setup only)`, read: ["codes"] }),
  PlaceWardensUnderCamps: (i) => ({ text: `each Camp in the staging area, in code order, takes one random set-aside card of ${(i.codes as readonly string[]).map(str).join(", ")} (drawn by the game seed, one draw each) faceup under it, out of play (Setup only)`, read: ["codes"] }),
  ReleaseWarden: (i) => ({ text: `the enemy lying under this Camp enters play ${i.to === "engaged" ? "engaged with the first player" : "in the staging area"} and becomes the picked card (nothing is revealed: no When Revealed effect, no Surge); nothing happens when none lies under it`, read: ["to"] }),
  FreeCampCaptive: () => ({ text: "the first player gains control of the Captive this Camp guarded: it enters his play area faceup and ready, its guard link ends, and the move announces no leaving of play, so the Captive's own \"if it leaves play\" effect does not answer; nothing happens when this Camp guarded none", read: [] }),
  TrimDeck: (i) => ({ text: `the acting player discards cards from the top of his deck until ${i.count} cards are left (a deck of ${i.count} or fewer is left as it is)`, read: ["count"] }),
  PickSideQuestInEncounter: () => ({ text: "the first player chooses one encounter side quest from the encounter deck and discard pile (one of each title is offered); it becomes the picked card, which RevealCard reveals (no card is picked when none lies there)", read: [] }),
  ShuffleUnderIntoDecks: (i) => ({ text: `each card facedown under this card goes into its owner's deck, and each of those decks is shuffled (this card may lie in the discard pile already)${i.draw == null ? "" : `; then each player whose card went back into his deck draws ${i.draw} card(s), in turn order, and a player with none of his under this card draws nothing`}`, read: ["draw"] }),
  EliminateIfDeckEmpty: () => ({ text: "the acting player is eliminated from the game when his deck holds no card", read: [] }),
  PutUnderDial: (i) => ({ text: `the top ${i.count} cards of the acting player's deck are placed facedown ${i.underCard === true ? "under this card (still his" : "under his threat dial (they lie under this card, still his"}, in the order of his deck)`, read: ["count", "underCard"] }),
  DiscardUnderDial: () => ({ text: "the top card under the acting player's threat dial goes to his discard pile (nothing with none under it); the cards under the dials go back into their owners' decks, shuffled, when this card is defeated", read: [] }),
  DiscardCopiesOfLooked: () => ({ text: "the acting player discards each card in his hand, and each card he controls in play, with the title of a card the last discard took (from the top of his deck, or from under a card)", read: [] }),
  BuildCircuit: () => ({ text: "the circuit is built: the six quest stages take their places in it (stage 1 to 6, counterclockwise) and the table holds the circuit, which switches the rules of the race on (Setup only)", read: [] }),
  PlaceCircuitObjectives: (i) => ({ text: `the set-aside objectives ${(i.codes as readonly string[]).map(str).join(" and ")} enter play in the staging area at the first stage of the circuit, each having gone through no stage yet (Setup only)`, read: ["codes"] }),
  RacingTest: (i) => ({
    text: `the first player makes a racing ${str(i.stat)} test: he exhausts one ready character he controls (he chooses; with none X is 0) and discards the top X cards of the encounter deck one at a time, X the ${str(i.stat)} of that character (an empty deck is refilled from the discard pile); to pass the discarded cards must show ${i.base} ${String(i.result).toUpperCase()} result${Number(i.base) === 1 ? "" : "s"} (a WILD counts as both, a card with no mark as neither)${i.perStageDone === true ? ", plus 1 more for each stage the players completed this round" : ""}, plus 1 more for each card in the staging area that holds racingExtraResult; the table then holds racePassed or raceFailed for the instructions after it`,
    read: ["stat", "result", "base", "perStageDone"],
  }),
  PlaceWainridersDamage: (i, ctx) => ({ text: `${amt(i.amount, ctx)} damage is placed on the stage The Wainriders is at (it advances once the damage equals the stage's quest points; the damage is removed from the stage they leave, and a stage not in play counts its printed quest points plus 4 per player)`, read: ["amount"] }),
  RemoveWainridersDamage: (i, ctx) => ({ text: `${amt(i.amount, ctx)} damage is removed from the stage The Wainriders is at (never below 0)`, read: ["amount"] }),
  UndefeatRaceStage: () => ({ text: "the current race stage is not defeated: all progress on it is discarded and it stays the current quest, The Challengers where it is", read: [] }),
  AdvanceChallengers: () => ({ text: "the race stage the players defeated is done: The Challengers goes through it (the second circuit's stage 6 wins the game), moves to the next stage in the circuit and, when the racing test was passed, the excess progress is placed on that stage", read: [] }),
  FinishRaceStage: () => ({ text: "the stage's Forced effect is done: the table hears that the race stage is done, which The Challengers answers", read: [] }),
  ModifyHeld: (i) => ({ text: `${HOLDERS[String(i.holders)] ?? str(i.holders)} gets ${Number(i.amount) > 0 ? "+" : ""}${i.amount} ${str(i.stat)}${i.until === "endOfPhase" ? " until the end of the phase" : ""}`, read: ["stat", "amount", "holders", "until"] }),
};

const CIRCUIT: Record<string, string> = {
  ahead: "The Challengers is ahead of The Wainriders (it has gone through more stages of the circuit than they have)",
  sameStage: "The Challengers is at the same stage of the circuit as The Wainriders",
  racePassed: "the last racing test was passed",
  raceFailed: "the last racing test was failed",
};

export const MORDOR_CONDITIONS: ConditionTemplates = {
  circuit: (c) => ({ text: `${CIRCUIT[String(c.is)] ?? str(c.is)} (false in a game with no circuit)`, read: ["is"] }),
  controlsOutnumberStaging: () => ({ text: "the players control more locations than the staging area holds (the active location is not in the staging area)", read: [] }),
  raisedThreatThisRound: () => ({ text: "the acting player raised their threat this round, by any effect or cost (false unless the table holds the flag noteThreatRaised)", read: [] }),
};

export const MORDOR_CONDITION_SAMPLES: Samples = { circuit: [{ kind: "circuit", is: "ahead" }, { kind: "circuit", is: "sameStage" }, { kind: "circuit", is: "racePassed" }, { kind: "circuit", is: "raceFailed" }], raisedThreatThisRound: [{ kind: "raisedThreatThisRound" }], controlsOutnumberStaging: [{ kind: "controlsOutnumberStaging" }] };

export const MORDOR_SAMPLES: Samples = {
  LimitDeckSize: [{ verb: "LimitDeckSize", max: 50 }, { verb: "LimitDeckSize", max: 50, outOfGame: true }],
  ShuffleStagedCodes: [{ verb: "ShuffleStagedCodes", codes: ["22161", "22162", "22163", "22164"] }],
  PlacePowerCardUnderSideQuests: [{ verb: "PlacePowerCardUnderSideQuests" }],
  PlaceDeckCardsUnder: [{ verb: "PlaceDeckCardsUnder", count: 8 }, { verb: "PlaceDeckCardsUnder", count: 8, underSelf: true }],
  PlaceUnderPicked: [{ verb: "PlaceUnderPicked" }],
  RevealFaceupUnder: [{ verb: "RevealFaceupUnder" }],
  DiscardRandomUnder: [{ verb: "DiscardRandomUnder", count: 4 }],
  TakeFromUnderPicked: [{ verb: "TakeFromUnderPicked" }],
  DamageExhaustedDiscardAttachment: [{ verb: "DamageExhaustedDiscardAttachment", amount: 1 }],
  BuildCircuit: [{ verb: "BuildCircuit" }],
  PlaceCircuitObjectives: [{ verb: "PlaceCircuitObjectives", codes: ["22064", "22065"] }],
  RacingTest: [{ verb: "RacingTest", stat: "defense", result: "straight", base: 1, perStageDone: true }, { verb: "RacingTest", stat: "attack", result: "turn", base: 1 }],
  PlaceWainridersDamage: [{ verb: "PlaceWainridersDamage", amount: 3 }],
  RemoveWainridersDamage: [{ verb: "RemoveWainridersDamage", amount: { dealt: true } }],
  UndefeatRaceStage: [{ verb: "UndefeatRaceStage" }],
  AdvanceChallengers: [{ verb: "AdvanceChallengers" }],
  FinishRaceStage: [{ verb: "FinishRaceStage" }],
  AddRandomSetAsideToStaging: [{ verb: "AddRandomSetAsideToStaging", trait: "Plot" }],
  ConvertAttachedAlly: [{ verb: "ConvertAttachedAlly" }],
  ReturnConvertedAlly: [{ verb: "ReturnConvertedAlly" }, { verb: "ReturnConvertedAlly", ifOwnerGone: true }],
  ResolveActiveTravel: [{ verb: "ResolveActiveTravel" }],
  KeepDealtShadow: [{ verb: "KeepDealtShadow" }],
  ResolveHeldShadowEffects: [{ verb: "ResolveHeldShadowEffects" }],
  PlaceResourcePerDiscarded: [{ verb: "PlaceResourcePerDiscarded", cardType: "event" }],
  RevealFacedownUnder: [{ verb: "RevealFacedownUnder" }],
  RevealPowerOfMordor: [{ verb: "RevealPowerOfMordor", onEmpty: "loseGame" }, { verb: "RevealPowerOfMordor" }],
  ShuffleStagesUnder: [{ verb: "ShuffleStagesUnder", codes: ["21081", "21083", "21084", "21085"] }],
  AttachShadowToAttacker: [{ verb: "AttachShadowToAttacker", title: "City Guard" }],
  PickLowestDefense: [{ verb: "PickLowestDefense", pick: { type: "enemy", control: "any", staging: true, trait: "Easterling" } }],
  PutUnderDial: [{ verb: "PutUnderDial", count: 10 }, { verb: "PutUnderDial", count: 3, underCard: true }],
  TrimDeck: [{ verb: "TrimDeck", count: 40 }],
  AttachRandomCaptives: [{ verb: "AttachRandomCaptives", codes: ["22124", "22125", "22126"] }],
  PlaceWardensUnderCamps: [{ verb: "PlaceWardensUnderCamps", codes: ["22118", "22119", "22120"] }],
  ReleaseWarden: [{ verb: "ReleaseWarden", to: "engaged" }],
  FreeCampCaptive: [{ verb: "FreeCampCaptive" }],
  PickSideQuestInEncounter: [{ verb: "PickSideQuestInEncounter" }],
  ShuffleUnderIntoDecks: [{ verb: "ShuffleUnderIntoDecks" }, { verb: "ShuffleUnderIntoDecks", draw: 1 }],
  EliminateIfDeckEmpty: [{ verb: "EliminateIfDeckEmpty" }],
  DiscardUnderDial: [{ verb: "DiscardUnderDial" }],
  DiscardCopiesOfLooked: [{ verb: "DiscardCopiesOfLooked" }],
  BarDamageToEngaged: [{ verb: "BarDamageToEngaged", who: "firstPlayer", until: "endOfRound" }],
  AttachTreachery: [{ verb: "AttachTreachery", from: "discardTop", trait: "Easterling", to: "self" }, { verb: "AttachTreachery", from: "picked", to: "self" }],
  ModifyHeld: [{ verb: "ModifyHeld", stat: "threat", amount: 2, holders: "sourceTitle", until: "endOfPhase" }, { verb: "ModifyHeld", stat: "willpower", amount: -1, holders: "exhaustedCharacters", until: "endOfPhase" }],
};
