// Rules: rr.in-play-and-out-of-play, rr.lasting-effects (data/rules/entries.json). That a lasting effect on a card ends when the card leaves play is a reading no span states: docs/brief.md, Core round (`recommended`).
import type { ModifierStat } from "../../catalog/boundary.ts";
import type { ScenarioState } from "./state.ts";

// Two kinds of modifier name a card. A lasting EFFECT of an ability ("cannot ready", "+2 Attack", "gains Ambush") is one the card's time in play
// held: it ends with it. A MARK is what the engine remembers about the round or the game under the card's id: it is no effect of any card, and a
// rule of the round reads it after the card has left play, so it stays until its own `until` ends it.
// The creating path decides. The verbs of an effect record (ModifyStat, SetStatUntil, ModifyStatVersus) always make effects, whatever stat the record
// names (lasting.test.ts checks that no record names a mark). Engine code makes a mark under a name of the first group below and an effect under a
// name of the second. A name the engine makes that is in neither group fails lasting.test.ts when its scan finds it, so a new flag is classified when it is added. A name the scan misses (lasting.test.ts lists the files it does not read) is in neither group and ENDS with the card: right for an effect, wrong for a mark, so a rule that reads a flag after the card left play puts it in ENGINE_MARKS.

// Marks kept when the holder leaves play. Each says which rule or card reads it, and when.
export const ENGINE_MARKS: ReadonlySet<ModifierStat> = new Set<ModifierStat>([
  // The Mirror of Galadriel (families/alep-standalone/mirror/locations.ts): the mark on an explored location that Fall Back! reads after the location left play (505054:A:2, once per location in a phase).
  "fellBackUsed",
  // The Fell Summer shared sets (families/fellsummer/shared/cards.ts): the location an enemy holds facedown (307047:A:2), read when the enemy has left play. Its holder is a name of its own, no card's id.
  "sharedFacedownGuard",
  // The player objectives are in play (families/player-objectives/place.ts): held by the table, so no card leaving play meets it.
  "objectivesPlaced",
  // Tower of Orthanc (families/player-objectives/shield.ts): the shield on the card whose Doomed was triggered, and the Doomed X waiting for the question. The family sweep removes each once the card's ability has resolved.
  "towerShield",
  "doomedPending",
  // The text of a card The Last Alliance widened (families/alliance/): kept as the card moves between the zones its player sees, until the end of the round or a shuffle into a deck.
  "allianceWiden",
  // A hero gained resources from a player card this round (`resourceGained`, eorl/havens/gains.ts): Salvaged Supplies reads it at the end of the refresh phase, also for a hero that has since left play.
  "resourceGained",
  // A seat's token moved to another cave this round (`movedThisRound`, eorl/caves/move.ts): set on the seat, read at the end of the round by the Forgotten Shades, Small Stream and Alluring Paths.
  "movedThisRound",
  // The Key a stage 2A marked as the current trial's (08036:A:1, `trialKey`): the Key lies on a Guardian or Barrow, and is read after its host leaves play and the Key goes back to the staging area.
  "trialKey",
  // "The first treachery revealed each round" (19137:B:1, families/wilderland/rounds.ts) and the Mount Doom condition `firstTreachery` read the mark on a treachery that is already in the discard pile.
  "firstTreachery",
  "treacheryRevealed",
  "firstTreacheryNoted",
  // "An enemy that engaged you this round" (142026:A:3 pick filter) and the seat check of `engagedThisRound`: the enemy may be destroyed before the check.
  "engagedThisRound",
  "engagedThisPhase",
  "optionalEngagements",
  // Umbar Assassin (Pelargir asks) reads it on the enemy after the engagement. Kept: nothing shows that it must end.
  "engagedOptionally",
  // A card that "cannot be canceled" (Dark Bats, The Wizard's Quest): read when it is revealed, from a deck or a discard pile.
  "revealUncancelable",
  // The Pelargir condition `firstEnemy` reads it for the subject of an event after the enemy was revealed.
  "firstEnemy",
  "firstEnemyNoted",
  // "Raise your threat by the destroyed character's Willpower" (10107:A:2): the Willpower of a character as it was in play, read after it was destroyed.
  "lastWillpower",
  // Aflame: how many attackers have attacked an enemy this round (families/aflame/attack.ts); a count of the round, not an effect.
  "attackersThisRound",
  // Progress counted this round or phase (the south location cap, the sponge, Angmar `progressPlacedHere`, the quest totals): counts, not effects.
  "progressPlaced",
  "progressPlacedShared",
  "progressPlacedHere",
  "sideQuestProgressPlaced",
  "questProgressCancelled",
  "underwaterProgressPlaced",
  "questProgressPlaced",
  "stageProgressPlaced",
  "questProgressPhase",
  "trackQuestPlaced",
  "spongeTaken",
  // Nightmare "once each round" damage by a card title (families/nightmare/damage-once.ts): a count of the round.
  "damagedByTitle",
  // What the round revealed, noted once each: a location, an enemy, an Ambush enemy, a trait, the first card.
  "locationRevealed",
  "enemyRevealed",
  "ambushEnemyRevealed",
  "traitRevealed",
  "firstRevealedSeen",
  // Notes of the phase or the round on the table or a seat: the quest total, the ready question, the first progress, the early attack, the end of the phase, the hand plays.
  "questTotalAnnounced",
  "readyAsked",
  "progressFirst",
  "attackedFirst",
  "phaseEnds",
  "handPlays",
  // The seat that controls a location (families/pelargir/location-control.ts): the settle sweep reads it once the location is in no play area, to announce controlLost for the seat (06103:A:2).
  "controlSeat",
  // The quest card being attempted. Kept when unsure: the Angmar and night-quest families clear it themselves.
  "currentQuest",
  // The steeds a card holds (Fire on the Eastemnet, families/eorl/steeds.ts): read after the holder left play, until the settle sweep moves them to Wild or Captured Steeds.
  "steeds",
]);

// Effects of an ability that engine code makes under a name of its own. Each ends when its holder leaves play; one held by the table or a seat is no
// card's, so this step never meets it.
export const ENGINE_MADE_EFFECTS: ReadonlySet<ModifierStat> = new Set<ModifierStat>([
  // The Mirror of Galadriel (families/alep-standalone/mirror/locations.ts, rules/core/engaged.ts): the seat an enemy is considered engaged with until the end of the round (506073:A:1) ends with the enemy.
  "engagedWithSeat",
  // The Fell Summer shared sets (families/fellsummer/shared/cards.ts): a facedown card in play that waits to be a shadow card; one that leaves play waits no more.
  "sharedHeldShadow",
  // The Brandywine Pursuit (families/fellsummer/brandywine/): the table's note that an active location was explored this round, and the Raft an attacking enemy is charged to, read as damage is dealt to it; both lapse with the round.
  "brandywineActiveExplored",
  "brandywineDamageCostsRaft",
  // Pies for the Party (families/fellsummer/pies/combat.ts): the attacking enemy whose damage a Food token has replaced; it lapses with the attack.
  "piesFoodPaid",
  // Strange News in Bree (families/fellsummer/bree/orc-eyes.ts): the ally an attack turns if the damage destroys it; it ends with the attack, or with the ally.
  "breeTurnsWhenDestroyed",
  // Strange News in Bree (families/fellsummer/): the attribute tokens a card holds (tokens.ts, beside the +1 modifier each gives) end with the card, and the seat's cut of the threat a failed quest raises (quest-threat.ts) lapses with the round.
  "tokenWillpower",
  "tokenAttack",
  "tokenDefense",
  "questThreatCut",
  // The plays a seat has made of a DiscardPlayGrant this round (families/fellsummer/discard.ts): held by the seat, it lapses with the round.
  "discardGrantPlays",
  // A seat opted in to a player objective (families/player-objectives/opt-in.ts): held on the objective, it ends with the card.
  "optedIn",
  // The Nine are Abroad (families/alep-standalone/regions/round.ts): the note on an enemy that was on the current region this round, which ends with the enemy, and the note on the table that the free move of the round is used; both lapse with the round.
  "regionMet",
  "regionMoved",
  // Mustering of the Rohirrim (families/eorl/massing/half-allies.ts): the note of how many allies are still to choose, held by the acting seat (`seat:N`, source "table"), so no card's leaving play meets it; it lapses when the effect is done.
  "halfAlliesLeft",
  // Blood in the Isen (families/eorl/isen/chaos.ts): the note on a Dunland enemy that Chaos and Confusion has made repeat its engaged Forced effect this phase; it lapses with the phase.
  "chaosRepeated",
  // The Aldburg Plot (families/eorl/clue-flip.ts): the note on a Clue that has just flipped, kept until the settle sweep resolves its When Revealed effects.
  "clueRevealed",
  // The Aldburg Plot's Widfast (families/eorl/travel-second.ts): the note on the location a Travel Action is about to travel to, read by the same resolution; it lapses with the phase.
  "travelsSecond",
  // The Battle for the Beacon (families/eorl/engage.ts): the table's note that the next enemy engaged this round is marked (Surprise Attack, 300037:A:2); held by the table, so no card's leaving play meets it, and it lapses with the round.
  "nextEngagedMarked",
  // The Horse Lord's Ire (families/eorl/mount-held.ts): the seat that holds a Mount objective, kept on the Mount by the settle sweep so it can announce `mountLost`; it ends with the Mount, which leaves the game with the mark.
  "mountHeldBy",
  // Fire on the Eastemnet (families/eorl/steeds-sweep.ts): the notes of the settle sweep on a card that holds steeds or on an enemy that took its steed; each ends with the card, so a card that enters play again is read as new.
  "steedsPlaced",
  "steedTaken",
  "steedDue",
  // Danger in Dorwinion (families/mordor): the damage bar on the first player's engaged enemies this round, a seat's note that it raised its threat this round, and the mark that keeps a dealt shadow card faceup on Black Númenórean. Each is read while it lasts and ends with its holder or its round.
  "noDamageToEngaged",
  "raisedThreat",
  "keptShadow",
  // Challenge of the Wainriders (families/mordor/race.ts): the table's note of the last racing test's outcome, read by the failure effect and FinishRaceStage of the same record.
  "racePassed",
  "raceFailed",
  // The players a per-player Time X counted when its counters were put on the stage (families/angmar/time.ts); the dial reads it while the stage is in play.
  "timePlayers",
  // A location in the staging area that cannot leave it and was explored in place (core/destroy.ts): it ends with the card, so the sweep does not explore it again.
  "exploredHeld",
  // Stats and bars put on a card for an effect: PreventAttacks, a Shadow card's bonus, StrikeBack, a threat lowered, an Ambush gained, a quest with Attack, a cost probe.
  "attack",
  "defense",
  "threat",
  "engagementCost",
  "cannotAttack",
  "cannotQuest",
  "questsWithAttack",
  "gainsAmbush",
  // Text, keywords and traits an effect gives or takes away.
  "blankText",
  "losesKeywords",
  "traitGained",
  // The Shire's Reckoning (families/shire/event.ts): an attached Song event counts as a Song attachment while it stays attached.
  "countsAsSong",
  "immuneToPlayerCards",
  // A bar on engagement checks or on engaging one seat (families/quest/index.ts).
  "noChecksAgainst",
  "cannotEngageSeat",
  // Ill Tidings (07023:A:1, DrawSelfIntoHand in families/ring-maker/hand.ts) holds the card in a living player's hand; nothing reads it once the card has left the hand.
  "cannotLeaveHand",
  // An ally guarded in the staging area (an effect of the guard, until the ally rejoins play): every reader (sweep, pick, moves, zones) reads it while the ally is in the staging area, before it leaves.
  "guardedAlly",
  // A Captive a Camp guards (AttachRandomCaptives): the Camp's explored Forced effect frees it from that Camp, read while the Captive is in the staging area (families/mordor/camps.ts).
  "campCaptive",
  // Effects held by the table or a seat.
  "moreStagingThreat",
  "noQuestThreat",
  "skipQuestPhase",
  "doomedReduction",
  "revealDoomed",
  "engagedThreatSeat",
  // What WatchReveals (families/encounter) makes: held by the table, so no card ends it.
  "watchThreatZero",
  "watchDamage",
  "watchDiscard",
  "watchReadyHost",
  // The round the main quest card came into play, noted by the haradrim settle hook (families/haradrim/stage.ts): held by the table, source the stage; it lapses with the stage.
  "stageEntered",
  // "If a location was explored this round" (17017:A:2, families/haradrim/explored.ts): the note is made when the location leaves play and read by an enemy's Shadow card later in the round.
  "exploredThisRound",
  // The temperature of the heat tracker (families/haradrim/heat.ts): held by the table for the rest of the game, replaced by each verb.
  "temperature",
  // The first treachery Dark Pathway gave surge this phase (903306:A:1, families/ring-maker/nightmare-bars.ts): held by the table until the end of the phase.
  "pathwayNoted",
]);

// A modifier a record's verb made ends; so does one whose stat is in neither list; a mark of the engine stays; so does every constant effect's modifier (`origin`, rebuilt from the effect list)
// and every one whose holder is not this card (a player, a seat, the table or a class of cards). A modifier put on a card out of play (a cost change in
// a hand) is made after the card has left, so this step never sees it.
export function endLastingOn(state: ScenarioState, id: string): ScenarioState {
  const kept = state.modifiers.filter((modifier) => modifier.instanceId !== id || modifier.origin !== undefined || ENGINE_MARKS.has(modifier.stat));
  return kept.length === state.modifiers.length ? state : { ...state, modifiers: kept };
}
