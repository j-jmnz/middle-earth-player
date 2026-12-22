// The vocabulary of The Mirror of Galadriel (docs/scenarios/alep-standalone-scenarios/the-mirror-of-galadriel.md, The Mirror of Galadriel): the four module objectives chosen at Setup, the Wave and Villain decks and their reveal at the staging step. Rules: alep.the-mirror-of-galadriel-modular,
// alep.faq-the-mirror-of-galadriel-decks. The alep-standalone family spreads these lists into its own; src/rules/families/alep-standalone/mirror/ runs and reads them.
import { z } from "zod";

import { positiveAmountSchema } from "../../effect-schema-amount.ts";
import { when } from "../../effect-schema-conditions.ts";
import { verbFlags } from "../../verb-flags.ts";

const code = z.string().min(1);
const wave = z.enum(["wave1", "wave2", "villain"]);

export const MIRROR_VERBS = [
  // Before Player Setup (505005:A:1): the first player chooses the Scenario, the Villain, the Wave 1 and the Wave 2 objective among the objectives the box deals (a Wave objective whose cards the app holds), one question for each.
  // `RemoveUnchosenObjectives`: every other Scenario, Villain and Wave objective leaves the game. `ResolveChosenObjectives`: the Setup effects of the four chosen objectives resolve in that order.
  verbFlags(z.strictObject({ verb: z.literal("ChooseModuleObjectives"), ...when }), { setupRuns: "top" }),
  z.strictObject({ verb: z.literal("RemoveUnchosenObjectives"), ...when }),
  z.strictObject({ verb: z.literal("ResolveChosenObjectives"), ...when }),
  // "Search your collection for the 8 enemies in the Plundering Goblins encounter set. Shuffle them together to create the Wave 1 deck. Set this card aside, then flip it over" (505022:A:1): the app tracks no collection, so the record lists the cards (`codes`, a code once for each copy).
  // `aside` are set aside out of play (one copy each), `bottom` goes under the shuffled deck. The source objective is set aside, side B up. Every code named is loaded with the world (src/campaign/world.ts, collectionTaken).
  verbFlags(z.strictObject({ verb: z.literal("BuildWaveDeck"), wave: z.enum(["wave1", "wave2"]), codes: z.array(code).min(1), aside: z.array(code).optional(), bottom: z.array(code).optional(), ...when }), { collection: "card" }),
  // "Set aside Sauron from The Mirror of Galadriel - Sauron encounter set. Shuffle the remaining cards of that encounter set together to create the Villain deck" (505043:A:1): the set-aside cards of the set but `except` make the Villain deck, facedown and shuffled.
  z.strictObject({ verb: z.literal("BuildVillainDeck"), set: z.string().min(1), except: code, ...when }),
  // "Reveal the set-aside Wave 1 card" (505006:A:1): the first player reveals the chosen objective of the wave (or Villain), now showing its side B. `SetCurrentWave`: "make the Wave 1 deck the current wave deck".
  z.strictObject({ verb: z.literal("RevealWaveObjective"), wave, ...when }),
  z.strictObject({ verb: z.literal("SetCurrentWave"), wave, ...when }),
  // "Shuffle the Wave 1 deck and the encounter discard pile into the encounter deck" (505007:A:1): the deck is emptied into the encounter deck with the discard pile, and the encounter deck is shuffled.
  z.strictObject({ verb: z.literal("ShuffleWaveIntoEncounter"), wave, ...when }),
  // "Flip this card over and add it to the staging area" (505020:A:1, 505043:A:1): the source Scenario or Villain objective shows side B and lies in the staging area.
  z.strictObject({ verb: z.literal("FlipIntoStaging"), ...when }),
  // "Attach it to ..." of a Title or a Wave 2 objective that prints its text on side B (505021:B:1, 506071:B:1): an attachment lies faceup, which shows side A, so the attached source shows its side B again and its text works. Nothing while the source is not attached.
  z.strictObject({ verb: z.literal("ShowSideB"), ...when }),
  // Retreat X (alep.the-mirror-of-galadriel-retreat): the acting player places X progress on their active location, and what it cannot take on the main quest. X is the final value (0 does nothing). 
  verbFlags(z.strictObject({ verb: z.literal("Retreat"), amount: positiveAmountSchema, offered: z.literal(true).optional(), ...when }), { runsInFrame: true }),
  // Engine use on `Retreat`: the Response to the retreat (`retreatTriggered`, Ring-bound Soldiers 505009:A:2) has been offered, so the retreat places X less the cut it left. `CutRetreat`: the Response's cost of the retreat X that waits (505009:A:2), taken off before the progress is placed.
  z.strictObject({ verb: z.literal("CutRetreat"), amount: z.number().int().positive(), ...when }),
  // Siege of Middle-earth (505019:A:2): the acting player reveals the top card of the current wave deck as if from the encounter deck, and may then engage it if it is an enemy. A card of the deck that is not an enemy stays where it was revealed.
  // `OfferWaveEngage` and `EngageWaveCard` are engine use (`id` the revealed card): the question and its answer.
  z.strictObject({ verb: z.literal("RevealFromWaveDeck"), ...when }),
  z.strictObject({ verb: z.literal("OfferWaveEngage"), id: z.string().min(1), ...when }),
  z.strictObject({ verb: z.literal("EngageWaveCard"), id: z.string().min(1), ...when }),
  // "The Ring-lord gains turncoat until the end of the game" (505043:B:2) and "That character gains turncoat until the end of the game" (505058:A:2): the printed character (the Ring-lord hero, or the last picked character) turns into an enemy with Threat equal to its printed Willpower
  // and engages its former controller (alep.the-mirror-of-galadriel-turncoat, alep.turncoat-characters); its tokens go and its attachments pass to the encounter deck. It stays an enemy until it leaves play, then it is its owner's card in the owner's discard pile (alep.faq-505018). A card has one instance of turncoat only.
  z.strictObject({ verb: z.literal("TurnCharacter"), target: z.enum(["picked", "ringLord"]), ...when }),
  // "Attach The One Ring to Sauron, Claimed side faceup" (505043:B:2): The One Ring, wherever it is attached, goes onto Sauron and shows its Corrupted side (B).
  z.strictObject({ verb: z.literal("AttachRingToSauron"), ...when }),
  // "Trigger Give Me the Ring on The Dark Lord Beckons" (505057:A:2): the effect of the Villain objective that answers the trigger `giveMeTheRing`, which nothing else fires, runs in a frame of its own.
  z.strictObject({ verb: z.literal("TriggerGiveMeTheRing"), ...when }),
  // "Place 1 progress on each location in play. If at least one player does not have an active location, place 1 additional progress on each location in the staging area" (505055:A:2): `amount` on every player's active location and every staged location, `stagingExtra` more on the staged ones while a player has no active location.
  z.strictObject({ verb: z.literal("PlaceProgressOnLocations"), amount: positiveAmountSchema, stagingExtra: z.number().int().positive().optional(), ...when }),
  // "Attach an ally from your hand to Guard Tower. Attached ally is considered to be out of play" (505050:A:1): the last picked ally lies faceup under the source, out of play; the source gets quest points equal to the ally's Defense. `DiscardAllyUnder`: "discard the attached ally".
  z.strictObject({ verb: z.literal("AttachAllyUnder"), ...when }),
  z.strictObject({ verb: z.literal("DiscardAllyUnder"), ...when }),
  // "Ignore the Forced effect on The Ring Comes to Gondor for this location" (505045:A:1): the card with this code holds `amount` fewer Threat tokens (the Forced effect that placed them has resolved when the Response is offered).
  z.strictObject({ verb: z.literal("UndoThreatTokens"), code, amount: positiveAmountSchema, ...when }),
  // "Response: After The One Ring attaches to a hero, choose a numerical value in that hero's text box. It is considered to be double that value while The One Ring is attached" (505044:A:3). `TriggerRingAttached` (each Setup that attaches the Ring to a hero) runs the Ring's `ringAttached` effect,
  // which holds `DoubleHeroValue`. Without `value` the Ring-lord player is asked which number printed in the host hero's records to double (the literal `amount` numbers of the hero's own records, each number once); with `value` every such number of the host hero's records is read as twice itself while the Ring lies on it.
  z.strictObject({ verb: z.literal("TriggerRingAttached"), ...when }),
  z.strictObject({ verb: z.literal("DoubleHeroValue"), value: z.number().int().positive().optional(), ...when }),
  // "For each attachment they control, either discard it or retreat 1" (506082:A:1: the player who controls the most attachments, `of: mostAttachments`) and "For each attachment on the defending character, either discard it or retreat 2" (506082:A:2, `of: defender`, the defending player): the player chooses for each attachment, in turn.
  // `DiscardAttachment` (`id`) is engine use: the discard option of one of those choices.
  verbFlags(z.strictObject({ verb: z.literal("DiscardOrRetreat"), of: z.enum(["mostAttachments", "defender"]), amount: z.number().int().positive(), ...when }), { runsInFrame: true }),
  z.strictObject({ verb: z.literal("DiscardAttachment"), id: z.string().min(1), ...when }),
  // "That hero's owner may attach up to 2 attachments from their discard pile to it" (505018:A:2): the last picked hero is the host; its owner chooses up to `upTo` attachments of their discard pile that may go on it. `host` is engine use (the host once chosen).
  // "Deal 1 damage to each character you control, then retreat 1 for each deserter character damaged in this way" (505060:A:2): the acting player's characters each take `amount` damage; the retreat is for the deserters the damage reached.
  z.strictObject({ verb: z.literal("DamageDeserters"), amount: z.number().int().positive(), ...when }),
  z.strictObject({ verb: z.literal("AttachDiscarded"), upTo: z.number().int().positive(), host: z.string().min(1).optional(), ...when }),
  // "Until the end of the round, that enemy does not make engagement checks, but will attack you from the staging area during the combat phase as if it was engaged with you" (506073:A:1): the last picked enemy, now in the staging area, cannot be engaged and is considered engaged with the acting player until the end of the round.
  z.strictObject({ verb: z.literal("KeepEngagedWith"), ...when }),
  // Take It Gandalf! (506072:B:1) replaces the reveal of the set-aside Villain at stage 4A: `TriggerGandalfFlip` runs its `gandalfFlip` effect; `FlipGandalf` turns The One Ring to its Corrupted side (it stays on Gandalf), clears Gandalf's tokens, turns him to his Villain side and adds him to the staging area;
  // `TurnEveryFifth`: the acting player chooses 1 character for every 5 characters they control (rounded up), and each gains turncoat.
  z.strictObject({ verb: z.literal("TriggerGandalfFlip"), ...when }),
  z.strictObject({ verb: z.literal("FlipGandalf"), ...when }),
  z.strictObject({ verb: z.literal("TurnEveryFifth"), ...when }),
  // "Chooses the most common printed Trait among characters they control. That player discards half (rounded up) of the characters they control with the chosen printed Trait. Deserter characters must be discarded first" (505061:A:2).
  // Without `trait` the verb finds the most common printed Trait (the player chooses among tied ones); with it, the player discards half of the characters with that printed Trait, deserters first, one chosen at a time.
  z.strictObject({ verb: z.literal("DiscardCommonTrait"), trait: z.string().min(1).optional(), ...when }),
  // "Only 1 copy of Fall Back! can trigger per explored location" (505054:A:2): the card the event is about (the explored location, out of play by now) is marked until the end of the phase; the condition `mirror` `subjectMarked` reads the mark.
  z.strictObject({ verb: z.literal("MarkSubject"), ...when }),
  // "Search your deck or collection for an ally named Farmer Maggot or a Creature ally with a printed cost of 2 or less and put it into play under your control" (506078:A:1), and "your deck, collection, or unearned The Mirror of Galadriel boons for a unique Hobbit ally" (506080:A:1):
  // the acting player chooses an ally of the deck, of the collection (every deck-legal ally of the card table, the app tracks none) or of the unearned boons (the set-aside copies the player's Mirror log does not hold; the boon is not earned) that fits one of `matches`
  // (a title, or a Trait and a most printed cost, and `unique`), and puts it into play. The deck is shuffled once it was searched.
  verbFlags(
    z.strictObject({
      verb: z.literal("SearchForAlly"),
      matches: z.array(z.strictObject({ name: z.string().min(1).optional(), trait: z.string().min(1).optional(), maxCost: z.number().int().min(0).optional(), unique: z.literal(true).optional() })).min(1),
      deck: z.literal(true).optional(),
      collection: z.literal(true).optional(),
      boons: z.literal(true).optional(),
      ...when,
    }),
    { collection: "ally" },
  ),
  // "Set aside, out of play, each Tier 1 and Tier 2 boon" (505005:B:1): every copy of every boon of the box and of Set 2 lies set aside, facedown (mirror/earn.ts).
  z.strictObject({ verb: z.literal("SetAsideBoons"), ...when }),
  // "Each player may earn 1 random Tier 1 boon" (505006:B:2) and "may choose and earn 1 Tier 1 or Tier 2 boon" (505007:B:3): the acting player takes one set-aside boon of the `tiers` (`random`, or one they choose), records it in their Mirror log and puts it into play.
  // `PutBoonIntoPlay` (`id`) is engine use: the boon enters play, asking its host when it has several.
  z.strictObject({ verb: z.literal("EarnMirrorBoon"), tiers: z.array(z.enum(["Tier 1", "Tier 2"])).min(1), random: z.literal(true).optional(), ...when }),
  z.strictObject({ verb: z.literal("PutBoonIntoPlay"), id: z.string().min(1), ...when }),
  // "Each player may put any number of boons from their Mirror log into play" (505005:B:1): the acting player is asked for a boon of their log, again after each, until they answer none.
  z.strictObject({ verb: z.literal("PutLogBoonsIntoPlay"), ...when }),
  // "Each player plays with the top card of their deck faceup ... Allies played this way gain turncoat" (506087:B:2): `DeckTopsPlay` is the constant of the line (the rule is the settle sweep of mirror/deck-top.ts, it does nothing when run).
  // `PlayDeckTop` (`id`) is engine use: the sweep's frame plays the top card once its cost is spent.
  z.strictObject({ verb: z.literal("DeckTopsPlay"), ...when }),
  z.strictObject({ verb: z.literal("PlayDeckTop"), id: z.string().min(1), ...when }),
] as const;

// `ringAttached`: the Response of The One Ring (505044:A:3), run by TriggerRingAttached.
// `giveMeTheRing`: the line "Give Me the Ring (trigger only when instructed)" of The Dark Lord Beckons (505043:B:2); the verb TriggerGiveMeTheRing runs it.
// `resourcesPlacedOnEnemy` (seat: the engaged player, amount: the resources) and `archeryAssigned` (seat and amount of the damage that player assigned to their characters) are announced by the engine while `state.mirror` is set (mirror/events.ts), and so is `threatRaisedByEffect` (a card effect raised the seat's threat: not the refresh phase or a failed quest).
export const MIRROR_TRIGGERS = ["giveMeTheRing", "ringAttached", "gandalfFlip", "resourcesPlacedOnEnemy", "archeryAssigned", "retreatTriggered", "threatRaisedByEffect", "progressPlacedOnMain"] as const;

// Flags the records hold. `staysInStaging`: the revealed treachery lies in the staging area after its When Revealed effect (505054:A:2, 505055:A:2). `shadowCap3`: the enemy is dealt no shadow card while it holds 3 (505024:B:1).
// `retreatForOrcTime` and `retreatForHaradProgress`: held by Zaca and The Southron Champion, in play or in the victory display: an Orc card's removal of a time counter, or a Harad enemy's removal of progress from the main quest, is a Retreat instead (505025:B:2, 505027:B:1). `mustEngageWave`: the active location of the player makes them engage the enemy Siege reveals, if able (505045:A:1).
// `mustEngageWave`, on an active location: its player engages the enemy Siege of Middle-earth makes them reveal, if able (505045:A:1).
// `treacheryNote`, on a treachery for the rest of the phase: the effect met its own condition while it resolved (506085:A:1 a player raised their threat by 3 or more, 506086:A:1 a resource was moved), so "if none did" gains surge.
// `engagedWithSeat`, on a staging enemy: it is considered engaged with the player of that seat (the amount is the seat number plus 1), so it attacks them from the staging area in the combat phase (506073:A:1; core/engaged.ts).
// `easyMode`, on the table: the Easy Mode objective is attached to Siege of Middle-earth (506068:A:2).
// `needsActiveToEngage`: a player with no active location cannot optionally engage the enemy (505042:B:1).
export const MIRROR_FLAGS = ["staysInStaging", "shadowCap3", "retreatForOrcTime", "retreatForHaradProgress", "mustEngageWave", "fellBackUsed", "easyMode", "treacheryNote", "engagedWithSeat", "grantedUnique", "needsActiveToEngage"] as const;
