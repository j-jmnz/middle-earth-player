// The vocabulary The Vengeance of Mordor cycle (A Shadow in the East, The River Running and the scenarios after it) adds to effect records: verbs, triggers and stat flags. effect-schema-verbs.ts, effect-schema.ts and
// effect-schema-stats.ts compose them. src/rules/families/mordor runs the verbs below and answers the one hook the shared engine calls (a holder class of a lasting effect, an enemy considered engaged by its engagement cost and the threat lock it brings, damage barred to a seat's engaged enemies and a threat raise noted, the enemies that engage by a constant line).
import { z } from "zod";

import type { CatalogFamily } from "../family-manifest.ts";
import { verbFlags } from "../verb-flags.ts";
import { pickSchema } from "../effect-schema-pick.ts";
import { amountSchema, cardRefSchema } from "../effect-schema-amount.ts";
import { conditionSchema, when } from "../effect-schema-conditions.ts";

const VERBS = [
  // "Attach the top Easterling treachery in the discard pile to it" (21021:A:1, 21021:A:2, 21024:A:2), "Attach that treachery to Easterling Captain" (21017:A:1): a treachery of the encounter discard pile lies attached to the enemy `to` (the source, the answered event's
  // subject, the attacking enemy ...) without its When Revealed or Surge resolving (rr.attachment-cards). `from: discardTop`: the topmost treachery of the pile with `trait` (the last one put there); `from: picked`: the card the running effect picked last
  // (a DiscardUntil that discarded it), only while it lies in the pile. Nothing attaches with no such card, or to a host that cannot have it.
  z.strictObject({ verb: z.literal("AttachTreachery"), from: z.enum(["discardTop", "picked"]), trait: z.string().min(1).optional(), to: cardRefSchema, ...when }),
  // "Each exhausted character gets -1 Willpower until the end of the phase" (21027:A:2), "Each copy of Rolling Plains gets +2 Threat until the end of the phase" (21025:A:1): a lasting effect on a class of cards, read live (faq.lasting-effects), so a card that joins the class later in the
  // phase is held too and one that leaves it is not. `holders: exhaustedCharacters`: every character in play that is exhausted now; `holders: sourceTitle`: every card in play (staging area, engaged or the active location) with the title of the source.
  z.strictObject({ verb: z.literal("ModifyHeld"), stat: z.enum(["willpower", "threat"]), amount: z.number().int(), holders: z.enum(["exhaustedCharacters", "sourceTitle"]), until: z.literal("endOfPhase"), ...when }),
  // "Add 1 random set aside Plot objective to the staging area" (21078:A:1), "Add 1 random set-aside Cultist enemy to the staging area" (21079:A:1): one set-aside card with the Trait, drawn by the game seed, is added to the staging area (entering play, not revealed). The player who resolves the card
  // draws without looking (docs/scenarios/vengeance-of-mordor/danger-in-dorwinion.md, Readings); with none set aside with the Trait nothing is added.
  z.strictObject({ verb: z.literal("AddRandomSetAsideToStaging"), trait: z.string().min(1), ...when }),
  // Secret Cultist (21039:A:1), the source attached to an ally: the ally loses the ally card type and gains the enemy card type, its text box blank, and engages its owner. The ally keeps its card with the code `<code>~enemy` (rules/core/printed.ts, the code of a fallen hero), engaged with its owner.
  z.strictObject({ verb: z.literal("ConvertAttachedAlly"), ...when }),
  // "If Secret Cultist is discarded, or the attached ally's owner is eliminated, discard attached ally" (21039:A:1): every converted ally still an enemy, or defeated as one, is its owner's card again in the owner's discard pile. `ifOwnerGone`: only when the owner of the ally the source is attached to is
  // eliminated, and then the source is discarded too.
  z.strictObject({ verb: z.literal("ReturnConvertedAlly"), ifOwnerGone: z.literal(true).optional(), ...when }),
  // "Resolve the Travel effect on the active location" (21051:A:1, 21051:A:2): the Travel line of the active location runs as an effect, its cost unpaid and the location not moved (rr.travel, rr.cost). With no active location, or no Travel line on it, nothing happens.
  verbFlags(z.strictObject({ verb: z.literal("ResolveActiveTravel"), ...when }), { runsInFrame: true }),
  // "Do not discard shadow cards dealt to Black Númenórean if they have a shadow effect" (21032:A:2): the shadow card the source enemy was just dealt (the card of the answered `shadowDealtTo` event) is kept faceup after its attack, past the end of the combat phase, when it has a shadow effect; it comes before the
  // cards the enemy held already, so the attack resolves it and the cards held stay as they are.
  z.strictObject({ verb: z.literal("KeepDealtShadow"), ...when }),
  // "When Black Númenórean attacks, resolve each of his faceup shadow cards as if they had been dealt this round" (21032:A:3): the shadow effects of the faceup shadow cards the source holds resolve against the attack in progress, in the order dealt, the defending player resolving them.
  verbFlags(z.strictObject({ verb: z.literal("ResolveHeldShadowEffects"), ...when }), { runsInFrame: true }),
  // "Place 1 resource here for each event discarded this way" (21033:A:2): one resource goes on the source for each card of the type that the effect discarded from the top of the players' decks (DiscardFromDeck), all the decks counted together.
  z.strictObject({ verb: z.literal("PlaceResourcePerDiscarded"), cardType: z.literal("event"), ...when }),
  // "Reveal each facedown card under it" (21047:A:2): each card facedown under the source is revealed as an encounter card, not from the encounter deck (rr.reveal), by the actor.
  verbFlags(z.strictObject({ verb: z.literal("RevealFacedownUnder"), ...when }), { runsInFrame: true }),
  // "Until the end of the round, enemies engaged with the first player cannot take damage" (21042:A:2): a lasting effect of an encounter card read live (faq.lasting-effects): every enemy engaged with the first player now cannot take damage, one that engages him later too.
  z.strictObject({ verb: z.literal("BarDamageToEngaged"), who: z.literal("firstPlayer"), until: z.literal("endOfRound"), ...when }),
  // "Shuffle each of the stage 2 quest cards together and place them facedown under this stage" (21080:A:1): the stages named by `codes` go on top of the quest deck in a random order, as ShuffleStages does, and the quest advances in the order of its quest deck: the stage that names it is `ordered`
  // (src/catalog/stage-order.ts) and each stage that prints Victory is added to the victory display when it is defeated, the last one defeated winning the game (families/quest/order.ts).
  z.strictObject({ verb: z.literal("ShuffleStagesUnder"), codes: z.array(z.string().min(1)).min(2) }),
  // "Reveal the top card of the Power of Mordor deck. If you cannot, the players lose the game" (21053:A:1; vom.power-of-mordor-deck-the-temple-of-doom): the first player reveals the top card of the pile `powerOfMordor` as an encounter card (rr.reveal); it goes to the staging area, or to the encounter discard pile, never
  // back to its deck. `onEmpty: loseGame`: with no card to reveal the players lose the game. `removeDamage`: that many damage tokens come off the card with the code first, then the card is revealed (21053:A:1 "remove 4 of them and reveal").
  verbFlags(z.strictObject({ verb: z.literal("RevealPowerOfMordor"), onEmpty: z.enum(["loseGame", "nothing"]), removeDamage: z.strictObject({ code: z.string(), amount: z.number().int().positive() }).optional(), ...when }), { runsInFrame: true }),
  // "Attach to the Easterling enemy with the lowest Defense without a copy of Fanaticism" (21060:A:2): of the cards the pick matches, the one with the lowest Defense as the table shows it becomes the picked card; the first player chooses among those tied (rr.first-player).
  // Nothing is picked when none matches.
  z.strictObject({ verb: z.literal("PickLowestDefense"), pick: pickSchema, ...when }),
  // "Each player places the top 10 cards of his deck facedown under his threat dial (without looking at them)" (21065:A:1): the top `count` cards of the actor's deck lie facedown under the source, still his, in the order of his deck. `underCard` changes the render words only (Hideous Deeps 22101:A:1 says "under this card"); the engine holds the cards the same way.
  z.strictObject({ verb: z.literal("PutUnderDial"), count: z.number().int().positive(), underCard: z.literal(true).optional(), ...when }),
  // "he discards the top card from under his threat dial" (21065:A:2): the top card the source holds under the actor's threat dial goes to his discard pile; with none under it nothing happens. The cards go back into their owners' decks, shuffled, when the source is defeated (the settle sweep, src/rules/families/mordor/dial.ts).
  z.strictObject({ verb: z.literal("DiscardUnderDial"), ...when }),
  // "he must discard those copies as well" (21084:B:1): after a DiscardFromDeck, the actor discards each card in his hand and each card he controls in play that has the title of a card that discard took from his deck.
  z.strictObject({ verb: z.literal("DiscardCopiesOfLooked"), ...when }),
  // "If attacking enemy is City Guard, attach Extra Vigil to it" (22045:A:2): the shadow card the source is attaches to the attacking enemy when its title is `title`, faceup, and leaves the shadow cards so the attack does not discard it; for any other attacker nothing happens.
  z.strictObject({ verb: z.literal("AttachShadowToAttacker"), title: z.string().min(1), ...when }),
  // "Build the circuit (see insert)" (22075:A:1; vom.the-circuit): the six quest stages become the circuit in their order (each holds `circuitStage`, 1 to 6) and the table holds `circuit`, which switches the rest of the Challenge of the Wainriders rules on. A Setup verb.
  verbFlags(z.strictObject({ verb: z.literal("BuildCircuit"), ...when }), { setupRuns: "top" }),
  // "Place The Wainriders and The Challengers objective cards at this stage" (22075:A:1): the set-aside objectives `codes` enter play in the staging area; each counts the stages it has gone through (`circuitSteps`), 0 at the first stage. A Setup verb.
  verbFlags(z.strictObject({ verb: z.literal("PlaceCircuitObjectives"), codes: z.array(z.string().min(1)).length(2), ...when }), { setupRuns: "top" }),
  // "Make a racing Defense test. To pass requires 1 STRAIGHT result, plus an additional STRAIGHT result for each stage you have completed this round" (22075:B:2 to 22080:B:2, 22072:A:2; vom.racing-x-tests): the first player exhausts one ready character he controls (he chooses), X is its `stat`, the top X cards of the encounter deck are
  // discarded one at a time (an empty deck is refilled from the discard pile), and the test is passed when the discarded cards show `base` results of `result` (a WILD counts as both), plus one for each stage completed this round with `perStageDone`, plus one for each card in the staging area that holds `racingExtraResult`.
  // With no ready character X is 0. The table then holds `racePassed` or `raceFailed` until the next test, for the condition `circuit`.
  verbFlags(z.strictObject({ verb: z.literal("RacingTest"), stat: z.enum(["willpower", "attack", "defense"]), result: z.enum(["straight", "turn"]), base: z.number().int().positive(), perStageDone: z.literal(true).optional(), ...when }), { runsInFrame: true }),
  // "Place 2 damage on The Wainriders' stage" (22067:A:3, 22068:A:1, 22064:A:2 ...): damage tokens go on the stage card The Wainriders is at (no cap; the objective advances when they reach its quest points, 22064:A:1).
  z.strictObject({ verb: z.literal("PlaceWainridersDamage"), amount: amountSchema, ...when }),
  // "remove an equal amount of damage from The Wainriders' stage" (22070:A:1): damage comes off that stage, never below 0.
  z.strictObject({ verb: z.literal("RemoveWainridersDamage"), amount: amountSchema, ...when }),
  // "this stage is not defeated and all progress here is discarded" (22080:B:2): the current race stage loses all its progress and stays the current quest, The Challengers where it is.
  z.strictObject({ verb: z.literal("UndefeatRaceStage"), ...when }),
  // "advance this card to the next quest stage in the circuit" (22065:A:1): the race stage the players defeated is done (a lap with stage 6, the win at the second); The Challengers moves to the next stage and, when the racing test was passed, the excess progress goes on it. Heard after `raceStageDone`.
  z.strictObject({ verb: z.literal("AdvanceChallengers"), ...when }),
  // The last instruction of a race stage's Forced effect, after its racing test and what a failed test does: the table hears `raceStageDone`, which The Challengers' Forced effect answers. The order is fixed by it: The Challengers cannot advance before the stage's test is made (vom.racing-x-tests-example).
  z.strictObject({ verb: z.literal("FinishRaceStage"), ...when }),
  // "Each player with more than 40 cards in his deck discards cards from the top of his deck until he has 40 cards left" (22106:A:1): the actor discards from the top of his deck down to `count` cards; a deck of `count` or fewer is left as it is. A Setup verb.
  verbFlags(z.strictObject({ verb: z.literal("TrimDeck"), count: z.number().int().positive(), ...when }), { setupRuns: "inForEachPlayer" }),
  // "Search the encounter deck and discard pile for an encounter side quest and reveal it" (22107:A:1): the first player chooses one encounter side quest from the encounter deck and discard pile; it becomes the picked card, which RevealCard reveals. With none there, no card is picked.
  verbFlags(z.strictObject({ verb: z.literal("PickSideQuestInEncounter"), ...when }), { runsInFrame: true }),
  // "shuffle each facedown card under it into its owner's deck" (22101:A:2): each card facedown under the source goes back into its owner's deck, and each owner's deck is shuffled. A source that has left play (Hideous Deeps explored) still gives them back.
  z.strictObject({ verb: z.literal("ShuffleUnderIntoDecks"), draw: z.number().int().positive().optional(), ...when }),
  // "If a player has no cards left in his deck, he is eliminated from the game" (22106:B:2, 22107:B:2): the actor is eliminated when his own deck holds no card (rr.running-out-of-cards, rr.player-elimination).
  z.strictObject({ verb: z.literal("EliminateIfDeckEmpty"), ...when }),
  // "Attach a random Captive objective-ally to each Camp location as a guarded objective" (22135:A:1): for each Camp in the staging area, in code order, the first player draws one set-aside card with one of the codes by the game seed, without looking (docs/scenarios/vengeance-of-mordor/the-land-of-sorrow.md, Readings). It lies faceup in the staging area, controlled by nobody, and the Camp is attached to it as its guard (rr.guarded). A Setup verb.
  verbFlags(z.strictObject({ verb: z.literal("AttachRandomCaptives"), codes: z.array(z.string().min(1)).min(1), ...when }), { setupRuns: "top" }),
  // "Place one random Warden enemy faceup (but not in play) under each Camp location" (22135:A:1): the same draw for each Camp, in code order; the enemy lies faceup under the Camp, out of play. A Setup verb.
  verbFlags(z.strictObject({ verb: z.literal("PlaceWardensUnderCamps"), codes: z.array(z.string().min(1)).min(1), ...when }), { setupRuns: "top" }),
  // "Add the enemy under it to the staging area" (22121:A:1, 22123:A:1), "the enemy under it engages the first player" (22122:A:1): the enemy under the source Camp enters play, not revealed, in the staging area (`staging`) or engaged with the first player (`engaged`), and becomes the picked card the lines that follow name. Nothing happens with none under it.
  z.strictObject({ verb: z.literal("ReleaseWarden"), to: z.enum(["staging", "engaged"]), ...when }),
  // "The first player gains control of the objective ally it was guarding" (22121:A:2, 22122:A:2, 22123:A:2): the objective-ally the source Camp guards joins the first player's play area, faceup and ready; the Camp guards nothing after. Nothing happens when it guards none.
  z.strictObject({ verb: z.literal("FreeCampCaptive"), ...when }),
  // "Player decks cannot exceed 50 cards" (22159:A:1): the actor's deck and hand together are brought down to `max` cards when over it, by discarding cards from the top of the deck (the Setup does not refuse the game, as TrimDeck trims in Under the Ash Mountains). The quest Setup runs after the opening hand.
  // `outOfGame`: the cards beyond the limit are removed from the game, not discarded, so no discard pile changes (the Deadmen's Dike Nightmare deck, 903919:A:2: the pile is read by Cursed Dead, Curse of Angmar and Gather Your Courage; rr.deckbuilding).
  verbFlags(z.strictObject({ verb: z.literal("LimitDeckSize"), max: z.number().int().positive(), outOfGame: z.literal(true).optional(), ...when }), { setupRuns: "inForEachPlayer" }),
  // "all 4 copies of the Storm the Castle side quest" (vom.storm-the-castle, 22159:A:1): the copies in the staging area that hold one of the codes exchange their codes by the game seed, so the order of the staging area never tells which B side a copy has. A Setup verb.
  verbFlags(z.strictObject({ verb: z.literal("ShuffleStagedCodes"), codes: z.array(z.string().min(1)).min(2), ...when }), { setupRuns: "top" }),
  // "Place the top card of The Power of Mordor deck faceup under each side quest in play" (22159:A:1): for each encounter side quest in the staging area, in staging order, the top card of the Power of Mordor deck lies faceup under it, owned by nobody and out of play. Nothing for a side quest when the deck is empty. A Setup verb.
  verbFlags(z.strictObject({ verb: z.literal("PlacePowerCardUnderSideQuests"), ...when }), { setupRuns: "top" }),
  // "Each player places 8 cards from top of his deck under the quest deck and each side quest in play" (22159:A:1): the actor's top `count` cards go facedown, still his, first under the quest stage card (the quest deck), then under each side quest in the staging area, in staging order (a deck with fewer cards puts all it has). A Setup verb.
  // `underSelf`: the cards go facedown under the source card alone, whatever the stage and the side quests ("Each player places the top 8 cards of his deck facedown under this quest", 903927:A:2); they are still their owners' (ShuffleUnderIntoDecks gives them back).
  verbFlags(z.strictObject({ verb: z.literal("PlaceDeckCardsUnder"), count: z.number().int().positive(), underSelf: z.literal(true).optional(), ...when }), { setupRuns: "inForEachPlayer" }),
  // "Place 1 card from your hand facedown under a Castle side quest" (22149:A:1, 22153:A:2): the card the running effect picked before its last pick (a card of the actor's hand) goes facedown under the last picked card, still the actor's. Nothing happens when either pick found no card.
  z.strictObject({ verb: z.literal("PlaceUnderPicked"), ...when }),
  // "Reveal the faceup encounter card underneath this quest" (22161:A:2): each card under the source that no player owns is revealed by the actor as an encounter card that is not from the encounter deck. The cards players placed under it stay.
  verbFlags(z.strictObject({ verb: z.literal("RevealFaceupUnder"), ...when }), { runsInFrame: true }),
  // "Each player randomly discards 4 of his cards from under this quest" (22163:B:1): the actor discards `count` of his own facedown cards under the source, picked by the game seed (all of them when fewer), to his discard pile. The discarded cards are the effect's looked cards, which DiscardCopiesOfLooked reads.
  z.strictObject({ verb: z.literal("DiscardRandomUnder"), count: z.number().int().positive(), ...when }),
  // "Each player looks at his facedown cards under that quest and adds 1 to his hand" (22158:A:3): the actor chooses one of his own facedown cards under the last picked card and adds it to his hand. Nothing happens with none under it.
  verbFlags(z.strictObject({ verb: z.literal("TakeFromUnderPicked"), ...when }), { runsInFrame: true }),
  // "Deal 1 damage to each exhausted character. Discard an attachment from each character damaged by this effect" (22157:A:1): `amount` damage to each exhausted character in play, then the first player discards one attachment of his choice from each character that took damage and is still in play. `left` is engine use: the damaged characters still to lose an attachment.
  // `pick`: the characters that take the damage instead of the exhausted ones ("Deal 1 damage to each questing character", 904006:A:1); `discardWhen`: the attachments come off only while it holds ("If it is Night, discard an attachment from each character damaged by this effect").
  verbFlags(z.strictObject({ verb: z.literal("DamageExhaustedDiscardAttachment"), amount: amountSchema, left: z.array(z.string()).optional(), pick: pickSchema.optional(), discardWhen: conditionSchema.optional(), ...when }), { runsInFrame: true }),
] as const;

const TRIGGERS = [
  // About a race stage that is the current quest and has as much progress as quest points, in the quest phase (22075:B:2 to 22080:B:2: "Forced: When this stage is defeated"); queued by the settle sweep of families/mordor/circuit.ts.
  "raceStageDefeated",
  // About no card: a race stage's Forced effect is done (FinishRaceStage); The Challengers advances (22065:A:1).
  "raceStageDone",
] as const;

const FLAGS = [
  // On a table: a seat's raised threat is noted until the end of the round (the Setup of Danger in Dorwinion sets it), for the condition `raisedThreatThisRound` (21048:A:2).
  "noteThreatRaised",
  // On a seat (engine use): its threat was raised this round.
  "raisedThreat",
  // On a shadow card (engine use): kept faceup on its enemy (KeepDealtShadow).
  "keptShadow",
  // Engine use, held by `mordor:noDamage:<seat>`: the enemies engaged with the seat cannot take damage (BarDamageToEngaged).
  "noDamageToEngaged",
  // On an enemy (21066:A:2): it engages the first player at once, whatever its engagement cost, and stays engaged with him (the settle sweep, src/rules/families/mordor/engage.ts).
  "engagesFirstPlayer",
  // On an enemy (21058:A:1): it engages the player Thane Ulchor is engaged with at once, and stays engaged when he leaves.
  "engagesWithUlchor",
  // On an enemy (21066:A:3): only the player it is engaged with can declare defenders against it; the flag `attackOnlyByEngaged` bars the other attackers.
  "defendOnlyByEngaged",
  // On a quest stage (21085:B:2): no more than this much progress can be placed on this stage this round, whoever places it; 0 holds it shut. `stageProgressPlaced` is the count of the round (engine use, src/rules/families/mordor/stage-cap.ts).
  "stageProgressCap",
  "stageProgressPlaced",
  // On an enemy, granted by the constant record of the attachment on it (22019:A:2): when it would be destroyed it heals all its damage and the attachment is discarded instead (src/rules/families/mordor/fury.ts, called from core/destroy.ts).
  "healsInsteadOfDestroyed",
  // On the table until the end of the phase, set by a Forced effect at the end of the round (22025:B:3): the stage that restricts its advance to the end of the round lets go while it holds.
  "roundEnding",
  // On an enemy in the staging area (22037:A:3): it is considered engaged with each player whose threat is equal to or higher than its engagement cost, read live; its amount is the printed engagement cost, the engagement cost modifiers the card holds are added (src/rules/families/mordor/guard.ts, called from core/engaged.ts).
  "engagedByCost",
  // On the table (22042:A:1): a player engaged with an enemy that holds `engagedByCost` cannot reduce his threat by any effect (guard.ts, called from families/quest/threat.ts).
  "engagedThreatLock",
  // Challenge of the Wainriders (vom.the-circuit, families/mordor/circuit.ts). On the table: the circuit is built (BuildCircuit).
  "circuit",
  // On a quest stage: its place in the circuit, 1 to 6 (engine use).
  "circuitStage",
  // On The Challengers and The Wainriders: the quest stages each has gone through, 0 to 12 (engine use); a lap is 6.
  "circuitSteps",
  // On the table until the end of the round: the stages the players completed this round, for "each stage you have completed this round" (engine use).
  "circuitDoneRound",
  // On a race stage (engine use): its racing test is waiting (`raceDefeating`); it was defeated this round and loses its progress once the quest phase ends (`raceDefeated`).
  "raceDefeating",
  "raceDefeated",
  // On the table until the next racing test (engine use): the last test was passed or failed (condition `circuit`).
  "racePassed",
  "raceFailed",
  // On a staged card (22072:A:1): each racing test requires 1 more matching result while it is in the staging area.
  "racingExtraResult",
  // On a quest stage with Race (22075:B:1): the Race keyword's bar on player card effects that place progress on it (src/rules/families/mordor/circuit.ts).
  "race",
  // On The Wainriders and The Challengers: the lines the engine runs (22064:A:1, 22065:A:2); the record holds the flag so the line has an owner.
  "wainridersAdvance",
  "circuitEnds",
  // On the table (22106:B:1, 22107:B:1): no event card's effect shuffles cards from a player's discard pile into a deck (families/mordor/deck.ts, called from families/deck/moves.ts shuffleDiscardIn).
  "noEventShuffle",
  // On the table, held with `questProgressCap` (22099:A:2): the cap bounds the progress on the main quest card only; a current side quest takes its progress with no cap and none of it is counted (families/caves/progress.ts, wilderland/night-quest.ts).
  "questProgressCapMain",
  // On Wainrider Champion while The Challengers stand at The Wainriders' stage (22066:A:3): beside `engagedWithAll`, it says the enemy is considered engaged because of the race, which the table reads for the chip (src/play/readouts/haradrim/serpent.ts consideredSeats).
  "engagedWhileRacing",
  // On a Captive objective-ally that a Camp guards, held from the Camp (AttachRandomCaptives, engine use): the Camp's Forced effect when it is explored frees the Captive that holds it from that Camp, though the Camp is in the victory display by then (src/rules/families/mordor/camps.ts).
  "campCaptive",
  // On the table (22159:B:2): the first player's choice of the current quest at the beginning of the quest phase leaves out the main quest (src/rules/families/wilderland/night.ts).
  "mainNotChoosable",
] as const;

export const manifest = { name: "mordor", verbs: VERBS, triggers: TRIGGERS, flags: FLAGS } as const satisfies CatalogFamily;
