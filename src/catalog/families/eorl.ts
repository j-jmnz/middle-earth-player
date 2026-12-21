// The vocabulary A Long-extended Party's Children of Eorl adds to effect records (docs/scenarios/oaths-of-the-rohirrim.md, Vocabulary): the keywords Looter X and Vast, which the engine resolves from the printed keyword
// (src/rules/families/eorl), the three verbs those keywords run, and the loot piles the scenario Ambush at Erelas reads (alep.loot-piles). Rules: alep.looter-x, alep.loot-piles, alep.vast.
import { z } from "zod";

import type { CatalogFamily } from "../family-manifest.ts";
import { positiveAmountSchema, cardRefSchema } from "../effect-schema-amount.ts";
import { when } from "../effect-schema-conditions.ts";
import { pickSchema } from "../effect-schema-pick.ts";
import { verbFlags } from "../verb-flags.ts";

// The cards a steed move names (alep.steeds): Wild Steeds and Captured Steeds are the two objectives of the scenario.
const steedRef = z.enum(["self", "picked", "subject", "attacker", "activeLocation", "wild", "captured"]);

const VERBS = [
  // Looter X (alep.looter-x): "After you engage an enemy with the looter keyword, place a random card from your hand and the top X cards of your deck into that enemy's loot pile." The frame's source is the enemy, its actor the player it engaged.
  z.strictObject({ verb: z.literal("ResolveLooter") }),
  // Vast Travel (alep.vast): "Each player must either exhaust a Mount attachment or a hero they control." The player picks one ready card of the two kinds; the first Travel cost of a vast location runs it for each player.
  z.strictObject({ verb: z.literal("ExhaustMountOrHero") }),
  // Vast Response (alep.vast): `amount` progress goes on a vast location in play the first player chooses (the only one without a choice), one for each Mount attachment the players control.
  z.strictObject({ verb: z.literal("PlaceVastProgress"), amount: z.number().int().positive() }),
  // Adds cards to the loot pile of the card `to` names (the source by default; alep.loot-piles). `deckTop`: the top `amount` cards (1 by default) of the actor's deck, fewer from a short deck; in a Shadow line the actor is the defending player. `subject`: the card the event is
  // about, an ally in play (it leaves play first, its attachments discarded) or in its owner's discard pile. `picked`: the last picked card, in play or in a hand, discard pile or loot pile. A card put there is faceup, in no one's control, and keeps its owner (the seat it came from).
  z.strictObject({ verb: z.literal("AddToLootPile"), from: z.enum(["deckTop", "subject", "picked"]), to: cardRefSchema.optional(), amount: positiveAmountSchema.optional(), ...when }),
  // Moves loot pile cards to their owners (alep.loot-piles; the owner is the seat the card came from, whoever the holder engaged): `hand` or `discard`. `which: picked` is the last picked pile card, `pile` every card in the pile of the card `of` names (the source by default).
  z.strictObject({ verb: z.literal("MoveLoot"), to: z.enum(["hand", "discard"]), which: z.enum(["picked", "pile"]), of: cardRefSchema.optional(), ...when }),
  // The owner of the last picked pile card chooses: discard it, or play it for no cost (300087:B:2). The card goes to its owner's discard pile first, so a card that cannot be played stays discarded; a card played has its printed text again.
  z.strictObject({ verb: z.literal("PlayFromLoot"), ...when }),
  // 300028:A:1: each character, any player's, with more than 1 remaining hit point takes `amount` damage; each character not damaged this way is exhausted (the set is fixed before any damage).
  z.strictObject({ verb: z.literal("DamageOrExhaustEach"), amount: z.number().int().positive(), ...when }),
  // 300087:B:1: the enemy the answered event is about, in the staging area, makes engagement checks at once: each player from the first, whose threat reaches its engagement cost engages it (the check of an ambush enemy, dwd.ambush).
  z.strictObject({ verb: z.literal("CheckSubjectEngagement"), ...when }),
  // The beacon of The Battle for the Beacon (docs/scenarios/oaths-of-the-rohirrim/the-battle-for-the-beacon.md, Beacon). "Deal X damage to Erelas Beacon" (300059:A:1, 300061:A:1 and the cards that print it): damage on the objective Erelas Beacon in play as an encounter card's effect places it; with it out of play nothing happens. It has no printed hit points, so it is never destroyed: its Responses hear `damaged`, and a constant LoseGame reads its damage.
  z.strictObject({ verb: z.literal("DamageBeacon"), amount: positiveAmountSchema, ...when }),
  // The double-sided side quest 300070 in play (nothing happens with it out of play). `placeProgress`: "Place progress on Defend the Beacon (bypassing the active location) until it has X progress on it" (300089:A:1): `amount` progress goes on it as one placement, up to what its
  // `progressCeiling` leaves. `flip`: "Remove all progress from Defend the Beacon and flip it over" (300090:A:1): it shows its other side where it lies, with no progress left, and the flip is announced as FlipCard's is.
  z.strictObject({ verb: z.literal("BeaconQuest"), action: z.enum(["placeProgress", "flip"]), amount: positiveAmountSchema.optional(), ...when }),
  // "Choose a random player. Wild Ravager engages that player" (300034:A:1): the source enemy engages a living seat the game's seed chooses, with no engagement check; one engaged with another player moves to that player.
  z.strictObject({ verb: z.literal("EngageRandomPlayer"), ...when }),
  // "The next enemy engaged this round cannot take damage until the end of the round and returns to the staging area after it attacks this round" (300037:A:2): the table keeps a mark (`nextEngagedMarked`) until the end of the round; the next engagement, by any means, spends it and gives that enemy `cannotTakeDamage` and `returnsAfterAttack`.
  z.strictObject({ verb: z.literal("MarkNextEngaged"), ...when }),
  // "Discard 1 random card from your hand. Then, discard each other copy of that card that is in your hand or under your control" (300033:A:1): after DiscardRandomFromHand with `remember`, every other card with the title of the discarded card in the actor's hand or in play under their control is discarded.
  z.strictObject({ verb: z.literal("DiscardHeldCopies"), ...when }),
  // "The topmost enemy in the encounter discard pile engages you and makes an immediate attack" (301034:A:1): the enemy lying highest in the encounter discard pile engages the actor and attacks at once; none: nothing. `defender: highestWillpower`: the defending player must declare a ready character with the highest Willpower, if able. With an attack in progress (a Shadow effect) it
  // engages at once and attacks when that attack has ended. `enemy` is the engine's own: the enemy that attacks then (eorl/discard-attack.ts).
  z.strictObject({ verb: z.literal("EngageDiscardedAndAttack"), defender: z.literal("highestWillpower").optional(), enemy: z.string().min(1).optional(), noAttack: z.literal(true).optional(), ...when }),
  // "Search your collection for a Creature ally and add it to your hand. For the first round, reduce its cost by 2" (301002:A:1): the actor chooses an ally of the collection (every deck-legal ally with this Trait the game knows; the app tracks no collection)
  // of which they do not already hold the deck limit in their deck, hand, discard pile and play area, and it is added to their hand. With `reduceCost` that card, and no other, costs that much less (not below 0) until the end of the round.
  verbFlags(z.strictObject({ verb: z.literal("TakeAllyFromCollection"), trait: z.string().min(1), reduceCost: z.number().int().positive().optional(), picked: z.literal(true).optional(), ...when }), { collection: "ally" }),
  // "The next card you play this phase gains Secrecy 1" (301004:A:2): the next card the actor plays costs `amount` less, as Secrecy does (only while the actor's threat is 20 or less), until the end of the phase; the card spends it as it is played.
  z.strictObject({ verb: z.literal("GrantNextSecrecy"), amount: z.number().int().positive(), until: z.literal("endOfRound").optional(), ...when }),
  // "Travel to another location, resolving its Travel effect" while 1 location is active (301002:A:2): the location the effect picked travels as a second active location. Its Travel cost and Travel effect resolve first, in the frame a Travel intent makes,
  // and the location then becomes active beside the one already there. Nothing happens with 2 locations active, or when the players cannot travel to the location.
  z.strictObject({ verb: z.literal("TravelAsSecond"), ...when }),
  // The steeds of Fire on the Eastemnet (docs/scenarios/oaths-of-the-rohirrim/fire-on-the-eastemnet.md, Steeds; alep.steeds): "move a steed from A to B". `from` and `to` name a card (the source, the last picked card, the event's subject, the attacking enemy, the active location, Wild Steeds or
  // Captured Steeds); `bank` as `from` takes the steeds from the supply (Setup), `eachEnemy` as `to` gives one steed to each enemy in play, staged or engaged, oldest first, while `from` holds any. `amount` is 1 by default, `all` moves every steed `from` holds. As many as `from` holds move, none is no
  // failure and the rest of the effect resolves. `entering`: the move is the steed an enemy takes as it enters play (302052:A:1); the enemy is noted (`steedTaken`) so an enemy that only engages later takes none (eorl/steeds-verbs.ts).
  z.strictObject({ verb: z.literal("MoveSteeds"), from: steedRef.or(z.literal("bank")), to: steedRef.or(z.literal("eachEnemy")), amount: positiveAmountSchema.optional(), all: z.literal(true).optional(), entering: z.literal(true).optional(), ...when }),
  // "Captures its steeds" (alep.capturing-steeds): the enemy moves all its steeds to Captured Steeds, then one steed moves from Wild Steeds to it (none when Wild Steeds holds none). `of` is the enemy (the source by default); `each` every enemy in play, or every enemy in the staging area, the oldest first (a record
  // lets the first player order them when Wild Steeds holds fewer steeds than they are).
  z.strictObject({ verb: z.literal("CaptureSteeds"), of: z.enum(["self", "picked", "subject", "attacker"]).optional(), each: z.enum(["enemyInPlay", "enemyInStaging"]).optional(), ...when }),
  // "Until the end of the phase, that ally does not require a resource match" (302045:A:2, Fire on the Eastemnet): the card picked last, in a hand, needs no resource match when its controller plays it until the end of the phase `until` (eorl/fote.ts). The card still costs its cost, paid by any hero.
  z.strictObject({ verb: z.literal("GrantNoResourceMatch"), until: z.enum(["endOfPhase", "endOfRound"]), ...when }),
  // "Give it the Forest trait until the end of the round" (302043:A:3): the card picked last has the Trait `trait` as a lasting effect of the card, until `until` (the `traitGained` modifier, as GainChosenTrait writes it; eorl/fote.ts).
  z.strictObject({ verb: z.literal("GrantTraitUntil"), trait: z.string().min(1), until: z.enum(["endOfPhase", "endOfRound"]), ...when }),
  // "Shuffle the top card of the encounter discard pile into the top 5 cards of the encounter deck" (302051:A:3): the card and the top `top` cards of the encounter deck are shuffled together and put back on top, in the seed's order (eorl/fote.ts); nothing with an empty discard pile.
  z.strictObject({ verb: z.literal("ShuffleDiscardIntoTop"), top: z.number().int().positive(), ...when }),
  // The Frostbite keyword of The Gap of Rohan (docs/scenarios/oaths-of-the-rohirrim/the-gap-of-rohan.md, Frostbite; alep.frostbite): the actor exhausts `amount` ready characters they control, chosen one at a time (all of them when they have no more); nothing with none ready. The stages read `{ frostbite: true }`, the value printed on the main quest (eorl/gap/frostbite.ts).
  z.strictObject({ verb: z.literal("ExhaustCharacters"), amount: positiveAmountSchema, ...when }),
  // "Add 1 time counter to Gálmód" (303098:A:1) and the Setup's 7 (303097:A:1): `amount` time counters (the card's printed Time X when it is left out) go on the card in play with the code `code`, an objective that is added, never revealed, so the keyword put none on it (eorl/gap/time-gal.ts).
  verbFlags(z.strictObject({ verb: z.literal("AddTimeCounters"), code: z.string().min(1), amount: z.number().int().positive().optional(), ...when }), { setupRuns: "top" }),
  // "The first player searches the encounter deck, encounter discard pile, and victory display for a copy of Unnatural Cold and attaches it to the main quest" (303099:A:1): the first copy of the title found, in that order, is attached to the main quest faceup, not revealed; none found: nothing (eorl/gap/attach-found.ts).
  z.strictObject({ verb: z.literal("AttachFoundToQuest"), title: z.string().min(1), ...when }),
  // Engine use, in the frame the replacement of Snowbank pushes (eorl/gap/snowbank.ts): the actor chooses the copy of Snowbank in the staging area that takes `amount` progress; `damage`: the progress is the damage the Escort would take (303085:A:2).
  z.strictObject({ verb: z.literal("PlaceSnowbankProgress"), amount: z.number().int().positive(), damage: z.literal(true).optional() }),
  // The player cards of The Gap of Rohan (docs/brief.md, The Gap of Rohan player card readings; eorl/bree/). "Draw a card. If that card is an Item attachment, ..." (303072:A:2): the actor draws 1 card and it is the card picked last, so a `when` that matches `picked` reads it; nothing is picked with an empty deck.
  z.strictObject({ verb: z.literal("DrawAndPick"), ...when }),
  // "Reduce the cost of the first Item attachment you play on another Bree or Hobbit character each round by 1" (303072:A:1), a constant: `pick` the card played, `host` the character it goes on, any but the source itself; the first such play of the round only (eorl/bree/discount.ts).
  z.strictObject({ verb: z.literal("ReduceFirstOnOtherHost"), pick: pickSchema, host: pickSchema, amount: z.number().int().positive(), ...when }),
  // "If this attack deals no damage, return Bree-land Protector to its owner's hand after the attack" (303080:A:2): run in the Response, it waits on the attack in progress and names the source as `of`; run after the attack with `of`, it returns that card to its owner's hand when the attack's combat damage was 0 (eorl/bree/verbs.ts). `of` is the engine's.
  z.strictObject({ verb: z.literal("ReturnIfNoDamage"), of: z.string().min(1).optional(), ...when }),
  // The card the running effect answers as the other card (the hero an attack damaged, in an AfterAttack effect) is the card picked last ("the controller of that hero may spend 1 resource from its pool", 303081:A:1; eorl/bree/verbs.ts).
  z.strictObject({ verb: z.literal("PickOther"), ...when }),
  // The Setup of The Glittering Caves (docs/scenarios/oaths-of-the-rohirrim/the-glittering-caves.md, The Caves Map; alep.caves-map-setup): the 12 caves are shuffled and dealt in a grid of 4 by 3, the players swap two adjacent caves or pass in turn from the first player
  // (up to 6 swaps), every cave must be reachable from the top-left one (else every threat +1 and a new deal), then the tokens are placed (eorl/caves/setup.ts). Then the Clue deck (alep.clues): the tokens, the removed card, the attached clues and the damage tokens (eorl/caves/clue-setup.ts).
  verbFlags(z.strictObject({ verb: z.literal("SetUpCavesMap") }), { setupRuns: "top" }),
  verbFlags(z.strictObject({ verb: z.literal("SetUpClues") }), { setupRuns: "top" }),
  // "Move to a connected cave" and the other moves of a player's token (alep.caves-movement; eorl/caves/move.ts): the actor chooses the destination among the caves connected to their cave (`connected`), next to it (`adjacent`) or up to 2 grid steps away (`within2`).
  // "Search this cave" (alep.search-this-cave; eorl/caves/search.ts): the clue attached to the cave the record is on (the actor's cave when it is on another card) is revealed as an encounter card; its reveal frame then puts a damage token on the cave the clue names and announces `caveSearched`, before any Surge.
  z.strictObject({ verb: z.literal("SearchThisCave"), ...when }),
  // "Attach Helm's Horn facedown as a clue to the remaining undamaged cave" (304143:A:1): the set-aside card with the code `code` goes under the one undamaged cave.
  z.strictObject({ verb: z.literal("AttachHornToUndamaged"), code: z.string().min(1), ...when }),
  // The cost of a cave's or a stage's Travel Action (304142:B:2, 304137, 304134, 304138): the actor's cave loses `amount` progress; the record's condition `progressHere` says it holds that many.
  z.strictObject({ verb: z.literal("RemoveProgressFromCave"), amount: z.number().int().positive(), ...when }),
  // Engine use, in the frame the redirect of the stage pushes (eorl/caves/progress.ts): the actor splits `amount` progress among the caves one point at a time; `any`: every cave may take it, else the caves with a player's token.
  z.strictObject({ verb: z.literal("DistributeCaveProgress"), amount: z.number().int().positive(), any: z.literal(true).optional() }),
  // Helm Hammerhand's token (alep.caves-movement; eorl/caves/helm.ts): `nearest` one step toward the nearest player, if able (the first player picks among equal steps), `undamagedCave` directly to the one undamaged cave, `nextPlayer` directly to the cave of the next player after a player at his cave.
  z.strictObject({ verb: z.literal("MoveHelm"), to: z.enum(["nearest", "undamagedCave", "nextPlayer"]), ...when }),
  // The card with this code in the staging area shows its other side, side A to side B and back (304111:A:2: Helm Hammerhand, Stalking to Summoned).
  z.strictObject({ verb: z.literal("FlipHelm"), code: z.string().min(1), ...when }),
  // The discards and choices of the caves' lines (docs/scenarios/oaths-of-the-rohirrim/the-glittering-caves.md, The twelve caves; eorl/caves/costs.ts, choices.ts). `DiscardCostly` the actor discards the ally or attachment they control with the highest printed cost (`highest`) or one costing 2 or more (`twoOrMore`);
  // `RemoveEventsFromGame` every event of their hand and discard pile; `DiscardCharactersUntil` characters until `max` or fewer are left; `DiscardAttachmentsUntil` attachments until no character has more than `max`; `DiscardOneAttachmentEach` one attachment from each character with one (`done`: the engine's own list of the characters served).
  z.strictObject({ verb: z.literal("DiscardCostly"), which: z.enum(["highest", "twoOrMore"]), ...when }),
  z.strictObject({ verb: z.literal("RemoveEventsFromGame"), ...when }),
  z.strictObject({ verb: z.literal("DiscardCharactersUntil"), max: z.number().int().positive(), ...when }),
  z.strictObject({ verb: z.literal("DiscardAttachmentsUntil"), max: z.number().int().positive(), ...when }),
  z.strictObject({ verb: z.literal("DiscardOneAttachmentEach"), done: z.array(z.string()).optional(), ...when }),
  // Locked Door (304137:A:2): the actor names a card type then a sphere (`type`, `sphere`: the engine's own, the names asked so far), then 1 card is discarded at random from their hand; when it has both, the cave is searched.
  z.strictObject({ verb: z.literal("NameAndDiscardMatch"), type: z.string().optional(), sphere: z.string().optional(), ...when }),
  // Secret Passage (304138:A:1): the actor chooses a treachery in the encounter discard pile and reveals it. Fork (304130:A:1): cards go from the top of the encounter deck to the discard pile until an enemy is discarded, and that enemy engages the actor.
  z.strictObject({ verb: z.literal("RevealChosenTreachery"), ...when }),
  z.strictObject({ verb: z.literal("DiscardUntilEngage"), ...when }),
  // Wonders of Aglarond (304115:A:1): the first player places `amount` progress on a cave with no player token. Radiant Caverns (304121:A:2): the source is dealt facedown to the card with the code `code`, Helm Hammerhand, as a shadow card.
  z.strictObject({ verb: z.literal("PlaceProgressOnCave"), amount: z.number().int().positive(), ...when }),
  z.strictObject({ verb: z.literal("DealToHelm"), code: z.string().min(1), ...when }),
  // Echoes in the Deep (304127:A:1): the card with the code `code`, Helm Hammerhand, makes an immediate attack against the player at his cave with the highest threat. Twisting Paths (304129:A:2): the first player attaches the source to a cave; `SwapCaves` swaps the cave it is attached to with an adjacent cave.
  z.strictObject({ verb: z.literal("HelmAttacks"), code: z.string().min(1), surgeIfNone: z.literal(true).optional(), ...when }),
  z.strictObject({ verb: z.literal("AttachToCave"), ...when }),
  z.strictObject({ verb: z.literal("SwapCaves"), ...when }),
  z.strictObject({ verb: z.literal("MovePlayerToken"), to: z.enum(["connected", "adjacent", "within2"]), ...when }),
  // The player cards of The Glittering Caves (docs/brief.md, The Glittering Caves player card readings; eorl/havens/). `CannotEnterPlay`, a marker of a constant on the card itself (Wandering Spirit, 304107:A:1): the card is not played and no effect puts it into play (rr.cannot).
  // `LimitHandPlays`, a constant of a card in play (Legacy of Gondolin, 304110:A:2): its controller cannot play cards of these types from the hand while the hand holds more than `max` cards, the card being played counted (a card put into play is not played, rr.play-and-put-into-play).
  // `ShiftInDiscard`, the source card (Wandering Spirit) moves in its owner's discard pile by `steps` cards, up (toward the top, the card put there last) when positive and down when negative; a move past either end is not made (304107:A:2).
  z.strictObject({ verb: z.literal("CannotEnterPlay"), ...when }),
  z.strictObject({ verb: z.literal("LimitHandPlays"), cardTypes: z.array(z.enum(["ally", "attachment", "event"])).min(1), max: z.number().int().min(0), ...when }),
  z.strictObject({ verb: z.literal("ShiftInDiscard"), steps: z.number().int().refine((steps) => steps !== 0), ...when }),
  // The player cards of Mustering of the Rohirrim (docs/brief.md, Mustering of the Rohirrim player card readings; eorl/muster/). `PrintedSphere`, a marker of a constant on a double-sided hero (Osbera, 305145:A:1 and B:1): while the record holds, the card's printed
  // resource icon is this one, so the side it shows decides what it pays for and which sphere filters it fits (alep.faq-305145). `FlipWhenUnengaged`, a marker of a constant (305145:B:1): the settle sweep flips the source card when the player who controls it has no enemy engaged with them.
  // `TakeAttachmentFromCollection` (305154:A:2): "search your collection for an attachment. If no copy of that attachment was in your deck during setup, add it to your hand": the actor chooses an attachment of the collection (every deck-legal attachment the game knows; the app tracks no collection);
  // it is added to their hand only when the title was in their own deck or opening hand at setup (the table keeps them, `setupDecks`), and nothing else happens to a title that was.
  z.strictObject({ verb: z.literal("PrintedSphere"), sphere: z.enum(["leadership", "tactics", "spirit", "lore"]), ...when }),
  z.strictObject({ verb: z.literal("FlipWhenUnengaged"), ...when }),
  verbFlags(z.strictObject({ verb: z.literal("TakeAttachmentFromCollection"), ...when }), { collection: "attachment" }),
  // The player cards of Blood in the Isen (docs/brief.md, Blood in the Isen player card readings; eorl/chieftain/). `TurnShadowFaceup`: a shadow card of the enemy `target` names is turned faceup, the first one that is facedown (`firstFacedown`) or the one dealt last (`last`); it keeps its place
  // and resolves when the enemy attacks (rr.shadow-effects), nothing with none to turn (306182:A:2).
  // `AttachFromCollection`, a Setup of a hero (Aragorn, 306183:A:2): the actor searches the collection for an attachment with the Trait `trait` and the printed cost `cost` that the source hero may take, and attaches it to the source. The app tracks no collection (docs/brief.md), so it is every deck-legal attachment of the card table
  // that is not in play if it is unique (ALeP FAQ 3.332); one that fits is taken without asking, and the record asks first whether to search at all (rr.search). With `name` ("a copy of Blue Staff", 308001:A:1), only the card with that title; `trait` and `cost` are optional filters.
  // `LeaveGuard`: the source attachment stops hanging on the encounter card that guards it, staying out of play with no `unguarded` event, so that an Action can discard the guard and put the card on a host it names (Elendilmir, 306187:A:4).
  z.strictObject({ verb: z.literal("TurnShadowFaceup"), target: cardRefSchema, which: z.enum(["firstFacedown", "last"]), ...when }),
  z.strictObject({ verb: z.literal("LeaveGuard"), ...when }),
  verbFlags(z.strictObject({ verb: z.literal("AttachFromCollection"), trait: z.string().min(1).optional(), cost: z.number().int().min(0).optional(), name: z.string().min(1).optional(), ...when }), { collection: "attachment" }),
  // Places `amount` resource tokens on the Fords objective (306193, either side), the one rule every placement passes (docs/scenarios/oaths-of-the-rohirrim/blood-in-the-isen.md, The Fords objective): while a card holds `placementTax` (Grimrede,
  // 306194:A:2) the first player decides for the group whether each player deals 1 damage to an undamaged character they control, and without that the number is 1 less; then the cap the table holds (`fordsCap`, Narrow Crossing's side A) cuts the tokens that arrive.
  // `taxed` is engine use: the tax was answered, so the placement goes on to the cap; `reduced` is engine use too: the group did not pay, so 1 token is left out.
  z.strictObject({ verb: z.literal("PlaceFordsTokens"), amount: positiveAmountSchema, taxed: z.literal(true).optional(), reduced: z.literal(true).optional(), ...when }),
  // Removes up to `amount` resource tokens from the Fords objective; while a card in play holds `removalToSelf` (Ealdwulf, 306192:A:3) and side B is up, each token moves to that card instead.
  z.strictObject({ verb: z.literal("RemoveFordsTokens"), amount: positiveAmountSchema, ...when }),
  // Turns the Fords objective over, keeping its tokens ("Flip Narrow Crossing over, keeping any resource tokens on it", 306209:A:1).
  z.strictObject({ verb: z.literal("FlipFords"), ...when }),
  // The actor must choose `count` different kinds of thing they control, among those they can discard (a resource, an ally, a character attachment, an enemy attachment, a location attachment, a player side quest in the staging area, a random card from the hand), and discards one of each (306203:A:1).
  z.strictObject({ verb: z.literal("DiscardKinds"), count: z.number().int().positive(), kinds: z.array(z.string()).optional(), ...when }),
  // The actor may discard characters they control, one at a time, until they stop (306204:A:1).
  z.strictObject({ verb: z.literal("DiscardAnyCharacters"), ...when }),
  // The actor deals `amount` damage to each card that matches the pick, then raises their threat by 1 for each of them with the trait that took the damage (a card destroyed by it counts; one whose damage was prevented does not) (306205:A:1).
  z.strictObject({ verb: z.literal("DamageEachRaiseByTrait"), pick: pickSchema, amount: z.number().int().positive(), trait: z.string().min(1), ...when }),
  // Mustering of the Rohirrim (docs/scenarios/oaths-of-the-rohirrim/mustering-of-the-rohirrim.md; eorl/massing/). `EngageSeatBy`: the source enemy engages the living player with the highest threat (`highestThreat`, 305161:A:1), the most cards in hand (`mostCardsInHand`, 305162:A:1) or the fewest characters
  // (`fewestCharacters`, heroes and allies, 305163:A:1), with no engagement check; the first player chooses among players that tie; an enemy already engaged with the chosen player stays, one engaged with another player moves.
  z.strictObject({ verb: z.literal("EngageSeatBy"), measure: z.enum(["highestThreat", "mostCardsInHand", "fewestCharacters"]), ...when }),
  // Bitter Betrayal (305157:A:1): the highest printed cost ally each player controls (X counts 0; the first player chooses among a tie) becomes an enemy, all of them together, and each makes an immediate attack against the player who controls it (a new shadow card, in player order); after the last attack all of them are removed from the game and their
  // attachments are discarded. `picked`, `seen`, `queue` and `all` are engine use: the allies picked so far, the seats done, the attacks still to make and every ally in the effect.
  z.strictObject({ verb: z.literal("AlliesAttackControllers"), picked: z.array(z.string()).optional(), seen: z.number().int().optional(), queue: z.array(z.strictObject({ id: z.string(), seat: z.number().int() })).optional(), all: z.array(z.string()).optional(), ...when }),
  // Scattered to the Winds (305159:A:1): each player chooses half (rounded up) of the non-objective allies they control and shuffles them into their owner's deck; tokens and attachments leave with them.
  z.strictObject({ verb: z.literal("ShuffleHalfAllies"), ...when }),
  // "The first player chooses a set-aside Mustering side quest and reveals it" (305180:A:1, 305180:B:2): the first player chooses among the set-aside cards with the trait Mustering (a single one is taken without asking) and it is revealed as an encounter side quest. With `advanceIfNone` and no such card set aside the quest advances ("If the first player is unable to do so, advance to stage 3A").
  z.strictObject({ verb: z.literal("RevealMustering"), advanceIfNone: z.literal(true).optional(), ...when }),
  // "Flip it over and reveal it" (305180:B:2): the Mustering side quest the answered event is about (defeated and in the victory display when the Forced effect resolves) shows its side B where it lies, in the staging area, and the When Revealed effects of that side resolve (the card is not revealed again, which would turn it faceup).
  z.strictObject({ verb: z.literal("FlipMustering"), ...when }),
] as const;

// Heard by the Forced effect of a card that waits for Looter X: the engine resolved the keyword of the enemy, which is the event's subject; the seat is the player it engaged (a Looter enemy only).
// `mountLost`: a player lost control of a Mount objective (its host left play, or it was attached to an enemy as a guarded objective); the seat is that player, the subject the Mount (300080:A:2).
// `blankShadowRevealed`: a shadow card with no shadow effect was revealed in an attack; the subject is the attacking enemy, the other card the defending character (none when undefended; 301020:A:1, eorl/blank-shadow.ts).
// `guardLeftPlay`: the guard of an objective leaves play, heard by the objective (the event's card; the guard is its subject, `explored` set for a location explored): Spreading Inferno flips when its guard location is explored (301018:A:3, eorl/clue-flip.ts).
// `enteredPlayArea`: a card entered a player's play area, by entering play or by a change of control; the seat is that player ("After an Eagle ally enters a player's play area", 302038:A:2; the word "play area", not "play", docs/brief.md, Fire on the Eastemnet player card readings).
// `undefendedDamaged`: a character took combat damage from an undefended attack (the damage was above 0); the subject is the character, the other card the attacking enemy ("After an undefended attack damages a hero you control", 303079:A:1; eorl/bree/undefended.ts).
// The Glittering Caves: `caveSearched`, a player searched a cave and its clue was staged (eorl/caves/search.ts; the first stage hears it). (eorl/caves/move.ts): `playerMoved`, a player's token moved to another cave (the seat is that player, the subject the cave it reached); `movedToCave`, the same event heard by the cave card that was reached ("After you move to Fork", the subject).
// Mustering of the Rohirrim: `heroPoolSpent`, resources from a hero's pool were spent for anything but paying to play a card (an ability's cost, a spent resource of an effect); the subject is the hero, the seat its controller ("After you spend any resources from attached hero's pool for a purpose other than paying to play a card", 305152:A:2; costs/pay.ts noteSpent).
const TRIGGERS = ["lootResolved", "mountLost", "blankShadowRevealed", "guardLeftPlay", "enteredPlayArea", "undefendedDamaged", "playerMoved", "movedToCave", "caveSearched", "heroPoolSpent"] as const;

const FLAGS = [
  // On the objective Erelas Beacon (300059:A:2): the card the beacon's verbs and the loss check find, so the core names no card code (eorl/beacon-held.ts).
  "beaconObjective",
  // On the table, set by the constants of the side quest 300070 for the side it shows (300070:A:1, 300070:B:1): "the Dunlendings control the beacon" (Reclaim the Beacon) or "the players control the beacon" (Defend the Beacon). Read by `flag` conditions on the cards that name who controls it.
  "dunlendingsControlBeacon",
  "playersControlBeacon",
  // On a card (the side quest): "Cannot have more than X progress" (300070:A:2, 300070:B:2): the amount is X; progress that passes it is not placed (progressRoom, families/south/locations.ts, through eorl/beacon.ts ceilingRoom).
  "progressCeiling",
  // On the table until the end of the round: the next enemy engaged takes `cannotTakeDamage` and `returnsAfterAttack` (300037:A:2; eorl/engage.ts).
  "nextEngagedMarked",
  // On an enemy until the end of the round: after the attack it makes next, it returns to the staging area (300037:A:2; eorl/engage.ts, heard at `attackResolved`).
  "returnsAfterAttack",
  // On the table, while Narrow Stair is in play (300066:A:1) or the active location (300066:A:2): each player may declare 1 attacker, or defend 1 attack, each phase. `attackerDeclaredThisPhase` and `defenseDeclaredThisPhase` are the counts on a seat until the end of the phase (eorl/limits.ts).
  "oneAttackPerPhase",
  "oneDefensePerPhase",
  "attackerDeclaredThisPhase",
  "defenseDeclaredThisPhase",
  // The Mount objectives of The Horse Lord's Ire (docs/scenarios/oaths-of-the-rohirrim/the-horse-lords-ire.md, Mount objectives). On the table, a constant of Stolen Steeds (300071:A:1): the settle sweep claims each Mount objective that lies in the staging area with no guard for the first player (eorl/mount-claim.ts).
  // On an enemy in the staging area, a constant of Pommel-pouncer (300079:A:1): it takes the next unclaimed Mount as its guarded objective. On a Mount objective: the seat + 1 that holds it, kept by the sweep so it can announce `mountLost` (eorl/mount-held.ts).
  "claimsMounts",
  "takesUnclaimedMount",
  "mountHeldBy",
  // On a card (300041:A:1): its combat damage is barred while fewer characters than the amount attack it (eorl/attackers.ts). On the table while the Horse Thieves' Hovel or the Horse Lord's Lodge is in play (300081:A:1): the players must travel to a non-vast location (eorl/vast-reads.ts).
  "needsAttackers",
  "mustTravelNonVast",
  // The Clue objectives of The Aldburg Plot. On the table, a constant of the three quest cards (301035 to 301037): the settle sweep attaches loose Clues and the engine flips a double-sided card in place (eorl/clue-sweep.ts, eorl/clue-flip.ts).
  // On a double-sided card showing side A, the constant of its "when explored" or "when defeated" Forced effect: the card flips instead of leaving play (eorl/clue-flip.ts). On a card that has just flipped, until the sweep has resolved its When Revealed (`clueRevealed`).
  // On the table, a constant of Decrepit Hovel (301031:A:1): an ally card is paid for from a single hero's pool (eorl/single-pool.ts).
  "allyOneHero",
  // On a location in the staging area (a modifier of the Widfast action 301002:A:2, until the end of the phase): it travels into the second active slot (eorl/travel-second.ts, read by the family's travel hook).
  "travelsSecond",
  // On a card in play, until the end of the round: it entered play this round (301010:A:1: "During the round that Young Tom enters play"), read by a `flag` condition on his constant.
  "enteredThisRound",
  "claimsClues",
  "flipsClue",
  "clueRevealed",
  // On a Clue (side B), the constant of its line "If unattached, attach to the hero with the fewest Clue objectives attached": the settle sweep attaches it (eorl/clue-sweep.ts).
  "attachesClue",
  // On the table, a constant of Well-lit Hall in the staging area (301030:A:1): the most progress a quest card takes as a result of questing successfully (mordor/stage-cap.ts, stageCapRoom).
  "questingProgressCap",
  // Fire on the Eastemnet (docs/scenarios/oaths-of-the-rohirrim/fire-on-the-eastemnet.md, Steeds). `steeds`: the count of steeds a card holds, one modifier for each holder, sourced by Wild Steeds (eorl/steeds.ts); `steedsPlaced`, `steedTaken`, `steedDue`: notes on a card, ended with it: `steedsPlaced` (the settle sweep placed its Steeds X tokens in this stay),
  // `steedTaken` (the verb MoveSteeds `entering` noted that an enemy took the steed it takes on entering play) and `steedDue` (an enemy waits in a capture order the first player is choosing; the verbs note it). On the table, constants of the objectives: `claimsSteeds` (Wild Steeds: the sweep places Steeds X tokens), `capturesLeavers` and `capturesLocations` (Captured Steeds, the enemy line and the location line: a card that leaves play other than defeated or
  // explored sends its steeds to Captured Steeds, a defeated or explored one to Wild Steeds); `morgahkDown` is set when Morgahk is destroyed and read by the verdict of stage 3B (eorl/steeds-verdict.ts).
  "steeds",
  "steedsPlaced",
  "steedTaken",
  "steedDue",
  "claimsSteeds",
  "capturesLeavers",
  "capturesLocations",
  "morgahkDown",
  // On a card in play (the constant of Guided by Fate, 302051:A:2): its controller may shuffle a set-aside card with the encounter keyword into the top 5 cards of the encounter deck instead of the whole deck: the shuffle asks "top" or "deck" (eorl/fote.ts, askShuffleSide) and the amount is the number of cards (eorl/top-shuffle.ts, read by sidequests/encounter.ts).
  "shufflesIntoTop",
  // The Gap of Rohan (docs/scenarios/oaths-of-the-rohirrim/the-gap-of-rohan.md). `progressToSnowbank`: on each copy of Snowbank, its constant (303088:A:1): progress that would be placed on a quest card or the active location goes on a copy in the staging area (or the active copy) instead (eorl/gap/snowbank.ts).
  // `damageToSnowbank`: on Gálmód's Escort, its constant (303085:A:2): damage that would be dealt to it is dealt as progress to a copy of Snowbank in the staging area first (core/damage.ts, eorl/gap/snowbank.ts).
  "progressToSnowbank",
  "damageToSnowbank",
  // The Gap of Rohan's player cards. On a hero until the end of the round: Harry Goatleaf's cancel was used for it ("Limit once per round per hero", 303073:A:1; read by the pick filter `lacksFlag`, eorl/bree/pick.ts).
  "goatleafCover",
  // The Caves Map (alep.caves-movement). On a seat until the end of the round: that player's token moved this round. On the table, the constant of Helm's Horn (304111:A:1): player tokens cannot move.
  "movedThisRound",
  "playerTokensCannotMove",
  // On a quest stage, the constant of 304142:B:1 (amount 1: the caves with a player token) and 304143:B:1 (amount 2: any cave): the progress that would be placed on it is distributed among caves (eorl/caves/progress.ts, read by the redirect in families/quest/blizzard.ts).
  "progressToCaves",
  // On the characters of a player at Dark Pit (304136:A:1): the card is removed from the game when it leaves play.
  "removedWhenLeavesPlay",
  // On a Forgotten Shade (304118:A:1): its engagement cost is 30 less in the engagement check against a player whose token has not moved this round (eorl/caves/condition.ts, read by checkCost).
  "lessEngagementVsUnmoved",
  // On the table, the constant of 304143:B:1: the cave that is the one undamaged cave can be searched only while every player is at it (condition cave canSearch).
  "searchNeedsAllPlayers",
  // On Helm Hammerhand side A (304112:A:2): the players at other caves cannot use sentinel characters to defend his attacks (eorl/caves/helm.ts, read where defenders are legal). On a shadow card: its shadow effect is canceled and does not resolve (304112:B:2; combat/shadow.ts).
  "sentinelBarOtherCaves",
  // On a hero until the end of the round: a player card's effect added resources to its pool, or moved them to it, this round (eorl/havens/gains.ts, noted only in a game with a record that reads it; read by the condition `playerCardGains`, Salvaged Supplies, 304105:A:1).
  "resourceGained",
  // On a seat for the rest of the game: a Rowan gave the first player token to this player, who cannot be chosen again (305144:A:3; read by the pick filter `tokenTarget`, wilderland/seat-pick.ts).
  "tokenChosen",
  "shadowCanceled",
  // On a hero, the constant of Elendilmir (306187:A:3): each "once per phase" and "once per round" in its text box reads "twice" (usage.ts limitSpent).
  "limitsDoubled",
  // Blood in the Isen (docs/scenarios/oaths-of-the-rohirrim/blood-in-the-isen.md): the flags of the Fords objective and of Grimrede, read by eorl/isen/.
  // On "table": the least cap on the resource tokens of the Fords objective while its side A is up ("Narrow Crossing cannot have more than 10 resource tokens on it", 306195:A:2; 15 in 306208:B:2). Read by PlaceFordsTokens.
  "fordsCap",
  // On "table", while Grimrede is in play (306194:A:2): every placement on the Fords objective asks the group to pay 1 damage each or lose 1 token.
  "placementTax",
  // On a card in play (Ealdwulf, 306192:A:3): a token removed from the Fords objective's side B moves to this card instead.
  "removalToSelf",
  // On an enemy (Grimrede, 306208:B:1): it is engaged with the first player at all times; the engine engages it again as the table settles, and a move to the next player (306196:A:2) is undone at once, a second engagement (alep.faq-306194).
  "engagesFirst",
  // On an enemy: the heroes defending against it do not count their Defense (306196:A:1). Read by defenseAsDefender.
  "heroDefenseIgnored",
  // On "table" (306206:A:1): each Dunland enemy's "after it engages you" Forced effect resolves a second time. `chaosRepeated`, engine use on the enemy until the end of the phase: it has done it.
  "repeatsEngagedForced",
  "chaosRepeated",
  // On an enemy, until the end of the phase (306201:A:3): each character declared as an attacker against it takes 1 damage.
  "damagesAttackers",
  // On "table", while Contested Battleground is in play (306200:A:2): the quest card that is the current quest, the main quest card or a side quest, has the Battle keyword (read by currentQuestHas).
  "currentQuestBattle",
  // On Massing at the Isen (305168:A:2): the constant check "if there are 5 or more damage tokens here, remove 5 of them and reveal the top card of the Massing deck; if you cannot, the players lose" (eorl/massing/check.ts, a settle hook).
  "massingCheck",
  // On the effect's source while ShuffleHalfAllies asks for one ally at a time: how many allies are still to choose (eorl/massing/half-allies.ts).
  "halfAlliesLeft",
  // On Orator's Hall (305175:A:1): player card effects cannot place progress on it (read by playerProgressBarredOn, families/pelargir/progress-bar.ts).
  "noPlayerProgress",
] as const;

export const manifest = { name: "eorl", verbs: VERBS, triggers: TRIGGERS, flags: FLAGS } as const satisfies CatalogFamily;
