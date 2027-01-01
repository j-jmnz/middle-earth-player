// The vocabulary the Nightmare decks (phase 36, docs/scenarios/nightmare.md, Nightmare) add to effect records: verbs, triggers and stat flags.
// effect-schema-verbs.ts, effect-schema.ts and effect-schema-stats.ts compose them. src/rules/families/nightmare/index.ts runs them (with nightmare/dungeon.ts and nightmare/setup.ts).
import { z } from "zod";

import type { CatalogFamily } from "../family-manifest.ts";
import { cardRefSchema, pileNameSchema, positiveAmountSchema } from "../effect-schema-amount.ts";
import { when } from "../effect-schema-conditions.ts";
import { pickSchema } from "../effect-schema-pick.ts";
import { verbFlags } from "../verb-flags.ts";

const VERBS = [
  // The source (a treachery being revealed) attaches to the current quest card ("When Revealed: Attach to the current quest", 906107:A:2).
  // It leaves play with that stage, which discards it (rr.attachment-cards). With no quest card in play it stays where it is and goes to the
  // encounter discard pile as a revealed treachery does.
  // `main`: the main quest card, never a side quest that is the current quest ("Attach to the main quest", mec108.side-quests, 51023:A:2).
  z.strictObject({ verb: z.literal("AttachToQuest"), main: z.literal(true).optional(), ...when }),
  // The card with this code's printed title is searched for in the encounter deck, then its discard pile, then the victory display, and the
  // first copy found is added to the staging area ("searches the encounter deck, discard pile, and victory display for Khamûl the Easterling and
  // adds it to the staging area", 906101:A:2; rr.search). It is not revealed. Nothing happens when no copy is in those places. The deck is
  // shuffled by a ShuffleEncounterDeck after it (the line says so). In a quest card's Setup it runs at the top level ("Search the encounter deck for Gollum, and add it to the staging area", 02105:A:1).
  // `deckOnly`: only the encounter deck is searched ("Search the encounter deck for Troll Camp", 131053:A:2). `noVictory`: the deck and discard pile, not the victory display (22102:A:2).
  verbFlags(z.strictObject({ verb: z.literal("SearchToStaging"), code: z.string().min(1), deckOnly: z.literal(true).optional(), noVictory: z.literal(true).optional(), ...when }), { setupRuns: "top", runsInFrame: true }),
  // The source enemy attacks the actor now, as an attack outside the combat phase: from the staging area though it is not engaged, or while
  // it is engaged with the actor ("Southern Spy makes an immediate attack against you", 906203:A:1). It is dealt a shadow card of its own.
  // Nothing happens when it is engaged with another player or out of play, unless `anywhere`: then it attacks the actor from wherever it is in play, engaged with another player too ("Jailor Gornákh attacks that player", 904102:A:2).
  // `target: picked`: the picked enemy attacks in place of the source (a delayed effect of a shadow card, 307041:A:3).
  z.strictObject({ verb: z.literal("AttackActor"), anywhere: z.literal(true).optional(), target: z.literal("picked").optional(), ...when }),
  // A shadow effect: once the attack in progress ends, the source (the shadow card) is attached faceup to the defending character if this
  // attack dealt it damage ("If the defending character is damaged by this attack, attach Blade Tip to that character", 906209:A:2). An
  // undefended attack has no defending character. `card`, `to` and `dealt` are engine use: the instruction the shadow effect leaves for the
  // end of the attack names the shadow card and the defender, and asks the attack to keep the damage it dealt.
  z.strictObject({ verb: z.literal("AttachToDamagedDefender"), card: z.string().min(1).optional(), to: z.string().min(1).optional(), dealt: z.literal(true).optional(), ...when }),
  // A marker on a When Revealed record, which does nothing when it runs: a Response on a card with this trait cannot cancel the card's effects
  // ("This effect cannot be canceled by the Ring-bearer's effect", 906208:A:1; rr.cancel). Read by the response window (rules/windows/responses.ts).
  z.strictObject({ verb: z.literal("NotCanceledBy"), trait: z.string().min(1), ...when }),
  // Every copy of the card with this code in the encounter deck and its discard pile is set aside, facedown, out of play ("Setup: Set each copy
  // of Pale-green Tentacle aside, out of play", 906401:A:2).
  // `deckOnly`: the encounter deck alone is searched, not its discard pile ("search the encounter deck for The Cursed Sword", 905401:A:3).
  z.strictObject({ verb: z.literal("SetAsideFromDeck"), code: z.string().min(1), deckOnly: z.literal(true).optional(), ...when }),
  // One set-aside copy of the card with this code is put into play engaged with the actor ("each player puts 1 copy of Pale-green Tentacle into
  // play engaged with him", 906401:A:3; rr.engaged). Nothing happens with no copy set aside.
  z.strictObject({ verb: z.literal("EngageSetAside"), code: z.string().min(1), ...when }),
  // The enemy in the staging area with the lowest engagement cost becomes the picked card; the first player chooses among a tie
  // (rr.first-player). Nothing is picked when there is none ("engage the lowest engagement cost enemy in the staging area", 906407:A:2).
  z.strictObject({ verb: z.literal("PickLowestEngagement"), ...when }),
  // The player with the highest threat becomes the picked player; the first player chooses among a tie (rr.first-player). "The player with
  // the highest threat exhausts all heroes he controls. Then, attach this card to one of that player's heroes" (900106:A:1).
  z.strictObject({ verb: z.literal("PickHighestThreat"), ...when }),
  // The topmost card of the encounter discard pile of one of these printed types becomes the picked card ("The topmost enemy or location
  // card in the encounter discard pile", 900107:A:2). `trait`: it must have that Trait too ("The topmost Undead enemy in the encounter discard pile", 144026:A:2). Nothing is picked with none there.
  // A Shadow effect with it runs in a frame, which keeps the picked card for the instruction after it ("Return the topmost Undead enemy in the encounter discard pile to the staging area", 144026:A:3).
  verbFlags(z.strictObject({ verb: z.literal("PickDiscardTop"), types: z.array(z.enum(["enemy", "location", "treachery"])).min(1), trait: z.string().min(1).optional(), ...when }), { runsInFrame: true }),
  // A shadow effect: the topmost card of the encounter discard pile that has a Shadow effect is dealt to the attacking enemy as one more
  // shadow card, and resolves in this attack after the ones it has ("Deal and resolve the topmost Shadow effect in the encounter discard
  // pile for this attack", 900107:A:3; rr.step-6-4-2). Nothing happens with none there.
  // `trait`: the topmost card with this Trait that has a Shadow effect ("Deal the topmost Tantrum card in the encounter discard pile as a new shadow card for this attack, if able", 900909:A:2).
  z.strictObject({ verb: z.literal("DealShadowFromDiscard"), trait: z.string().min(1).optional(), ...when }),
  // The source enemy engages a player who is engaged with an enemy that matches `pick` ("Anduin Troll Spawn engages a player engaged with a
  // Hill Troll", 900203:A:2); the first player chooses among several (rr.first-player). Nothing happens when no player is, or when the source
  // is already engaged with one who is. `seat` is engine use: the player chosen.
  // `controls`: the player is one who controls a card in play that matches `pick` ("engages the player who controls Wilyador", 900603:A:2), whatever it is engaged with now: an enemy engaged with another player leaves that one.
  z.strictObject({ verb: z.literal("EngageSeatWith"), pick: pickSchema, controls: z.literal(true).optional(), ...when }),
  // The enemy with the most printed hit points in the victory display and the encounter discard pile becomes the picked card; the first player
  // chooses among a tie ("Search the victory display and encounter discard pile for the enemy with the most hit points", 900207:A:1). Nothing
  // is picked with no enemy there.
  z.strictObject({ verb: z.literal("PickMostHitPoints"), ...when }),
  // A shadow effect left for the end of the attack (inside AfterAttack, the source is the attacking enemy): the attack also resolves against
  // each other player, undefended ("resolve this attack against each player. (Attack is undefended against each player not engaged with this
  // enemy.)", 900208:A:2; ltp.undefended-attack): each of them chooses a hero they control, which takes the enemy's Attack as damage.
  z.strictObject({ verb: z.literal("AttackOthersUndefended"), ...when }),
  // Engine use, queued by AttackOthersUndefended: the picked hero takes `amount` as the combat damage of the attacking enemy, an undefended attack's (rr.step-6-4-3).
  z.strictObject({ verb: z.literal("StrikeUndefended"), amount: z.number().int().positive() }),
  // All damage is removed from every enemy in play; each player raises his threat by the damage removed from the enemies engaged with him.
  // The effect's X becomes the damage removed ("Remove all damage from all enemies. Then, each player raises his threat by the amount of damage
  // just removed from his engaged enemies. If no damage is removed by this effect", 900209:A:1).
  z.strictObject({ verb: z.literal("RemoveEnemyDamage"), ...when }),
  // All damage on the card `from` names moves to the card `to` names; damage that reaches its hit points destroys it ("Move all damage on
  // this enemy to the defending character", 900209:A:2). Nothing moves when either card is missing or out of play. With `amount`, at most that much damage moves ("move 1 damage from Arnor Ravaged to that character", 100158:A:2).
  z.strictObject({ verb: z.literal("MoveDamageTo"), from: cardRefSchema, to: cardRefSchema, amount: z.number().int().positive().optional(), ...when }),
  // Heard when a hero was taken prisoner at stage 1B (900301:A:2): more heroes are captured at random with the game's seed, from players who have
  // none captured, until the number captured is 1 with 1 or 2 players, 2 with 3 and 3 with 4. Each is facedown, "the prisoner", as the first
  // (src/rules/families/prisoner/index.ts). Nothing is announced for them.
  z.strictObject({ verb: z.literal("TakeMorePrisoners"), ...when }),
  // In the effect an attack leaves for its end: the hero the reference names, still in play, is turned facedown as a "prisoner" when this attack
  // dealt it damage ("Any hero damaged (but not defeated) by this attack is turned face down, as a "prisoner."", 900302:A:2). It keeps its
  // damage. `dealt` asks the attack to keep the damage it dealt (families/defense/excess.ts).
  z.strictObject({ verb: z.literal("TakeHeroPrisoner"), card: cardRefSchema, dealt: z.literal(true), ...when }),
  // The players return to an earlier stage, side B: the current quest card goes back to the quest deck and the quest card of stage `stage` (its
  // place in the quest deck, counting from 1) is the current quest again, with no progress ("return to stage 2B of the quest", 900302:A:2). Its
  // When Revealed effects do not resolve again.
  z.strictObject({ verb: z.literal("ReturnToStage"), stage: z.number().int().positive(), ...when }),
  // The card with this code is put into play engaged with the first player from wherever it is out of play: set aside, the encounter deck, its
  // discard pile or the victory display ("put the Nazgûl of Dol Guldur into play (from any out of play area), engaged with the first player",
  // 900307:A:1). Nothing happens when it is in play.
  z.strictObject({ verb: z.literal("EngageOutOfPlay"), code: z.string().min(1), ...when }),
  // 1 resource moves from the pool of each hero the actor controls that has one to the card the reference names ("move 1 resource token from
  // each of your heroes' resource pools to that location", 900308:A:3).
  z.strictObject({ verb: z.literal("MoveResourceFromHeroes"), to: cardRefSchema, ...when }),
  // Places `amount` resource tokens on the card the reference names, an encounter card: it is no hero's resource pool, so nothing collects it and
  // no `resourcesAdded` is announced ("Add 1 resource token to each Dol Guldur location in play", 900302:A:1; "place 1 resource token on
  // Dungeon Labyrinth for each player in the game", 900306:A:2). With `code` instead of `on`: the card in play with that code ("Place 2 resource tokens on Gollum", 02108:A:1); when none is in play the tokens go on a card in play that holds
  // `redirectResources` ("If Gollum is not in play, any resource tokens that would be placed on Gollum are placed here instead", 900802:A:2), else nowhere.
  z.strictObject({ verb: z.literal("PlaceResourceTokens"), amount: positiveAmountSchema, on: cardRefSchema.optional(), code: z.string().min(1).optional(), ...when }).refine((verb) => (verb.on == null) !== (verb.code == null), "PlaceResourceTokens names a card or a code, not both"),
  // Deals `amount` damage to the card the reference names (the answered event's subject by default) unless a card with the source's title has already dealt it damage this round ("deal 1 damage to that character if it has not been dealt damage by another copy of
  // Brambles and Thorns this round", 900704:A:1). When damage is dealt (the card's damage grew: a shield or cap that prevented it all leaves it undealt) the card is marked for the round by that title (the flag `damagedByTitle`), so each copy that resolves
  // afterwards finds it marked. Read by nightmare/damage-once.ts.
  z.strictObject({ verb: z.literal("DamageOncePerRound"), amount: z.number().int().positive(), target: cardRefSchema.optional(), ...when }),
  // "Each player must also discard allies he controls until the total printed cost of allies he controls is 6 or less" (901701:A:2): the actor chooses and discards one ally he controls at a time (a card with no printed cost counting 0) until the allies he controls cost `cost` or less in all.
  z.strictObject({ verb: z.literal("DiscardAlliesToCost"), cost: z.number().int().min(0), ...when }),
  // Setup: every copy of the cards with these codes in the encounter deck or set aside goes facedown into the pile's deck, which is shuffled ("Shuffle each copy of Captive Villager and Rearguard Ambusher into the Orc deck", 903811:A:2; mec108.orc-deck). A game with no such deck leaves them where they are.
  z.strictObject({ verb: z.literal("ShuffleEachIntoPile"), pile: pileNameSchema, codes: z.array(z.string().min(1)).min(1), ...when }),
  // A constant marker (read by the response window, rules/families/nightmare/uncancelable.ts): while the source is in play and its record holds, no Response cancels the card (`card`: the whole revealed card, faq.cancel-encounter-card), its When Revealed effects (`whenRevealed`, faq.cancel-encounter-effect)
  // or its Shadow effect (`shadow`), of an encounter card with this `trait` (any card with none) ("Weather cards cannot be canceled", 903815:A:2; "'when revealed' effects cannot be canceled", 903924:A:1). It does nothing when run.
  // The source's host readies after its controller discards the `readyDiscards` cards it holds from the top of his deck: the answer "pay" of the refresh phase's question (903925:A:2, families/attachments/ready.ts). With too few cards in the deck nothing happens. Any other ready of such a hero does nothing: the controller is never made to discard.
  z.strictObject({ verb: z.literal("ReadyAfterDiscard"), ...when }),
  z.strictObject({ verb: z.literal("Uncancelable"), trait: z.string().min(1).optional(), card: z.literal(true).optional(), whenRevealed: z.literal(true).optional(), shadow: z.literal(true).optional() }),
  // The enemy in play, in the staging area or engaged, with the highest current Defense becomes the picked card; the first player chooses among a tie (rr.first-player). Nothing is picked with no enemy in play ("the enemy in play with the highest Defense", 901901:A:2).
  z.strictObject({ verb: z.literal("PickHighestDefense"), ...when }),
  // All the progress tokens on the last picked card move to the source card ("Move all progress tokens from that enemy to Harbor Brute", 901903:A:1). Nothing moves with no progress there.
  z.strictObject({ verb: z.literal("MoveProgressToSelf"), ...when }),
  // The topmost enemy with the Trait in the encounter discard pile returns to play engaged with the actor, the player the event happened to, and is not revealed ("return the topmost Brigand enemy in the encounter discard pile to play, engaged with that player", 901904:A:1).
  // Nothing happens with none there.
  z.strictObject({ verb: z.literal("ReturnFromDiscardEngaged"), trait: z.string().min(1), ...when }),
  // A shadow effect: the damage this attack deals beyond the remaining hit points of the character it damages is assigned to a Ranger objective in play, the staging area included ("Excess damage ... must be assigned to a Ranger objective in play", 902006:A:2). The record picks the
  // objective first (the defending player chooses among those in play); with none picked the first found takes it. An undefended attack has no excess. Read as the damage is dealt, in families/defense/excess.ts.
  z.strictObject({ verb: z.literal("ExcessToRanger"), ...when }),
  // The source, a treachery being revealed, is dealt facedown as a shadow card to the enemy the effect picked last ("Deal Gollum's Rage to Gollum as a facedown shadow card, if able", 907008:A:2; "Deal Growing Stench to Shelob as a facedown shadow card", 907208:A:2): it leaves the
  // staging area for that enemy with no tokens and resolves its Shadow effect when the enemy attacks (rr.shadow-effects), so the revealed treachery is not discarded after its When Revealed effect. Nothing happens when no enemy in play is picked ("if able"): the card is discarded as any revealed treachery is. A card that has left the staging area already is not dealt.
  z.strictObject({ verb: z.literal("DealRevealedAsShadow"), ...when }),
  // Setup: `count` copies of the card with this code (the players in the game, `{ players: true }`) go from the encounter deck or the set-aside cards to the bottom of the named deck, facedown, one at a time as PutOnPileBottom does ("Place 1 Southron Warrior per player facedown under The Cross-roads",
  // 907101:A:2); fewer copies than that move what there are, and a game that dealt no such deck changes nothing. The shuffle that follows is the record's (ShufflePile).
  z.strictObject({ verb: z.literal("PutCopiesOnPileBottom"), pile: pileNameSchema, code: z.string().min(1), count: positiveAmountSchema, ...when }),
  // The extra Travel cost a card in play puts on traveling to a location with the Safe keyword ("As an additional cost to travel to a safe location, one player must engage Hoarwell River Serpent", 904203:A:1; "Giant Beetle makes an immediate attack against the engaged player", 904205:A:1; "each player must spend
  // 1 resource", 904207:A:1). A constant marker on the card (`cost`: `engage` the card from the staging area by a player the first player chooses, `attack` the player it is engaged with, `spend` `amount` resources from each player's heroes); the game builds the cost's steps from these markers
  // when the players travel (families/nightmare/safe-travel.ts, read by grantedTravel), each step carrying the card it is for (`cardId`, engine use). The verb does nothing when a record runs it.
  z.strictObject({ verb: z.literal("SafeTravelCost"), cost: z.enum(["engage", "attack", "spend"]), amount: z.number().int().positive().optional(), cardId: z.string().min(1).optional(), ...when }),
  // The actor discards cards from the top of the encounter deck until a location with the Safe keyword is discarded, takes it out of the discard pile and adds it to the staging area, guarded by the side quest that was newest in the staging area (the side quest a stage just revealed: "attach that location to the newly
  // revealed side quest, as a guarded objective", 904201:A:2); with no side quest in the staging area it is added unguarded. The deck is not refilled: with no safe location in it the effect stops at the empty deck.
  z.strictObject({ verb: z.literal("DiscardUntilSafeGuard"), ...when }),
  // The Angmar Awakened Nightmare decks (docs/scenarios/angmar-awakened/): the source card, or with `code` the card of that code among the attacker's shadow cards (a shadow effect's "if this attack destroys a character, attach Life Drain to Thaurdir", run once the attack ends with the attacker as source),
  // attaches faceup to the card in play with the printed title `name` (`to: named`, the staging area and the engaged enemies) or to the main quest card (`to: mainQuest`). The card's own order wins over "Cannot have attachments" (Thaurdir, docs/scenarios/angmar-awakened/deadmens-dike.md, reading 1; rr.attachment-cards). Nothing happens with no such host or card.
  z.strictObject({ verb: z.literal("AttachCard"), to: z.enum(["named", "mainQuest"]), name: z.string().min(1).optional(), code: z.string().min(1).optional(), ...when }),
  // Every shadow card dealt to the source enemy is dealt, facedown and in the same order, to the card the effect picked last, an enemy in play ("deal it each of the Necromancer of Carn Dûm's shadow cards", 904503:A:1). Nothing happens with no enemy picked.
  z.strictObject({ verb: z.literal("TransferShadows"), ...when }),
  // All damage is healed from each enemy in play, in the staging area or engaged, with this Trait ("heal all damage from each Undead enemy in play", 904306:A:2). A simple verb, so a shadow effect's AfterAttack can hold it.
  z.strictObject({ verb: z.literal("HealEnemies"), trait: z.string().min(1), ...when }),
  // A constant marker on a side quest ("When this quest is defeated, place it in the encounter discard pile", 904509:A:3): it goes to the encounter discard pile, with its attachments discarded and no progress, instead of the victory display. The marker does nothing when a record runs it.
  z.strictObject({ verb: z.literal("DiscardWhenDefeated") }),
  // The Hobbit decks (rules/families/nightmare/hobbit.ts). The progress of the quest stops for the rest of the phase, and the discards stage 2B owes stop at the card with this record ("When this card is discarded from the top of the encounter deck as a result of a quest card effect,
  // immediately stop making progress and end the quest phase", 905507:A:1): the card's Forced effect places `noQuestProgress` until the end of the phase (the progress the active location took stays), and the owed discards end at it (breaking/progress.ts payOwed).
  z.strictObject({ verb: z.literal("StopQuestProgress"), ...when }),
  // The Sack card attached to the picked character goes on top of the Sack deck, not shuffled into it ("return that Sack card to the top of the Sack deck", 905508:A:1); the effect's X becomes 1 when a Sack was returned, 0 with none attached.
  z.strictObject({ verb: z.literal("ReturnSackToTop"), ...when }),
  // The picked location of the staging area becomes an active location beside the one there, with no travel ("make it the active location. (If there was already an active location, there are now 2 active locations.)", 905607:A:1; faq.two-active-locations). It hears
  // `becameActive` as MakeActive does. With both slots taken it replaces the second.
  z.strictObject({ verb: z.literal("AddActiveLocation"), ...when }),
  // The source (a revealed treachery) attaches to Gollum, in the riddle area, engaged or in the staging area ("Attach We Hates It! to Gollum", 905708:A:1); with no Gollum in the game it stays where it is and is discarded as a revealed treachery is.
  z.strictObject({ verb: z.literal("AttachToGollum"), ...when }),
] as const;

const TRIGGERS = [
  // A card was discarded from the top of the encounter deck as a result of the progress a quest stage turns into discards (stage 2B of We Must Away, Ere Break of Day: "discard an equal number of cards", 905507:A:1). The event names the card as its subject; only that discard fires it, no other discard from the deck does (families/breaking/progress.ts payOwed).
  "questDiscarded",
  // A quest card became the current stage ("When stage 3A is revealed", 906101:A:2). The event names the stage as its subject, so a record with
  // no `subject` hears it from any card in play (the Nightmare setup card, zone `nightmare`); a `matches` condition on `subject` says which stage.
  "stageRevealed",
  // The "when revealed" effects of an encounter card were canceled (a cancel Response to a card just revealed, or to its When Revealed effect;
  // rr.cancel). About no card: every card in play hears it ("After a 'when revealed' effect is canceled", 906304:A:1, 906406:A:1).
  "whenRevealedCanceled",
  // The Shadow effect of the card dealt to an attacking enemy was canceled (a cancel Response to "the shadow effect has just triggered", rr.cancel). About no card: every card in play hears it ("After an encounter card effect is canceled", 906706:A:1).
  "shadowCanceled",
  // A Forced effect of an encounter card was canceled (the paid cancel of its own record, 141077:A:2). About no card ("After an encounter card effect is canceled", 906706:A:1).
  "forcedCanceled",
  // Setup is under way: a Forced effect of the Nightmare setup card that says "During setup" resolves once the piles are dealt and the
  // quest's own Setup is placed, before the first round ("Forced: During setup, each player reveals 1 card from the encounter deck",
  // 900101:A:2; rr.setup: card effects triggered during Setup are fully resolved). Only the setup card in zone `nightmare` hears it.
  "duringSetup",
] as const;

const FLAGS = [
  // On "table": no player may commit more than this many characters to a Hide test ("players cannot commit more than 2 characters to a Hide
  // test", 906106:A:1). The smallest amount held applies. Read by hideCommitReason (rules/quest/hide.ts) through families/nightmare.ts.
  "hideCommitLimit",
  // On a card: it is immune to player card effects while the flag holds ("While Bill Ferny is in the staging area, he gains: Immune to player
  // card effects", 906201:A:2; mec109.immune-to-player-card-effects). Read with the printed keyword (rules/core/keyword-flags.ts playerCardEffectCanChoose).
  "immuneToPlayerCards",
  // On a card: it cannot ready, by a card effect or in the refresh phase, while the flag holds ("your cards cannot ready for the remainder
  // of the round", 900103:A:1). Read wherever a card readies (player-verbs.ts readyCard, refresh.ts, effect-verbs.ts ReadyHero).
  "cannotReady",
  // On "table": an empty encounter deck is refilled at once, at any time, by shuffling the encounter discard pile into it ("If the encounter
  // deck is empty (at any time), shuffle the encounter discard pile back into the encounter deck", 900201:A:3; rr.running-out-of-cards
  // otherwise does so only in the quest phase). Read by verbs.ts resetEncounterDeck, the settle loop and the shadow deal.
  "encounterRefill",
  // On "seat:N": that player cannot attack, or damage by his card effects, an enemy whose title is not the title of the modifier's source ("If
  // you are engaged with this enemy, you cannot attack or deal damage (through effects) to enemies with a title other than Marshland
  // Outlaws", 900202:A:1). Read by combat.ts canAttack and the DamageCard verb (families/nightmare/guards.ts).
  "attackOnlyTitle",
  // On a card, until the end of the round: a card with the modifier's source's title dealt it damage this round (DamageOncePerRound, 900704:A:1).
  "damagedByTitle",
  // On "table": archery damage assigned to a character goes on that character until it is destroyed or no damage is left: one character takes the assignment, the points over its hit points are assigned again ("you must continue assigning archery damage to that
  // character until that character is destroyed or there is no more archery damage to assign", 902005:A:2). Read by legal.ts distributeReason and south/damage.ts through families/nightmare/heirs.ts.
  "archeryFocus",
  // On "table": the Battleground locations in play are recipients of archery damage beside the characters ("Damage from each round's archery total may be assigned to Battleground locations, as well as characters", 902102:A:2). Read by combat.ts archeryRecipients.
  "archeryToBattleground",
  // On an attacking enemy until the end of the attack: all the combat damage of the attack goes to the card in play that holds `takesChosenDamage`, whoever it was assigned to ("Damage dealt by Orc Saboteur's attacks must be assigned to a Battleground location in play, if able", 902103:A:1).
  // On the card the defending player chose: it takes that damage. Read by defense/damage.ts damageGoesTo through families/nightmare/heirs.ts.
  "damageToChosen",
  "takesChosenDamage",
  // On an enemy: it has Regenerate X for the amount held, besides the printed keyword ("Attached enemy gets +1 Attack and gains Regenerate 4", 906507:A:1; dwd.regenerate). Read by regenerateEnemies (rules/families/encounter/regenerate.ts). An enemy that loses all keywords loses it too.
  "regenerate",
  // On "table": a hero lying in a discard pile cannot leave it, by any effect ("Each hero in each player's discard pile cannot leave the discard pile", 906501:A:2). Read by the pick filter and ShuffleDiscardIntoDeck (rules/families/nightmare/pick.ts).
  "heroesDiscardLocked",
  // On a location: when it leaves its seat's active slot (separate stages) the card notes that seat (`CardInstance.leftArea`, core/zones.ts leaveActive), for MoveToLeftArea of an explored location ("add it to the staging area to the left", 906604:A:2).
  "remembersArea",
  // On "seat:N": that player cannot attack an enemy titled Thaurdir ("While you are engaged with Apostate of Angmar, you cannot attack Thaurdir", 904307:A:1). Read by combat.ts canAttack (families/nightmare/guards.ts); effects still reach Thaurdir.
  "cannotAttackThaurdir",
  // On "table": a player card effect cannot choose an enemy for the shadow card it holds, or discard that shadow card ("Shadow cards are immune to player card effects", 904410:A:2). A Cancel of the shadow effect still works: it answers the effect, not the card (rr.immune). Read by the pick filter `hasShadow` and DiscardShadow (families/nightmare/guards.ts).
  "shadowCardsImmune",
  // On an attacking enemy until the end of the phase: +1 Attack (`attackPerReanimated`) or +1 Defense (`defensePerReanimated`), the amount held, for each Reanimated Dead engaged with the player it attacks, counted whenever the stat is read ("until the end of the phase, attacking enemy gets +1 Attack and +1 Defense for each Reanimated Dead engaged with you", 904505:A:2; rr.lasting-effects). Read by modifiedStat (families/nightmare/guards.ts).
  "attackPerReanimated",
  "defensePerReanimated",
  // On "table": Captain Sahír attacks each player in turn order, not the first player alone, when stage 2A flips him ("makes an immediate attack against each player in turn order, instead of only the first player", 905201:A:3). Read by FlipEliteAndAttack (families/grapple/cards.ts).
  "attacksEachPlayer",
  // On an enemy: for each point of the combat damage its attack deals beyond the remaining hit points of the character it damages, the defending player discards 1 resource from one of their objective-allies or heroes' pools ("For each point of excess damage dealt by Undersea Cave Troll ... discard 1 resource", 905208:A:1). Read as the damage is dealt, in families/defense/excess.ts.
  "excessDiscardsResources",
  // On "table", until the end of the phase: no more than this much progress, less 1, may be placed on Underwater locations in all ("No more than X progress may be placed on Underwater locations this phase", 905211:A:1; the 1 keeps a limit of 0 held), and the progress placed on them this phase
  // (engine use). Read by progressRoom and notePlaced (families/south/locations.ts).
  "underwaterProgressLimit",
  "underwaterProgressPlaced",
  // On "table": a search that adds a card to the staging area during Setup takes one of the cards found at random, nobody is asked ("When choosing a Dol Amroth objective to put into play during setup, players must choose randomly among all 6 Dol Amroth objectives", 905301:A:2).
  // Read by targeted (rules/interpret/effect-targeted.ts) for a SearchMove in a Setup frame.
  "setupSearchRandom",
  // On an enemy: it cannot be attached to an objective as its guard ("Raider Flagship cannot guard objectives", 905301:A:3). Read by AttachGuard and by the guard filters of a pick (families/objectives/guard.ts, pick.ts).
  "cannotGuard",
  // On "table": only Ship objectives take archery damage while one is in play, and what they cannot take is lost ("damage from the archery keyword must be applied to Ship objectives", 905306:A:1). Read by archeryRecipients (rules/combat/archery.ts).
  "archeryToShips",
  // On "table": the first X progress that would be placed on the current quest each round is cancelled ("cancel the first X progress that would be placed on the current quest each round, where X is the highest number of resources on a Raider enemy in play", 905405:A:1); the holders'
  // amounts add, read live, and `questProgressCancelled` is the progress cancelled this round (engine use). Read by putOnStage (rules/quest/quest.ts, families/sea/bridge.ts).
  "questProgressCancel",
  "questProgressCancelled",
  // On an enemy: for the excess of the combat damage its attack deals (damage beyond the remaining hit points of the character it damages), that many resources are placed on it once the attack ends, at most once each round ("After Captain Sahír attacks and deals excess damage, assign that
  // excess damage to Captain Sahír as resources. (Limit once per round.)", 905407:A:2). `excessResourcesGiven` is the round's use (engine use). Read as the damage is dealt, in families/defense/excess.ts.
  "excessToResources",
  "excessResourcesGiven",
  // On a card in play: no player card effect can discard it ("Cannot be discarded by player card effects", 905407:A:1). Read by the Discard verb and the discard picks (rules/interpret/verbs.ts, families/wilderland/pick.ts).
  "cannotBeDiscardedByPlayer",
  // On an enemy: its attacks are considered undefended while the flag holds, no defender can be declared ("While Corsair Loyalist has 4 or more resources on it, its attacks are considered to be undefended", 905403:A:1). Read by flightDefenseBarred (families/attack/flight.ts).
  "attacksUndefended",
  // On a hero, while its attachment is in play: each time the hero would ready, its controller discards this many cards from the top of his deck, or it does not ready ("Forced: When attached hero would ready, it does not ready unless attached hero's controller discards a card from the top of his deck", 903925:A:2). Refresh: the controller is asked (families/attachments/ready.ts, with `doesNotReady`); the refresh phase asks him and only a yes pays; a card effect that would ready it does nothing, never discarding for him, and with too few cards in the deck the hero stays exhausted (families/nightmare/ready-discard.ts, read by readyCard).
  "readyDiscards",
  // On an enemy: each point of the combat damage its attack deals beyond the remaining hit points of the character it damages makes the defending player discard 1 card from the top of his deck once the attack ends ("For each excess point of combat damage dealt by Undead Horde ... you must discard 1 card from the top of your deck", 903920:A:2; families/defense/excess.ts).
  "excessDiscards",
  // On a Nightmare setup card, while it holds: each instruction that removes progress from a quest stage places 1 progress on this card instead ("When the players are instructed to remove any amount of progress from a quest stage, place 1 progress here instead", 906001:A:2). Read by rules/families/nightmare/progress-redirect.ts.
  "progressRemovalToSelf",
  // On "table": the Time objective cannot flip to Daybreak ("The Time objective cannot flip to Daybreak" while Make a Stand is in play, 904007:A:1). Read by flipTimeObjective (rules/families/angmar/day-night.ts).
  "cannotFlipToDaybreak",
  // On "table": the cards in each player's discard pile cannot leave it, by any effect ("cards in each player's discard pile cannot leave that discard pile", 904204:A:2). Unlike the Dike's `discardLocked` (player card effects only) it bars every effect. Read with `heroesDiscardLocked` (rules/families/nightmare/pick.ts).
  "allDiscardsLocked",
  // On "table": the most a ChooseX may name while the card whose effect asks it is the current quest stage, the smallest amount held ("When resolving the 'when revealed' effect of stage 3B, no more than X resources may be spent from Bilbo Baggins's resource pool", 905601:A:2).
  // Read by chooseX (families/costs/verbs.ts) through families/nightmare/hobbit.ts.
  "chooseXCap",
  // On "table": no player may commit more than this many characters to the quest, the smallest amount held ("each player cannot commit more than 3 characters to the quest", 905602:A:1). Read by commitLimitReason (families/play/commit-limit.ts) and CommitToQuest through families/nightmare/hobbit.ts.
  "commitCharacterLimit",
  // On an enemy, held by a constant record of its own card (905502:A:2, "If A Murder of Crows would be destroyed, shuffle it back into the encounter deck instead"): it is never destroyed; it heals and shuffles into the encounter deck (core/destroy.ts, families/nightmare/shuffle-back.ts).
  "shufflesInsteadOfDestroyed",
  // On "table": the choice "may advance to stage 3" of The Burglar's Turn (stage 2B) is not offered ("the players cannot advance to stage 3", 905901:A:2). Read by that choice's `requires` (132072:forced:1), as a `flag` condition.
  "cannotAdvanceToStage3",
  // On "table" until the end of the round: no progress is placed on the current quest, whichever card it is as it changes (a side quest too), and the active location takes none of that progress first ("no progress can be placed on the current quest this round", 906007:A:1; faq.lasting-effects). Read by placeQuestProgress and putOnStage (rules/quest/quest.ts).
  "noProgressOnCurrentQuest",
  // On an enemy, held by a constant record of a card whose Forced effect hears an enemy leave play ("If ... all remaining enemies have the printed Rat trait, discard Brown Water Rats from play", 900204:A:2): its leaving play, from the staging area or
  // an engaged row and by any exit, is announced as `leftPlay` (core/zones.ts).
  "leavingAnnounced",
] as const;

export const manifest = { name: "nightmare", verbs: VERBS, triggers: TRIGGERS, flags: FLAGS } as const satisfies CatalogFamily;
