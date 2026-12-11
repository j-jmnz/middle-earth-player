// Conditions in effect records, the targets an instruction names, and the phase names a condition reads.
import { z } from "zod";

import { ALLY_LINES } from "./ally-lines.ts";
import { amountSchema, pileNameSchema } from "./effect-schema-amount.ts";
import { tableAtomSchema } from "./effect-schema-conditions-table.ts";
import { pickSchema } from "./effect-schema-pick.ts";

export const phaseNameSchema = z.enum([
  "Setup",
  "Mulligan",
  "Beginning of round",
  "Resource",
  "Planning",
  "Quest",
  "Travel",
  "Encounter",
  "Combat",
  "Refresh",
  "End of round",
]);

// The conditions that hold no other condition. `not`, `all` and `any` (below) combine these, one level deep.
const atomSchema = z.discriminatedUnion("kind", [
  // The actor failed a Hide test in the current phase or round.
  z.strictObject({ kind: z.literal("hideFailed"), scope: z.enum(["phase", "round"]) }),
  // The last Hide test the running effect made failed ("Each player who fails this Hide test raises his threat by 5", 906108:A:1; "If the
  // engaged player fails the hide test", 906102:A:3). False before the effect has made one. Read by src/rules/families/nightmare/index.ts.
  z.strictObject({ kind: z.literal("lastHideFailed") }),
  // The current quest card is the quest deck's stage `stage`, its place in the deck counting from 1 ("If the players are on stage 3",
  // 900204:A:2, 900302:A:2). Read by src/rules/families/nightmare/guards.ts.
  z.strictObject({ kind: z.literal("onStage"), stage: z.number().int().positive() }),
  // The actor has an enemy engaged with them, with this trait if one is named.
  z.strictObject({ kind: z.literal("hasEngaged"), trait: z.string().min(1).optional() }),
  // A card with this code is in play and its exhausted state is `is`.
  z.strictObject({ kind: z.literal("exhausted"), code: z.string().min(1), is: z.boolean() }),
  // The card in play with this title that a player controls is exhausted (`is`) or ready, whichever printing the game deals (The One Ring).
  z.strictObject({ kind: z.literal("exhaustedNamed"), name: z.string().min(1), is: z.boolean() }),
  // The source is an enemy engaged with the actor.
  z.strictObject({ kind: z.literal("engagedWithActor") }),
  // The running effect has returned no enemy to staging (or, for ImmediateAttackEach, made no attack).
  z.strictObject({ kind: z.literal("noneReturned") }),
  // The running effect has returned fewer than `than` cards (ReturnFromDiscard `treacheries` counts the treachery cards only, ShuffleEncounterDiscard `alsoVictory` the cards that went back): "If this effect returned less than 2 Snow treachery cards" (04020:A:1), "If you reshuffled at least two locations" (04018:A:1, with `not`). Read by the encounter family.
  z.strictObject({ kind: z.literal("returnedBelow"), than: z.number().int().positive() }),
  // The running effect has discarded no card with DiscardEach ("If no cards are discarded by this effect, ~ gains surge", 12106:A:1). Read by src/rules/families/south/damage.ts.
  // `fromPlay`: only the cards DiscardEach discards count, not the ones DiscardFromDeck takes from a deck ("If no attachments are discarded from play by this effect", 904406:A:1).
  z.strictObject({ kind: z.literal("noneDiscarded"), fromPlay: z.literal(true).optional() }),
  // The acting player is the last player: the one to the first player's right, the only player of a solo game ("attacking the last player", 03035:A:2; dcce.last-player). Read by the sea family (families/sea/index.ts).
  z.strictObject({ kind: z.literal("lastPlayer") }),
  // The Embassy from the Dark Tower's pair the running effect is on (EmbassyNext): `pair`, there is one (its player card still lies faceup); `playable`, its player card can be played at no cost by its owner now (146072:B:1). Read by src/rules/families/black-gate/embassy.ts.
  z.strictObject({ kind: z.literal("embassy"), is: z.enum(["pair", "playable"]) }),
  // The erech family's condition (src/rules/families/erech/index.ts). `night`: the Night objective lying beside the quest is Dusk, Midnight, or either ("Dusk. ...", "Midnight. ...", "Dusk/Midnight. ..."; docs/scenarios/standalone-scenarios/the-stone-of-erech.md, The Stone of Erech); false with none in play.
  z.strictObject({ kind: z.literal("night"), is: z.enum(["dusk", "midnight", "duskOrMidnight"]) }),
  // The mount-doom family's conditions (src/rules/families/mount-doom/conditions.ts). `lastFortitudeFailed`, `lastFortitudePassed`: the last Fortitude test the running effect made was failed, or passed ("If you fail this test", 146051:A:1; "If a player passes this test", 146076:B:1);
  // false before the effect has made one. `fortitudeFailed`: a player failed a Fortitude test this round, `who` the actor ("If you failed a Fortitude test this round", 146055:A:3) or any player ("If a player has failed a Fortitude test this round", 146046:A:1).
  z.strictObject({ kind: z.literal("lastFortitudeFailed") }),
  z.strictObject({ kind: z.literal("lastFortitudePassed") }),
  // The escape family's conditions (src/rules/families/escape/conditions.ts): the last escape test the running effect made was failed, or passed ("If this test is failed", 02109:A:1; "If this final Escape test is passed", 02106:B:2). False before the effect has made one.
  z.strictObject({ kind: z.literal("lastEscapeFailed") }),
  z.strictObject({ kind: z.literal("lastEscapePassed") }),
  // The burgle family's conditions (src/rules/families/burgle/results.ts, hob.burgle): the last burgle attempt the running effect made succeeded ("If successful", 132039:A:2) or failed; false before it made one. `burgling`: a burgle attempt is in its action window (after step 2, before step 3), and the actor
  // holds the first player token ("While making a burgle attempt, the first player may", 132043:A:2). `burgleCanDiscard`: the hand holds as many cards matching the revealed card as the burgle effect asks (step 3). `shadowBurgle`: the shadow card the answered event dealt, or one the source enemy holds for its attack, has a burgle effect (132041:A:3).
  z.strictObject({ kind: z.literal("burgleSucceeded") }),
  z.strictObject({ kind: z.literal("burgleFailed") }),
  z.strictObject({ kind: z.literal("burgling") }),
  z.strictObject({ kind: z.literal("burgleCanDiscard") }),
  z.strictObject({ kind: z.literal("shadowBurgle") }),
  // The first player's heroes with a Baggins icon hold at least this many resources in all ("spend X Baggins resources", 132048:A:2). `encounterTop`: the top card of the encounter deck has this card type (false with an empty deck: "If the looked at card is not the named type", 132045:A:2).
  z.strictObject({ kind: z.literal("bagginsAtLeast"), amount: amountSchema }),
  z.strictObject({ kind: z.literal("encounterTop"), cardType: z.enum(["enemy", "location", "treachery", "objective"]) }),
  // The long-dark family's conditions (src/rules/families/long-dark/conditions.ts): the last locate test the running effect made was failed, or passed ("If this test is failed", 04087:B:1); false before the effect has made one. `hasPass`: the card the condition names (the other card of the event, the last picked card
  // or the card the event is about) prints PASS in its text box ("dealt a shadow card with PASS printed in its text box", 901602:A:2).
  z.strictObject({ kind: z.literal("lastLocateFailed") }),
  z.strictObject({ kind: z.literal("lastLocatePassed") }),
  z.strictObject({ kind: z.literal("hasPass"), card: z.enum(["other", "picked", "subject"]) }),
  // Some living player controls no unexhausted character, hero or ally ("if any player controls no unexhausted characters", 04093:A:1; any player, not every player).
  z.strictObject({ kind: z.literal("playerWithoutReady") }),
  // A Draw the running effect ran drew at least 1 card ("draws 1 card. Then, ... discard 4 cards", 04097:A:1: what follows "then" resolves only when the draw did, rr.then).
  z.strictObject({ kind: z.literal("drew") }),
  // Every Draw, discard from a deck, discard of resources and Ready the running effect ran before it resolved in full (a deck or a card with fewer cards or tokens than the effect names stops it short, and a ready of a card that is ready already or cannot ready does not happen): what follows "then" is attempted only when it did (rr.then; "Draw 2 cards. Then, discard 1 card", 04108:A:1).
  z.strictObject({ kind: z.literal("thenResolves") }),
  // The source is an enemy engaged with the last player, the first player in a one-player game (dwd.last-player): "it engages the last player and attacks him" only when the engagement was made (901603:A:2).
  z.strictObject({ kind: z.literal("engagedWithLastPlayer") }),
  z.strictObject({ kind: z.literal("fortitudeFailed"), scope: z.literal("round"), who: z.enum(["actor", "any"]) }),
  // The source card is attached to a card the actor controls ("After you fail a Fortitude test, exhaust attached hero", 146057:A:1): an encounter card attached to a hero is controlled by nobody, so the Forced effect's actor, the player the event happened to, is compared with the host's controller.
  z.strictObject({ kind: z.literal("hostControlledByActor") }),
  // The card the answered event is about is the first treachery the encounter deck revealed in this quest phase, whatever that card did ("the first treachery card revealed during the quest phase", 02082:B:1). The engine marks the card as it is revealed (mount-doom/treachery.ts), before the Forced effects
  // that hear the reveal, and only in a game with a record that reads this condition. Read by the mount-doom family.
  z.strictObject({ kind: z.literal("firstTreachery") }),
  // The card the answered event is about is the first enemy the encounter deck revealed this round ("The first enemy revealed from the encounter deck each round", 05067:B:2): not one a search, a shadow card or a discard added. The engine marks the enemy as it is revealed (pelargir/first-enemy.ts), before the Forced
  // effects that hear the reveal, and only in a game with a record that reads this condition. Read by the pelargir family.
  z.strictObject({ kind: z.literal("firstEnemy") }),
  // An encounter card can be revealed now: the deck holds one, or it is the quest phase and the discard pile holds one for the empty deck to be reset from (rr.running-out-of-cards; Impenetrable Fog's choice, 06157:A:1). Read by the pelargir family.
  z.strictObject({ kind: z.literal("encounterCanReveal") }),
  // No facedown card lies under a location that is out of play: the stacks of the locations that left play are revealed ("When a location leaves play, any facedown cards stacked underneath that location are revealed", ats.underworld). Read by the pelargir family (families/pelargir/underworld.ts), which holds the stage's advance back until the stack is revealed (06011:B:3, 06012:B:3).
  z.strictObject({ kind: z.literal("underworldReleased") }),
  // A player still in the game has no cards in his deck ("If any player has no cards in his deck", 06030:A:2). Read by the pelargir family (families/pelargir/empty-deck.ts).
  z.strictObject({ kind: z.literal("deckEmpty") }),
  z.strictObject({ kind: z.literal("phase"), is: phaseNameSchema }),
  // The game is in this round ("during the first round of the game", 141078:A:2). The Setup is before round 1.
  z.strictObject({ kind: z.literal("round"), is: z.number().int().positive() }),
  // The game is in this round or a later one ("You cannot trigger this effect during the first 3 rounds": min 4, 501053:A:3).
  z.strictObject({ kind: z.literal("roundAtLeast"), min: z.number().int().positive() }),
  // The named phase has just ended: the engine has moved on and its boundary (Forced effects at the end of the phase) has not yet been crossed ("The players can only advance at the end of the quest phase", 40004:B:3).
  z.strictObject({ kind: z.literal("phaseEnded"), is: phaseNameSchema }),
  // The encounter deck or discard pile holds a card with this code or trait.
  // Where the source card is now. `play` means any zone the source's controller plays from.
  // `victory`: the source is in the victory display, and its constant effects work from there (141046:A:2). `hand`: an Action
  // its player uses from the hand ("put Emery into play from your hand", src/rules/families/deck/play.ts). `encounterDeck`: a card that left play
  // for the encounter deck (Gavin's Planning Action shuffles him in; "When Gavin leaves play (other than by his ability)", 11210:A:3). `attached`: the source is attached to a card now (an event that attaches itself, then does more only if it did: 10172:A:1, rr.then).
  z.strictObject({ kind: z.literal("sourceIn"), zone: z.enum(["activeLocation", "staging", "engaged", "questStage", "play", "victory", "hand", "stormcallerArea", "encounterDeck", "attached", "encounterDiscard"]) }),
  // The source card shows this side (a contract, flipped by FlipCard; side A at the start).
  z.strictObject({ kind: z.literal("faceUp"), side: z.enum(["A", "B"]) }),
  // The actor's seat (`seat`), the source card (`self`) or the table (`table`, the flags every seat holds: 901201:A:3) holds this flag, a modifier of that stat that is in force now (`is`: false
  // for not): "You can only choose each option once per round" records an option as taken on the seat until the end of the round.
  z.strictObject({ kind: z.literal("flag"), stat: z.string().min(1), holder: z.enum(["seat", "self", "table"]), is: z.boolean().optional() }),
  // The Caves Map of The Glittering Caves (eorl/caves/condition.ts; `is` false for not): `atSource` the actor's token is on the cave the record is on, `oneUndamaged` exactly 1 cave holds no damage token, `helmAtPlayer` Helm's token is on a cave a player's token is on, `helmHere` it is on the actor's cave, `helmNear` it is at most 1 grid step from the actor's cave, `helmCanStep` a step toward the nearest player is possible,
  // `allAtUndamaged` every player in the game is at the one undamaged cave, `atStream` the actor's cave has the trait Stream, `canSearch` the cave the record is on (the actor's cave when the record is on a card that is no cave) holds a clue and, while the table holds `searchNeedsAllPlayers`, the cave is not the one undamaged cave or every player is at it, `progressHere` the actor's cave holds at least `atLeast` progress, `canMove` the actor may move to a connected cave now (no bar, one is connected).
  // The source card lies in its owner's discard pile and can move `steps` cards in it (up when positive, down when negative; ShiftInDiscard; eorl/havens/discard.ts).
  z.strictObject({ kind: z.literal("discardShift"), steps: z.number().int() }),
  // Some hero the actor controls gained resources from player card effects this round (`is` true), or none did (`is` false; Salvaged Supplies, 304105:A:1, eorl/havens/gains.ts): an effect that added them or moved them to the hero counts, the resource phase's collection does not.
  z.strictObject({ kind: z.literal("playerCardGains"), is: z.boolean() }),
  z.strictObject({ kind: z.literal("cave"), where: z.enum(["atSource", "oneUndamaged", "helmAtPlayer", "allAtUndamaged", "atStream", "helmHere", "helmNear", "helmCanStep", "canSearch", "progressHere", "canMove", "canMoveAdjacent", "canMoveWithin2", "searchOrMove2", "hasCostly", "moved", "engagedUnmoved", "attackerEngaged"]), atLeast: z.number().int().positive().optional(), is: z.boolean().optional() }),
  // Blood in the Isen (eorl/isen/condition.ts; `is` false for not): `fordsTokens` the Fords objective holds a resource token, `everySeatUndamaged` every player in the game controls a character with no damage, `pointsLeft` the quest stage in play has quest points remaining, `fordsRoom` the Fords objective is in play and holds fewer tokens than the cap its side allows (none on side B).
  z.strictObject({ kind: z.literal("isen"), where: z.enum(["fordsTokens", "fordsRoom", "everySeatUndamaged", "pointsLeft"]), is: z.boolean().optional() }),
  // A card with this code is in the victory display (`is`) or is not.
  z.strictObject({ kind: z.literal("inVictory"), code: z.string().min(1), is: z.boolean() }),
  // The victory display holds a copy (a card with the same title) of the source, the card the answered event is about, the last
  // picked card, the second card the event names or the active location (`is`), or none does ("if there is a card with the same
  // title in the victory display", src/rules/families/sidequests/pick.ts).
  z.strictObject({ kind: z.literal("copyInVictory"), card: z.enum(["self", "subject", "picked", "other", "activeLocation"]), is: z.boolean().optional() }),
  // Some location other than the source is in the staging area or is the active location.
  z.strictObject({ kind: z.literal("otherLocationInPlay") }),
  // The actor controls a hero that is exhausted.
  z.strictObject({ kind: z.literal("heroExhausted") }),
  // The attack in progress has no defender (declared or considered). `is: false`: it has one (an attack is in progress and defended): "Defending player must discard 1 ally card ... (2 allies instead if this attack is undefended)", 00012:A:3.
  z.strictObject({ kind: z.literal("undefended"), is: z.boolean().optional() }),
  // `type`: only a card of this printed type counts ("discard cards from the top of the encounter deck until an enemy is discarded" is offered while an enemy is left in the deck, 146061:A:1). `victory`: the victory display is read too (146036:A:2).
  // A kind with a `trait` that a Last Alliance mark widens is listed in TRAIT_CONDITIONS (src/rules/families/alliance/widen.ts).
  z.strictObject({ kind: z.literal("searchable"), trait: z.string().min(1).optional(), code: z.string().min(1).optional(), type: z.enum(["enemy", "location", "treachery", "objective", "encounter-side-quest"]).optional(), deckOnly: z.literal(true).optional(), victory: z.literal(true).optional() }),
  // Some card matches this pick (for the actor now): a choice that could be made.
  z.strictObject({ kind: z.literal("canPick"), pick: pickSchema }),
  // Each of the actor's heroes has this trait, and the actor has one ("Play only if each of your heroes is a Hobbit",
  // 19121:A:1).
  z.strictObject({ kind: z.literal("heroesAll"), trait: z.string().min(1) }),
  // The actor has a card in hand.
  z.strictObject({ kind: z.literal("handHasCard") }),
  // The event is about the actor engaging an enemy whose engagement cost is higher than the actor's threat.
  z.strictObject({ kind: z.literal("engagedAboveThreat") }),
  // The card the event is about (a location that left play) had enough progress to be explored.
  z.strictObject({ kind: z.literal("subjectExplored") }),
  // Another player is still in the game.
  z.strictObject({ kind: z.literal("otherPlayer") }),
  // The actor holds the first player token ("Each other player searches ...", 41003:A:1, is `not` this one; src/rules/interpret/conditions.ts).
  // `is: false`: the actor does not hold it, as an atom an `all` can hold ("each other player chooses an enemy that is still set aside", 300093:A:1).
  z.strictObject({ kind: z.literal("firstPlayer"), is: z.boolean().optional() }),
  // The card with this code, in play, holds at least `min` resource tokens ("If there are 6 or more resource tokens here", 41050:B:1): read at a
  // campaign card's Resolution (campaign family, src/rules/families/campaign/index.ts).
  // With `perPlayer`, `min` is for each player in the game ("X resource tokens on this stage. X is the number of players times 3", 142041:B:2); `plus` more on top ("1, plus 2 per player", 300086:B:3).
  z.strictObject({ kind: z.literal("tokens"), code: z.string().min(1), min: z.number().int().min(0), perPlayer: z.boolean().optional(), plus: z.number().int().positive().optional() }),
  // The total Threat of the encounter cards in the actor's staging area is at most `max` ("if the total Threat of encounter cards in this staging
  // area is less than 4", 142063:A:1: max 3). Once stages are separate that is the actor's own area (mec109.multiple-staging-areas); read by
  // src/rules/interpret/conditions.ts.
  z.strictObject({ kind: z.literal("stagingThreat"), max: z.number().int().min(0) }),
  // The source card holds at most `max` damage tokens (0: none, "if there are no damage tokens here", 142043:A:1). Read by the moria family
  // (src/rules/families/moria/index.ts).
  z.strictObject({ kind: z.literal("damageHere"), max: z.number().int().min(0) }),
  // The amount `left` is less than the amount `right`: "If that character's printed Willpower is less than the discarded card's Threat" (142058:A:2).
  z.strictObject({ kind: z.literal("less"), left: amountSchema, right: amountSchema }),
  // Each surviving player's threat is at most `max` ("1 XP if each surviving player's threat is 40 or less", dcce.gaining-xp): read at a campaign card's Resolution, true with no surviving player.
  z.strictObject({ kind: z.literal("survivorsThreat"), max: z.number().int().min(0) }),
  // Some living player's threat is at most `max` ("if any player's threat is 20 or less", 08081:A:1): read in the effect that runs, whichever player it acts for.
  z.strictObject({ kind: z.literal("anyThreat"), max: z.number().int().min(0) }),
  // The living player in seat `seat` (0 for Player 1) has a threat of at least `min`: a warning that names the player a raise would eliminate (Chaos in the Night, 17103:A:1). With `plus`, the seat's threat and that amount, a raise read now (the resources on Off Track, 17079:A:1), are at least `min`. False for a seat that is not in the game or is eliminated.
  z.strictObject({ kind: z.literal("seatThreat"), seat: z.number().int().min(0), min: z.number().int().min(0), plus: amountSchema.optional() }),
  // The living player in seat `seat` (the acting player with none: the choice of one player's own raise, 21042:A:3) would reach its threat elimination level (50, or the level the game now holds) if its threat rose by `raise` (a number, or an amount read now: the active location's Threat, 21040:A:1): the same read as the names of the players such a raise eliminates (The Gate of Iron, 17124:A:2). False for a seat that is not in the game or is eliminated.
  z.strictObject({ kind: z.literal("raiseEliminates"), seat: z.number().int().min(0).optional(), raise: amountSchema }),
  // The attack that left this effect for its end (AfterAttack), or the damage the answered event placed, dealt at least `min` damage (1 by default):
  // "If this attack deals damage to a Ship objective" (11051:A:2; read with a `matches` condition on the defender).
  // The attack that left this effect for its end sent at least `min` damage on past its defender (excessToShip; 11055:A:2).
  // The heal or ready the effect answers was made by a player card's effect (11217:B:3), not by a rule, the refresh phase or an encounter card.
  z.strictObject({ kind: z.literal("byPlayerCard") }),
  // The engagement the Forced effect answers was from the staging area ("When Corsair Skiff engages you from the staging area", 12022:A:3): known only in a game with ships (dcce.boarding).
  // The enemy the answered `enemyDestroyed` event is about was destroyed in the staging area ("After an enemy in the staging area is destroyed", 300004:A:2). On a shadow effect: the attack it is dealt for is made from the staging area ("if this enemy is attacking from the staging area", 301032:A:2).
  z.strictObject({ kind: z.literal("fromStaging"), attacking: z.literal(true).optional() }),
  // The declaredDefender event the Response answers exhausted its character: "After ~ exhausts to defend" (131020:A:3), not a defender that stayed ready or was exhausted already.
  z.strictObject({ kind: z.literal("exhaustedToDefend") }),
  // The discardedFromDeck event the Response answers took the top card of the deck, not the bottom card, a copy searched out or a card picked from the deck: "from the top of your deck" (304104:A:2).
  z.strictObject({ kind: z.literal("discardedFromTop") }),
  z.strictObject({ kind: z.literal("excess"), min: z.number().int().positive() }),
  z.strictObject({ kind: z.literal("dealt"), min: z.number().int().positive().optional() }),
  // The Heading card's setting (dcce.heading): on-course (Sun, the only on-course setting), off-course (Cloud, Rain or Storm), or at the worst
  // setting (Storm), or exactly Cloud or Rain (Shattered Sea, 904607:A:1). False when the game has no Heading card. Read by the sea family (src/rules/families/sea/heading.ts).
  z.strictObject({ kind: z.literal("heading"), is: z.enum(["onCourse", "offCourse", "worst", "cloud", "rain"]) }),
  // The actor's characters committed to the quest add up to at least `min` Willpower ("Each player contributing at least 8 Willpower to the quest", 12028:A:1): the stat the quest counts, as the quest reads it.
  z.strictObject({ kind: z.literal("committedWillpower"), min: z.number().int().min(0) }),
  // The allies the actor controls have a total Willpower of at least `min` ("discard allies he controls with a total of at least 3 Willpower", 12125:A:3). Read by the sea family (src/rules/families/sea/skirmisher.ts).
  z.strictObject({ kind: z.literal("alliesWillpower"), min: z.number().int().positive() }),
  // The players are at the same quest stage as the Stormcaller (`sameStage`, dcce.stormcallers-area-stages: their main quest stage's number matches its current stage), or not. False in a game
  // with no Stormcaller's area. Read by the stormcaller family (src/rules/families/stormcaller/values.ts).
  z.strictObject({ kind: z.literal("stormcaller"), is: z.enum(["sameStage", "ahead"]) }),
  // No player holds more than `max` cards in hand ("If no cards were discarded by this effect": no player holds more than 3 cards, 12080:A:1).
  z.strictObject({ kind: z.literal("handSize"), max: z.number().int().min(0), actor: z.boolean().optional() }),
  // `actor`: only the acting player's hand is read, the defending player's in a Shadow effect ("if you have no cards in your hand", 901608:A:3), not every player's.
  // The Island Map (src/rules/families/island/pick.ts): at most `flippedAtMost` of its double-sided (Uncharted) locations are flipped over to the location side ("4 or fewer Uncharted locations are faceup", 11197:B:6, read as the flipped ones: a short route; user decision, 2026-11-01), and/or the last travel went to the right
  // ("When you travel to the right", 12077:A:1), and/or at least `revealed.min` copies of the card with this code are in the game and not secrets under a Temple location ("For each Recurring Nightmare that is not a secret", 11197:B:1).
  z.strictObject({ kind: z.literal("island"), flippedAtMost: z.number().int().min(0).optional(), movedRight: z.literal(true).optional(), movedFromHost: z.literal(true).optional(), activeRow: z.number().int().min(0).max(2).optional(), revealed: z.strictObject({ code: z.string().min(1), min: z.number().int().positive() }).optional() }),
  // A card with this code is in play (`is`) or is not. Read at the end of a scenario, for a resolution.
  z.strictObject({ kind: z.literal("inPlay"), code: z.string().min(1), is: z.boolean() }),
  // The quest advanced to the stage with this code (`is`) or did not. Kept only by a quest that branches (BranchStage), read by the
  // Resolution of 01129 ("If stage 3B was Beorn's Path"): src/rules/interpret/conditions.ts, state.stagesReached.
  z.strictObject({ kind: z.literal("stageReached"), code: z.string().min(1), is: z.boolean() }),
  // The source objective has no encounter card attached to it: it is "free of encounters" (rr.guarded; 01108:A:2). Read for a Guarded
  // objective in the staging area.
  z.strictObject({ kind: z.literal("freeOfEncounters") }),
  // The players control the source objective: a freed tower in the staging area (12134:A:2, ControlWhenFree) or an objective a player claimed and attached to a hero (`claimed`,
  // families/objectives/claimed.ts). "If the players control Tower of the Gull" (12135:A:3).
  z.strictObject({ kind: z.literal("controlledByPlayers") }),
  // A hero is the "prisoner" now, facedown, until it is rescued (`is`), or none is (01124:B:3; src/rules/families/prisoner/index.ts).
  z.strictObject({ kind: z.literal("prisoner"), is: z.boolean() }),
  // The Ered Mithrin Campaign Log (emce.boon-allies, emce.treasure; src/rules/families/wilderland/index.ts): the "Unique Allies Protecting Wilderland" line is recorded (`is` false: it is not),
  // or at least `min` treasures are recorded as discovered ("If there are 6 or more treasures recorded in the campaign log"). Read from the facts the log hands the game; a game without them holds neither.
  z.strictObject({ kind: z.literal("logged"), line: z.enum(ALLY_LINES), is: z.boolean().optional() }),
  z.strictObject({ kind: z.literal("treasuresLogged"), min: z.number().int().positive() }),
  // The actor has a box left beside Beldis on the Campaign Log (emce.campaign-log: four for each player): "mark a use in the campaign log" (12188:A:1). Read by the wilderland family; a game without the log's facts has none marked.
  z.strictObject({ kind: z.literal("beldisBox") }),
  // The Caves deck (emce.caves-deck) holds at least `min` cards (1 by default): "look at the top 2 cards of the Caves deck" (18055:A:2). Read by the wilderland family; a game with no Caves deck holds none.
  z.strictObject({ kind: z.literal("cavesDeck"), min: z.number().int().positive().optional() }),
  // The deck beside the encounter deck holds at least `min` and at most `max` cards (a game that did not deal it holds none): "The players cannot travel here unless there are no facedown cards under The Cross-roads" (144030:A:2; `max` 0) and the Travel cost of
  // Southward Road, which reveals the top card of that deck (144032:A:2). Read by the wilderland family, which also reads `cavesDeck`.
  z.strictObject({ kind: z.literal("pileHas"), pile: pileNameSchema, min: z.number().int().positive().optional(), max: z.number().int().min(0).optional() }),
  // The cards facedown under the card in play with this code number at least `min` and at most `max`, each plus the number of players with `players` ("If there are at least X facedown cards under The Black Gate, the players lose the game. X is 3 more than the
  // number of players", 144027:A:2). 0 with no such card in play. The count of a card in the zone `under`, as `underBurn` reads it for The Havens Burn. Read by the harad family.
  z.strictObject({ kind: z.literal("facedownUnder"), code: z.string().min(1), min: z.number().int().min(0).optional(), max: z.number().int().min(0).optional(), players: z.literal(true).optional() }),
  // The actor's threat dial holds a copy of the card with this code (`onDial`: "attached to your threat dial"), or a copy of it is set aside and the dial holds none (`canAttachToDial`: the option "attach a set aside Overcome by Fear to your threat dial" can be done;
  // Limit 1 per threat dial). Read by the attachments family (src/rules/families/attachments/dial.ts).
  z.strictObject({ kind: z.literal("onDial"), code: z.string().min(1) }),
  z.strictObject({ kind: z.literal("canAttachToDial"), code: z.string().min(1) }),
  // The quest deck holds at least `min` stages (1 by default): the stage 2s Mount Gundabad's current quest can be bypassed in favor of (19135:B:3; emce.bypassing). Read by the wilderland family.
  z.strictObject({ kind: z.literal("questDeck"), min: z.number().int().positive().optional() }),
  // The running effect took this option: a Choose with `different` (or SelectRandomStage, which notes the code of the stage it picked) records the ids of the options it took on the effect frame, so what follows reads them ("remove 5 progress from this stage or each player discards ...", 50903:B:2). Read by the wilderland family.
  z.strictObject({ kind: z.literal("optionTaken"), id: z.string().min(1) }),
  // The enemy with this title has resolved an attack in the combat phase now under way ("unless he has resolved an attack this phase", 19155:A:1): false in any other phase. Read by the wilderland family.
  z.strictObject({ kind: z.literal("attackedThisPhase"), name: z.string().min(1) }),
  // The card in play with this title holds this flag, a modifier of that stat in force now: "resources cannot be placed on The Heroes' Defense" (19161:A:2) read by the Watchtower's option (19163:A:2). Read by the wilderland family.
  z.strictObject({ kind: z.literal("namedFlag"), name: z.string().min(1), stat: z.string().min(1) }),
  // The active location has no Discover keyword to resolve (none printed, or the keyword is ignored): "If they cannot, Abandoned Ruins gains surge and doomed 2" (19106:A:1; emce.discover). Read by the wilderland family.
  z.strictObject({ kind: z.literal("discoverUnavailable") }),
  // Murder at the Prancing Pony (investigation family): a card in play says to ignore the Investigate keyword (IgnoreKeyword `investigate`, 50703:B:1).
  z.strictObject({ kind: z.literal("investigateIgnored") }),
  // The top card of the Investigation deck has one of these Traits: the card the Investigate keyword just showed when it looked at one card ("if the looked at card is a Suspect or a Hideout", 50720:A:2). Read by the investigation family.
  z.strictObject({ kind: z.literal("investigationTop"), traits: z.array(z.string().min(1)).min(1) }),
  // A card with this code is attached to a hero (`is`) or is not.
  z.strictObject({ kind: z.literal("attachedToHero"), code: z.string().min(1), is: z.boolean() }),
  // Read while a stat is read, not when a constant effect is synced. `defending`: the holder is the declared defender
  // and the attacking enemy's engagement cost is higher than its controller's threat. `attacking`: the holder is
  // attacking an enemy whose engagement cost is higher than the holder's controller's threat.
  z.strictObject({ kind: z.literal("versusHighEngagement"), role: z.enum(["defending", "attacking"]) }),
  // The holder is the declared defender of the attack in progress and the attacking enemy has this Trait ("+1 Defense while defending against an Undead enemy", 10114:A:2, 10187:A:2). Read while a stat is read, like versusDefender (src/rules/core/modified-stat.ts).
  z.strictObject({ kind: z.literal("defendingAgainst"), trait: z.string().min(1) }),
  // The holder is an enemy attacking a defender (declared, not undefended) whose printed hit points are at most `maxHitPoints` ("gets +2 Attack against
  // characters with 2 or fewer printed hit points", 142071:A:2). Read while a stat is read, like versusHighEngagement (src/rules/core/modified-stat.ts).
  // `ally`: the defender is an ally ("gets +2 Attack when attacking allies", 12054:A:2). `maxWillpower`: its current Willpower is at most this ("if the defending character has less than 2 Willpower", 901303:A:1).
  z.strictObject({ kind: z.literal("versusDefender"), maxHitPoints: z.number().int().min(0).optional(), maxWillpower: z.number().int().min(0).optional(), ally: z.literal(true).optional() }),
  // The source card is attached to a card with this name.
  z.strictObject({ kind: z.literal("hostNamed"), name: z.string().min(1) }),
  // The actor controls a hero or ally in play with this code; with `who: "anyPlayer"`, any player does ("unless they control Derufin", 50303:B:2).
  z.strictObject({ kind: z.literal("controls"), code: z.string().min(1), who: z.literal("anyPlayer").optional() }),
  // A copy of this card is out of play where an effect can take it from ("shuffle 1 out of play Ringwraith into the encounter
  // deck" on 141026:B:2, 141051:A:2, 141053:A:1, 141054:A:2): set aside, in the encounter discard pile or the victory display
  // (rr.in-play-and-out-of-play), or under a location (141049:A:1). See outOfPlayCopies in src/rules/interpret/conditions.ts.
  z.strictObject({ kind: z.literal("outOfPlay"), code: z.string().min(1) }),
  // The current quest card has progress on it (141026:B:2: removing progress is an effect that changes the game, rr.effects).
  z.strictObject({ kind: z.literal("questProgress") }),
  // An enemy (with this trait, if one is named) is in play (`is`) or none is (141027:B:1).
  // `other`: not the source card itself ("While there is another Tentacle enemy in play", 04072:A:2). An enemy lying on a character as an attachment is no enemy in play (families/angmar/reanimate/attached.ts).
  z.strictObject({ kind: z.literal("enemyInPlay"), trait: z.string().min(1).optional(), other: z.literal(true).optional(), is: z.boolean() }),
  // The card the running effect's last DiscardEncounterTop (MoveEncounterCard `deckTop` to `discard`) put in the encounter discard pile has a shadow effect (a printed Shadow line: a `shadow` record) or is a Tentacle enemy
  // ("If that card has a shadow effect or is a Tentacle enemy", 04073:A:1, 04074:A:1, 04075:A:1, 901503:A:1, 901504:A:1). False when nothing was discarded. Read by the encounter family (src/rules/families/encounter/discard-check.ts).
  z.strictObject({ kind: z.literal("discardedHasShadowOrTentacle") }),
  // The title of the encounter card the effect discarded last starts with the same letter as the title of a card an earlier pick of the effect chose (the player cards discarded from the hands), case and accents aside ("If the first letter of the
  // encounter card's title matches that of one of the discarded player cards", 04065:A:2). False when nothing was discarded. Read by the encounter family.
  z.strictObject({ kind: z.literal("firstLetterMatches") }),
  // How many cards match the filter, from the actor's side, is at least `min` and at most `max` ("while you control at least
  // 5 Dwarf characters", "if there is at least 1 Gondor hero in play", "while you have no cards in your hand").
  // With `perPlayer`, `min` and `max` are for each player in the game ("fewer than 1 Per Player enemies in play" is `not` a count with `min: 1, perPlayer: true`, 300081:A:2).
  z.strictObject({ kind: z.literal("count"), pick: pickSchema, min: z.number().int().min(0).optional(), max: z.number().int().min(0).optional(), perPlayer: z.literal(true).optional() }),
  // Every card of `of` also matches `match`, and there is at least one ("if each hero you control has a printed Leadership
  // resource icon"; heroesAll is the Hobbit case).
  z.strictObject({ kind: z.literal("allMatch"), of: pickSchema, match: pickSchema }),
  // The actor's threat is at least `min` and at most `max` (Valour: 40 or higher; Secrecy: 20 or less). `valour` marks Valour's own
  // threshold (`min: 40`) or its complement (`max: 39`): both read 40 higher while the main quest has Dire (mec113.dire).
  z.strictObject({ kind: z.literal("threat"), min: z.number().int().min(0).optional(), max: z.number().int().min(0).optional(), valour: z.boolean().optional() }),
  // The source card, its host, the card the event was about, or the active location matches the filter (its zone is not
  // checked): "while ~ is committed to a quest", "if attached hero is a Dwarf", "if that enemy is an Orc".
  // `inPlay`: the card is in play now (`false`: it is not), for "if that ally is still in play".
  z.strictObject({
    kind: z.literal("matches"),
    // `previous`: the card picked before the last one ("if that copy was discarded", 146019:A:1).
    card: z.enum(["self", "host", "subject", "other", "activeLocation", "picked", "previous", "attacker", "defender"]),
    pick: pickSchema.optional(),
    inPlay: z.boolean().optional(),
    // The card is in a staging area now (`false`: it is not): "raise your threat by its Threat to engage that enemy" needs the enemy still there (142067:B:2).
    inStaging: z.boolean().optional(),
  }),
  // At most `max` other copies of the source card were played from the hand this round ("if this is the first time you
  // played a copy of ~ this round"); a card played again counts its earlier play. `you`: only the actor's plays count.
  z.strictObject({ kind: z.literal("copiesPlayedThisRound"), max: z.number().int().min(0), you: z.boolean().optional() }),
  // The actor played at most `max` event cards from the hand this round, the one just played counted ("The first time you play an event card each round", 904502:A:1). Read by the nightmare family.
  z.strictObject({ kind: z.literal("eventsPlayedThisRound"), max: z.number().int().min(0) }),
  // The side quest with the title `quest` was defeated this game: a card that flipped over when it was defeated shows the Clue and notes the quest it was (`CardInstance.other`), in play or not ("each side quest that was not defeated", 904301:A:3). Read by the nightmare family.
  z.strictObject({ kind: z.literal("sideQuestDefeated"), quest: z.string().min(1) }),
  // The actor's heroes with a resource icon that pays `sphere` (every player's, with `group`) hold at least `min` resources
  // ("the players as a group may spend 2 Leadership resources").
  z.strictObject({ kind: z.literal("resources"), min: z.number().int().positive(), sphere: z.enum(["leadership", "tactics", "spirit", "lore", "fellowship"]).optional(), group: z.boolean().optional() }),
  // The actor's quest succeeded this round (rr.step-3-4): "If you quest successfully this phase", read in the quest phase.
  // `committed`: and the source card was committed to it ("After Hirgon quests successfully").
  z.strictObject({ kind: z.literal("questSucceeded"), committed: z.boolean().optional() }),
  // The actor quested this round and the quest did not succeed ("If you quested unsuccessfully this round", 12169:A:2): the quest was resolved and the actor is not among the seats it succeeded for. False before the quest is resolved.
  z.strictObject({ kind: z.literal("questFailed") }),
  // Where the round is in its framework steps (rr.framework-steps): in the quest phase before the staging step, after it, or
  // before the quest is resolved; in the travel phase with no active location, so the players could travel (rr.step-4-2); in
  // the encounter phase after the engagement checks ("Play only after the staging step").
  z.strictObject({ kind: z.literal("step"), is: z.enum(["beforeStaging", "afterStaging", "beforeResolution", "canTravel", "afterEngagementChecks"]) }),
  // An enemy was engaged in this encounter phase (`is`), or none was (12065:A:2).
  z.strictObject({ kind: z.literal("engagedThisPhase"), is: z.boolean() }),
  // The current quest card has a printed keyword (`is`), or has none (17034:A:1).
  z.strictObject({ kind: z.literal("questKeywords"), is: z.boolean() }),
  // The current quest card has (`is`) or lacks the Battle / Siege keyword, printed or gained (hon.battle, hon.siege).
  z.strictObject({ kind: z.literal("questKeyword"), keyword: z.enum(["battle", "siege"]), is: z.boolean() }),
  // Where the combat phase is (rr.combat-phase): `beforeEnemyAttacks`, before the resolving enemy attacks step; `beforeAttacksResolve`,
  // after shadow cards have been dealt and before any attack has resolved; `afterEnemyAttacks`, once the resolving enemy attacks
  // step is complete.
  z.strictObject({ kind: z.literal("combatStep"), is: z.enum(["beforeEnemyAttacks", "beforeAttacksResolve", "afterEnemyAttacks"]) }),
  // The source is attached to the active location ("While attached location is the active location").
  z.strictObject({ kind: z.literal("hostActive") }),
  // The source enemy was dealt a shadow card and one of them has no shadow effect ("If Wargs is dealt a shadow card with no effect", 01085:A:1). A card that was dealt none is not blank.
  z.strictObject({ kind: z.literal("shadowBlank") }),
  // The attack an `attackResolved` event answers destroyed a character ("if this attack destroyed a character", 22119:A:3). Read from the event, which carries it only in a game with a record that reads it.
  z.strictObject({ kind: z.literal("attackDestroyed") }),
  // The attack in progress was dealt a facedown shadow card with a shadow effect that has not resolved or been canceled: an Action taken after the defender is declared can still cancel it ("cancel a shadow effect dealt to the attacking enemy", 12060:A:2).
  z.strictObject({ kind: z.literal("shadowPending") }),
  // The card is attacking in the player attack in progress (rr.step-6-8-4): read while a stat is read, for the stat's holder
  // (src/rules/families/attack/strike.ts); elsewhere for `card` (the source by default). `enemy`: the attacked enemy matches the filter
  // (from that card's controller's side: `engaged`, `stagingOnly`, then its predicates); `notEnemy`: it does not ("an enemy
  // not engaged with you"); `alone`: no other character attacks with it; `ranged`: it is a ranged attack (rr.ranged).
  z.strictObject({
    kind: z.literal("attacking"),
    card: z.enum(["self", "host", "subject"]).optional(),
    enemy: pickSchema.optional(),
    notEnemy: pickSchema.optional(),
    alone: z.boolean().optional(),
    ranged: z.boolean().optional(),
  }),
  // The characters the actor controls have at least `min` different Traits between them ("a total of at least 9 different Traits
  // between them", 17064:A:1).
  z.strictObject({ kind: z.literal("distinctTraits"), min: z.number().int().positive() }),
  // The actor engaged an enemy this round (`is`), or did not ("If you have not engaged an enemy this round", 08056:A:2); `anySeat`: any player did ("if no enemies were engaged this round", 17133:B:2).
  z.strictObject({ kind: z.literal("engagedThisRound"), is: z.boolean(), anySeat: z.literal(true).optional() }),
  // The burden deck holds at least `min` cards (1 by default): "shuffle the top card of the burden deck into the encounter deck".
  z.strictObject({ kind: z.literal("burdenDeck"), min: z.number().int().positive().optional() }),
  // The scenario is played in Campaign Mode, which is when its campaign card is in the game (rr.campaign-cards): "Use this
  // action only if you are playing campaign mode" (141062:A:1).
  z.strictObject({ kind: z.literal("campaign") }),
  // The Campaign Log marks this card upgraded (every box beside it is marked, dcce.scalable-upgradable): "If \"Gavin returned,\" put him into play" (11215:A:3). False in a game with no campaign facts.
  z.strictObject({ kind: z.literal("upgraded"), code: z.string().min(1) }),
  // The scenario is played in Campaign Mode and no card with this code is in play: the campaign's own copy of the card is outside the game, where an effect may put it into play from ("Put Spyglass into play", 11203:A:5, dcce.campaign-mode).
  z.strictObject({ kind: z.literal("campaignCopyOutside"), code: z.string().min(1) }),
  // The card DiscardBottom discarded in this effect has a printed cost of `max` or less ("If that card's printed cost is 2 or less", 11032:A:2); a card with no printed cost does not, and nothing
  // discarded does not. Read by the uncharted family (src/rules/families/uncharted/cards.ts).
  z.strictObject({ kind: z.literal("discardedCost"), max: z.number().int().min(0) }),
  // The running effect's X is at least `min`. The effect an attack leaves for its end has as X the number of characters the
  // attack destroyed ("If this attack destroys a character", 141065:A:2, 141066:A:2).
  z.strictObject({ kind: z.literal("x"), min: z.number().int().min(0) }),
  // The answered damaged event placed the source's `nth` damage token: it holds at least that many now and held fewer before ("After
  // placing the 6th damage here", 142024:A:3).
  z.strictObject({ kind: z.literal("damageReached"), nth: z.number().int().positive() }),
  // The current quest card holds at least `min` progress tokens (`perStartedPlayer`: for each player who started the game, "Remove 5 PerPlayer progress from this stage", 40005:B:2) ("While there are at least 8 progress tokens on this stage", 41007:B:1).
  z.strictObject({ kind: z.literal("stageProgress"), min: z.number().int().positive(), perStartedPlayer: z.boolean().optional() }),
  // The cards in the victory display are worth at least `min` Victory points together ("they have collected at least 20 victory points", 02082:B:2; rr.victory). Read by rules/interpret/conditions.ts, the sum the score takes (src/campaign/score.ts).
  z.strictObject({ kind: z.literal("victoryPoints"), min: z.number().int().positive() }),
  // The running effect's X is at least the remaining hit points of the picked card (its hit points less its damage): "If the printed cost of the
  // discarded card is equal to or higher than the remaining hit points of the exhausted character" (41038:A:1). False with no picked card.
  z.strictObject({ kind: z.literal("xReachesRemaining") }),
  // The highest threat among the players is at most `max`: a campaign card's Resolution reads "the final threat of the player with the highest
  // threat: if it is under 40" (41051:B:1). An eliminated player's threat is raised to 50 (rr.scoring), so that player counts as 50.
  z.strictObject({ kind: z.literal("highestThreat"), max: z.number().int().min(0) }),
  // The cards facedown underneath The Havens Burn number at least `min` and at most `max` (dcce.aflame; "If there are X or more cards underneath The Havens Burn, ... X is 3 more than the
  // number of players", 11038:A:2 is `min: 3, players: true`; "2 or fewer cards are underneath", 11182:B:5 is `max: 2`). With `players`, both bounds count the number of players in the game
  // on top of what they name. Read by the aflame family (src/rules/families/aflame/values.ts).
  z.strictObject({ kind: z.literal("underBurn"), min: z.number().int().min(0).optional(), max: z.number().int().min(0).optional(), players: z.literal(true).optional() }),
  // The encounter discard pile (`discard`), or the encounter deck and its discard pile (`deckAndDiscard`), holds a card of this printed type and/or with the Aflame keyword: the either/or of a search
  // that has something to find ("search ... for the Aflame location", 11040:A:1; `code`: a copy of the card with this code, "While there is a copy of Eastern Crows in the discard pile", 51031:A:1; "the topmost enemy in the encounter discard pile", 11044:A:2; rr.effects). Read by the aflame family. `none`: the condition holds when no card matches (the fallback of a choice that offers a search, 902408:A:1).
  z.strictObject({ kind: z.literal("encounterHas"), piles: z.enum(["discard", "deckAndDiscard"]), cardType: z.enum(["enemy", "location", "treachery"]).optional(), aflame: z.literal(true).optional(), trait: z.string().min(1).optional(), code: z.string().min(1).optional(), none: z.literal(true).optional() }),
  // The encounter deck holds at least `min` cards ("If the encounter deck has 5 or more cards in it", 302051:A:3). Read by src/rules/interpret/condition-kinds/scenario.ts.
  z.strictObject({ kind: z.literal("encounterDeckHas"), min: z.number().int().positive() }),
  // The riddles of Dungeons Deep and Caverns Dim (hob.riddles, hob.riddle-area; families/riddles/conditions.ts). `complete`: stage 1 and stage 2 both hold their quest points ("Players cannot advance to stage 3A unless both 1B and 2B are complete", 131029:B:1).
  // `offered`: the source riddle card is being revealed from the encounter deck while no card ignores riddles, so the first player may answer its riddle instead of resolving it. `shadow`: the source enemy was dealt a shadow card that has a riddle. `answering`: a riddle is being answered
  // in the running effect (Bilbo's Magic Ring's discard action is offered then).
  z.strictObject({ kind: z.literal("riddle"), is: z.enum(["complete", "offered", "shadow", "answering"]) }),
  // The acting player opted in to the source player objective (alep.faq-player-objectives). Read by the player-objectives family (families/player-objectives/opt-in.ts).
  z.strictObject({ kind: z.literal("optedIn") }),
  // There are at least `min` living players and each is in secrecy: its threat is at most its secrecy level, 20 raised by what the player holds (`secrecyRaise`): "if there are at least 3 players in the game and each player is in secrecy" (307021:B:2). Read by the player-objectives family (families/player-objectives/secrecy.ts).
  z.strictObject({ kind: z.literal("eachInSecrecy"), min: z.number().int().positive() }),
  // The actor controls more characters with the first (or the second) of the two traits their The Last Alliance names than characters with the other ("While you control more A characters than B characters", 300085:B:1; families/alliance/).
  z.strictObject({ kind: z.literal("allianceMore"), over: z.enum(["first", "second"]) }),
  // The Fell Summer cards (308001 to 308011; families/fellsummer/). `fellAttributeRoom`: the source holds fewer attribute tokens of `stat` than its cap ("cannot have more than 2 of the same attribute token", 308005:A:1). `fellMainQuestLeft`: the main quest card has at least `min` quest points left ("cannot trigger if the main quest has only 1 quest point remaining", 308004:A:1).
  // `fellUnderLimit`: fewer copies of the source's title are in play than characters with the trait of its `LimitPerTrait` are in play (308010:A:1).
  // `fellActiveThreat`: an active location is in play and its Threat is at least `min` ("while the active location has at least 4 Threat", 310076:A:1).
  // `fellGiftedAttach`: the answered "attached" event's attachment went on a host that is ineligible only by Traits or resource icons (505062:B:2; the source's `AttachBeyondTraits`). `fellOtherControlsSubject`: the answered event's card is controlled by another player than the source's controller ("if another player now controls that attachment").
  z.strictObject({ kind: z.literal("fellAttributeRoom"), stat: z.enum(["willpower", "attack", "defense"]) }),
  z.strictObject({ kind: z.literal("fellMainQuestLeft"), min: z.number().int().positive() }),
  z.strictObject({ kind: z.literal("fellUnderLimit") }),
  z.strictObject({ kind: z.literal("fellActiveThreat"), min: z.number().int().positive() }),
  z.strictObject({ kind: z.literal("fellGiftedAttach") }),
  z.strictObject({ kind: z.literal("fellOtherControlsSubject") }),
  // The encounter deck holds no card ("if there are no cards left in the encounter deck", 131024:B:1). Read by the sack family (src/rules/families/sack/).
  z.strictObject({ kind: z.literal("encounterDeckEmpty") }),
  // Bilbo Baggins has the card with code `key` attached and his pool holds the Baggins resources the travel costs: `amount`, or `reduced` while the card with code `purse` is attached too ("Players cannot travel to Troll Cave unless Bilbo Baggins has the Troll Key attached and the first player spends 5 Baggins resources", 131037:A:2). Read by the sack family.
  z.strictObject({ kind: z.literal("bagginsTravel"), amount: z.number().int().positive(), reduced: z.number().int().positive(), key: z.string().min(1), purse: z.string().min(1) }),
  // A location in play with this trait has a total Threat of at least `min`, its grappled enemies' Threat included ("if the total Threat of any one Ship location is 9 or higher", 12041:B:2;
  // src/rules/families/grapple/values.ts).
  // An enemy is grappled with the source location ("While Captain's Quarters is grappled", 905002:A:1).
  z.strictObject({ kind: z.literal("grappledSelf") }),
  z.strictObject({ kind: z.literal("locationThreat"), trait: z.string().min(1), min: z.number().int().min(0) }),
  // The Corsair deck or its discard pile holds a card: Boarding has an enemy to reveal. The either/or of a card that gives a choice between a cost and Boarding ("raise your threat by 3 or it gains Boarding 1",
  // 12022:A:3) offers the Boarding branch only then (rr.effects: an option that cannot change the game state is not offered). Read by the stormcaller family.
  z.strictObject({ kind: z.literal("corsairHas") }),
  // Every living player is at the source stage, sharing its staging area, or not (`is: false`): "unless each player in the game is at this stage" (148003:B:3). With one shared staging area it holds; false for a stage no player is at. Read by the breaking family.
  z.strictObject({ kind: z.literal("allAtStage"), is: z.boolean() }),
  // The current quest, read by the angmar family: `side` a side quest is the current quest ("If the current quest is a side quest", 09047:A:1), `self` the source is the side quest that is the current quest ("While Orc Rearguard is the current quest", 09023:A:2),
  // `other` there is a quest card besides the current one that may be chosen to be the current quest (09049:A:2: the main quest card, or an encounter side quest in the staging area), `host` the card the source is attached to is the side quest that is the current quest ("While attached quest is the current quest", 904209:A:2).
  z.strictObject({ kind: z.literal("currentQuest"), is: z.enum(["side", "self", "other", "host"]) }),
  // The current quest card holds 1 or more progress (`some`) or none (`none`) ("While the current quest has 1 or more progress on it", 10099:A:1; "has 0 progress on it", 10099:A:2). Both are false while there is no current quest: the main quest card cannot be it in the quest phase (10094:B:3). Read by the angmar family.
  z.strictObject({ kind: z.literal("currentQuestProgress"), is: z.enum(["some", "none"]) }),
  // The Battle of Five Armies, read by the armies family: every stage in play with one of these codes holds at least its quest points in progress (a stage not in play is not complete), or (`is: false`) not every one does ("Players cannot advance from this stage unless stage 3 and stage 4 are complete", 132076:B:1; hob.multiple-stages-in-play).
  z.strictObject({ kind: z.literal("stagesComplete"), codes: z.array(z.string().min(1)).min(1), is: z.boolean().optional() }),
  // The quest stage with this code is the current quest stage now ("stage 3B is the current quest", 132061:A:3; Battle on stage 3B holds only while it is, 132077:B:2).
  z.strictObject({ kind: z.literal("stageIsCurrent"), code: z.string().min(1) }),
  // The stage in play with this code holds no progress ("If there is no progress on this stage at the end of the round", 132076:B:2). False when no such stage is in play.
  z.strictObject({ kind: z.literal("stageNoProgress"), code: z.string().min(1) }),
  // The total Willpower of the characters committed to the quest is greater than the total Threat in the staging area, as the quest would count them now ("If the total Willpower of characters committed to the quest is greater than the total Threat in the staging area", 09021:A:1; rr.step-3-4). Read by the angmar family.
  z.strictObject({ kind: z.literal("questLeads") }),
  // The card in play with this code has any hit points remaining: its damage is below its hit points now ("cannot defeat this stage while Thaurdir has any hit points remaining", 09074:B:2). False while no such card is in play. Read by the angmar family.
  z.strictObject({ kind: z.literal("hitPointsLeft"), code: z.string().min(1) }),
  // A hero of any player was committed to the quest this round, a hero that was committed when the commit step ended counting after a card removed it from the quest ("If at least 1 hero committed to the quest this round", 04139:B:1). Read by the flame family (src/rules/families/flame/index.ts); the commitments are kept only in a game with a record that reads it.
  z.strictObject({ kind: z.literal("committedThisRound") }),
  // The time of day, read by the angmar family: the Time objective (Daybreak, Nightfall) shows the side the state is, `day` while Daybreak is faceup, `night` while Nightfall is ("While it is Night, Wolf of Angmar gets +2 Attack", 10022:A:2; mec108.day-and-night).
  // False while no Time objective is in play.
  z.strictObject({ kind: z.literal("timeOfDay"), is: z.enum(["day", "night"]) }),
  // A location with the Safe keyword is the active location now (`is: true`), or none is (`is: false`): "unless there is an active location with the safe keyword" (10065:B:1, 10066:B:1; mec108.safe). Read by the angmar family.
  z.strictObject({ kind: z.literal("safeActive"), is: z.boolean() }),
  // A copy of the card with this code is set aside, out of play ("reveal 1 set-aside copy of Losing Time", 10182:A:3). Read by the angmar family.
  z.strictObject({ kind: z.literal("setAsideHas"), code: z.string().min(1) }),
  // A copy of the card with this code was explored and the Forced effect with this record id has not finished: its "explored" event still waits to be heard, or the effect is running. The window between the explore and the flip of Dark Pit (51301:B:2, 51301:B:1). Read by the wizards-quest family.
  z.strictObject({ kind: z.literal("exploredPending"), code: z.string().min(1), effect: z.string().min(1) }),
  // The pursuit value (mec112.pursuit, the pursuit tracker beside the quest deck) is at most `max` and at least `min`: "If the pursuit value is 25 or lower" (143071:B:1), "30 or greater" (143022:A:2). False while no tracker is set (ScenarioState.pursuit).
  z.strictObject({ kind: z.literal("pursuit"), max: z.number().int().min(0).optional(), min: z.number().int().min(0).optional() }),
  // Every living player controls an ally in play: "each player discards an ally he controls. Then, discard ~" reads it before the discards (17074:A:2, rr.then). Read by the haradrim family.
  z.strictObject({ kind: z.literal("everySeatHasAlly") }),
  // The temperature of the heat tracker is at most `max` and at least `min`: "If the temperature is 60 or higher" (16068:B:3), "40 or higher" (16025:A:1). False while no tracker is set. Read by the haradrim family.
  z.strictObject({ kind: z.literal("temperature"), max: z.number().int().min(0).optional(), min: z.number().int().min(0).optional() }),
  // The attacking enemy's current Threat is greater than the defending character's current Willpower ("+2 Attack instead if its Threat is greater than the defending character's Willpower", 16062:A:2; 16065:A:2). False for an attack with no defending character. Read by the haradrim family.
  z.strictObject({ kind: z.literal("threatAboveWillpower") }),
  // Captured cards (Escape from Mount Gram, read by the captured family): `noneUnderAttacker` no card is captured underneath the attacking enemy ("+2 Attack instead if it has no captured cards underneath it", 10045:A:3), `noneUnderSelf` no card is captured underneath the source ("If there are no captured cards underneath Gornákh's Dungeons", 10039:B:2), `someoneEmpty` the Interrogation that is
  // resolving found a captured deck with no card to discard ("If at least 1 player discarded no cards from this effect", 10052:A:1), `heroCaptured` a hero of any player is captured, in a captured deck or underneath a card ("while a hero is captured", 904101:A:3), `someUnderSelf` a card is captured underneath the source (an Action that rescues one, 904103:A:2), `deckNotEmpty` the actor's captured deck holds a card ("discard the top 2 cards of your captured deck" can change the game, 904109:A:1).
  z.strictObject({ kind: z.literal("captured"), is: z.enum(["noneUnderSelf", "someoneEmpty", "noneUnderAttacker", "heroCaptured", "deckNotEmpty", "someUnderSelf"]) }),
  // The holder attacks, or defends against, an enemy that shares a Trait with an enemy in the victory display ("+1 Attack and +1 Defense if that enemy shares a Trait with an enemy in the victory display", 10181:A:2). Read while a stat is read (src/rules/core/modified-stat.ts).
  z.strictObject({ kind: z.literal("versusVictoryTrait") }),
  // The holder is in the staging area of the player `seat` or engaged with a player who shares it (mec108.create-staging-area): an encounter card's lasting effect on "each enemy" reaches the enemies of its own staging area only while the staging areas are separate. Engine use: the stat modifier
  // an encounter card's effect makes carries it; read while a stat is read (src/rules/core/modified-stat.ts).
  z.strictObject({ kind: z.literal("inArea"), seat: z.number().int().min(0) }),
  // A stat modifier's: the holder is engaged with the player `seat` now, read each time the stat is read: an encounter card's lasting effect on "each Undead enemy engaged with you" reaches an enemy that engages the player later in the phase and leaves one that is no
  // longer engaged with him (faq.lasting-effects). A record leaves `seat` out: the engine fills in the acting player's seat when the effect resolves; with none, any engaged holder holds.
  z.strictObject({ kind: z.literal("holderEngaged"), seat: z.number().int().min(0).optional() }),
  // A stat modifier's: the holder is exhausted now, read each time the stat is read ("exhausted characters get -1 Willpower, -1 Attack, and -1 Defense", 132038:A:1; faq.lasting-effects).
  z.strictObject({ kind: z.literal("holderExhausted") }),
  // A stat modifier's: the card with this code is in play and its exhausted state is `is` now, read each time the stat is read ("+3 Attack instead of +1 while Bilbo's Magic Ring is exhausted", 905704:A:2; faq.lasting-effects).
  z.strictObject({ kind: z.literal("codeExhausted"), code: z.string().min(1), is: z.boolean() }),
  ...tableAtomSchema.options,
]);

export const conditionSchema = z.discriminatedUnion("kind", [
  ...atomSchema.options,
  // The inner condition does not hold.
  z.strictObject({ kind: z.literal("not"), condition: atomSchema }),
  // Each inner condition holds.
  z.strictObject({ kind: z.literal("all"), conditions: z.array(atomSchema).min(1) }),
  // At least one inner condition holds.
  z.strictObject({ kind: z.literal("any"), conditions: z.array(atomSchema).min(1) }),
]);

// The conditions a stat modifier carries and checks each time the stat is read.

export type Condition = z.infer<typeof conditionSchema>;

export function isStatCondition(condition: Condition | undefined): condition is Extract<Condition, { kind: "versusHighEngagement" | "attacking" | "versusDefender" | "versusVictoryTrait" | "inArea" | "defendingAgainst" | "holderExhausted" | "holderEngaged" | "codeExhausted" }> {
  return condition?.kind === "versusHighEngagement" || condition?.kind === "defendingAgainst" || condition?.kind === "attacking" || condition?.kind === "versusDefender" || condition?.kind === "versusVictoryTrait" || condition?.kind === "inArea" || condition?.kind === "holderExhausted" || condition?.kind === "holderEngaged" || condition?.kind === "codeExhausted";
}

export const when = { when: conditionSchema.optional() };
