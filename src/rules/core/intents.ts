import type { Cause } from "./cause.ts";

export type EngineStep =
  | { kind: "push"; frame: string; cardId: string | null; peril: boolean }
  | { kind: "pop"; frame: string; cardId: string | null; peril: boolean }
  | { kind: "draw"; seat: number; cardId: string; cause: Cause }
  | { kind: "gainResource"; seat: number; heroId: string; cause: Cause }
  | { kind: "damage"; targetId: string; amount: number; cause: Cause }
  | { kind: "threat"; seat: number; amount: number; cause: Cause }
  // The Ring-bearer's life went down by -`amount` (mec109.ringbearers-life).
  | { kind: "life"; amount: number; cause: Cause }
  // `seat`: the player whose card effect placed it, stamped only in a game with a card that hears who placed progress (`eventSeat`, 19102:A:2).
  | { kind: "progress"; targetId: string; amount: number; cause: Cause; seat?: number }
  // `under`: an Aflame location placed facedown underneath The Havens Burn (dcce.aflame): out of play and hidden, so no line names it.
  // `asEnemy`: a location that is also an enemy left as a destroyed enemy (damage or a destroy effect), not only explored by progress (307081:A:1).
  | { kind: "destroy"; targetId: string; under?: true; asEnemy?: true }
  | { kind: "eliminate"; seat: number }
  | { kind: "reveal"; seat: number; cardId: string; cause: Cause }
  // A search of the seat's deck (rr.search; families/deck/search.ts). `top`: the X of "the top X cards", absent for the whole deck. `seen`: the cards searched, top first; only that seat may read their names. `wanted`: what a search that found nothing looked for, when the filter can be named. `offered`: `taken` holds the cards found, each chosen or left afterwards.
  // A search of a deck waits for an answer and has shown the deck: Undo cannot take it back; the table tells nothing of it.
  | { kind: "searching"; seat: number; sourceId: string | null; cause: Cause }
  | { kind: "search"; seat: number; sourceId: string | null; top?: number; seen: readonly string[]; taken: readonly string[]; matched: boolean; wanted?: { traits: readonly string[]; type?: string }; offered?: true; cause: Cause }
  // `boarding`: the ship-enemy whose Boarding keyword revealed this enemy from the Corsair deck (dcce.boarding); absent on every other engagement.
  | { kind: "engage"; seat: number; enemyId: string; boarding?: string }
  // An engaged enemy went back to the staging area by an effect (a shadow card, a location, an ability): `cause` is the effect that returned it.
  | { kind: "returnToStaging"; enemyId: string; cause: Cause }
  | { kind: "commit"; cardId: string }
  | { kind: "hideCommit"; cardId: string }
  | { kind: "fortitudeCommit"; cardId: string }
  | { kind: "escapeCommit"; cardId: string }
  // `seat`: the player who made the test, null for a party test (every player commits to it). `stat`: what the committed characters counted, left out for Willpower.
  | { kind: "escapeTest"; seat: number | null; dealtIds: readonly string[]; committed: number; escape: number; success: boolean; stat?: "attack" | "defense" }
  // The locate test (dwd.locate-test): `handIds` the cards the tester discarded from his hand, `dealtIds` the encounter cards each discarded, in order; the last one passed it when `success`.
  | { kind: "locateTest"; seat: number; handIds: readonly string[]; dealtIds: readonly string[]; success: boolean }
  // A burgle attempt (hob.burgle): `dealtIds` the encounter cards step 1 discarded, the last one the card with the burgle effect; `revealedId` the card step 2 revealed (null with an empty deck); `discardedIds` the hand cards step 3 discarded; the attempt succeeded when `success`.
  | { kind: "burgle"; seat: number; dealtIds: readonly string[]; revealedId: string | null; discardedIds: readonly string[]; success: boolean }
  | { kind: "fortitudeTest"; seat: number; discardedIds: readonly string[]; willpower: number; eyes: number; success: boolean }
  // A racing X test (vom.racing-x-tests): `characterId` the character exhausted (null with none, X 0), `x` his stat, `discardedIds` the encounter cards discarded, `marked` those that show the wanted result (a WILD counts), `needed` the results the test required.
  | { kind: "raceTest"; seat: number; characterId: string | null; stat: "willpower" | "attack" | "defense"; result: "straight" | "turn"; x: number; discardedIds: readonly string[]; marked: number; needed: number; success: boolean }
  | { kind: "hideTest"; cardId: string; discardedIds: readonly string[]; willpower: number; threat: number; success: boolean }
  // `stormcaller`: the Stormcaller's quest stage advanced (dcce.stormcallers-area-stages), not the players' quest.
  // `random`: a stage chosen at random by a record that announces it (`announce`, The Crossings of Poros): the stages it was chosen among (the ones the quest deck still held) and the card line that named the draw.
  | { kind: "advance"; cardId: string; stormcaller?: true; random?: { from: readonly string[]; cause: Cause } }
  // A stage left the quest by a record that announces it (`announce`): removed from the game (RemoveStage) or set aside (SetStagesAside). `cause` is its line.
  | { kind: "stageLeaves"; cardId: string; how: "removed" | "setAside"; cause: Cause }
  // A card whose control follows the first player token (ControlledBy `announce`) passed to the seat that holds the token now.
  | { kind: "controlPasses"; cardId: string; seat: number; cause: Cause }
  // The numbers quest resolution compared (rr.step-3-4): committed willpower against the threat in staging. It reports what
  // the engine read; the threat or progress that followed is its own step.
  | { kind: "quest"; willpower: number; threat: number; cause: Cause }
  // A players' attack names the characters declared as attackers (`attackerIds`, rr.step-6-8b), which the table's spotlight shows.
  | { kind: "attack"; side: "enemy" | "player"; seat: number; enemyId: string; attackerIds?: readonly string[] }
  // The numbers an attack's combat damage came from (rr.step-6-4-3, rr.step-6-8-3): the attack strength against the defense
  // of the card it hits (0 for the hero an undefended attack hits, `undefended`). The damage placed is the `damage` step
  // after it.
  | { kind: "strike"; side: "enemy" | "player"; enemyId: string; targetId: string; attack: number; defense: number; undefended: boolean; cause: Cause }
  // `by`: the card whose effect canceled a revealed card (Trapped Inside a Barrow, 148004:B:1); absent when a player canceled an effect.
  | { kind: "cancel"; cardId: string; by?: string }
  // An enemy attached itself facedown to a location in the staging area (dcce.grapple): the enemy is not named, it is facedown now.
  | { kind: "grapple"; enemyId: string; locationId: string }
  // A random set-aside card was attached to a host in play (a Capture objective on a Wild Mûmak, 17027:A:1): `seat` is the player the host is engaged with, null while it is in the staging area.
  | { kind: "attachDrawn"; cardId: string; hostId: string; seat: number | null }
  // A hero claimed an objective that announces its claim (the flag `announcesClaim`, The Black Serpent's Harad objectives): the objective lies attached to the hero, controlled by `seat`.
  | { kind: "claim"; cardId: string; heroId: string; seat: number }
  // A character was attached to an encounter card as a Captive (`captured`), a Captive was freed by its host leaving play (`rescued`: `seat` is the owner who takes control of it, null when the owner has left the game and it went to its discard pile) or Abaan, who has no owner, was freed (`free`: `seat` is the first player who gains him) in a game whose table holds `announcesCaptives` (The Dungeons of Cirith Gurat); `hostId` is the encounter card. In The Land of Sorrow a Camp's Captive is freed the same way (`free`, `hostId` the Camp), and a Warden comes out from under its Camp (`released`: `cardId` the Warden, `hostId` the Camp, `seat` null).
  | { kind: "captive"; event: "captured" | "rescued" | "free" | "released"; cardId: string; hostId: string; seat: number | null }
  // A grappled enemy came out from under its location, faceup, into the staging area (dcce.grapple): named, it was seen faceup when it was revealed.
  | { kind: "detach"; enemyId: string; locationId: string }
  // A Stormcaller Elite card turned to its objective ally side and a player took it (dcce.stormcaller-elite); the card is the same instance.
  | { kind: "flip"; cardId: string; seat: number }
  // The cards of an encounter set left the game (RemoveEncounterSet), or the set-aside cards of one were shuffled into the encounter deck (ShuffleSetAsideSet): how many (dcce.stormcaller-and-the-thing).
  | { kind: "removeSet"; set: string; count: number }
  | { kind: "shuffleSet"; set: string; count: number }
  | { kind: "resetEncounterDeck"; count: number; cause: Cause }
  // A named deck with a discard pile of its own ran out and the discard pile was shuffled back into it (the Corsair, Evil Creatures, Balrog and Smaug decks): `deck` is the deck's zone, `count` the cards that went back.
  | { kind: "reshuffleDeck"; deck: string; count: number; cause: Cause }
  // Discover X resolved for the active location: the cards looked at (top of the encounter deck first), the Loot objective attached to it as a guarded objective and the Hazard card revealed, if any (emce.discover). The rest went to the encounter discard pile.
  | { kind: "discover"; locationId: string; looked: readonly string[]; loot?: string; hazard?: string; cause: Cause }
  // Beneath the Sands' Track keyword resolved (hrd.track): the location (`locationId`, null when no card ran it), the Track value, the encounter cards discarded (top first), those of them that print On Track, and whether the Search objective flipped to On Track.
  | { kind: "track"; locationId: string | null; amount: number; discarded: readonly string[]; marked: readonly string[]; flipped: boolean; cause: Cause }
  // The Search objective flipped to `to` (hrd.search-objective): the objective card, which keeps its place and shows its other side.
  | { kind: "searchFlip"; cardId: string; to: "onTrack" | "offTrack"; cause: Cause }
  // A card from the encounter discard pile was set aside for the Resolution to add a copy of to the campaign pool (A Growing Threat, 12167:A:2; emce.campaign-pool-encounter): the card that did it and the card set aside.
  | { kind: "setAsideForPool"; sourceId: string; cardId: string; cause: Cause }
  // A card of a player's hand was put facedown underneath a card in play (Discovered!, 08134:A:2): hidden, so the line never names it. `count`: how many cards the seat placed at once (the top of a deck, The Fortress of Nurn), never which.
  | { kind: "placeUnder"; seat: number; hostId: string; count?: number }
  // A character was given poison (hob.venom-poison): `count` is the poison it has now, `of` its printed hit points; one more at `of` makes it unconscious.
  | { kind: "poison"; targetId: string; count: number; of: number; cause: Cause }
  // A character was made unconscious (hob.unconscious-characters), or, with `ready`, readied from it.
  | { kind: "unconscious"; targetId: string; ready?: true; cause: Cause }
  // A card discarded at random from a hand whose effect says so (`announce` on DiscardRandomFromHand: Biting Insects, 17024:A:1), so the banner names it. Only that effect pushes it: no other step log changes.
  | { kind: "discardedRandom"; seat: number; cardId: string; cause: Cause }
  // The top cards of a player's deck were discarded by a record that names it (`announce` on DiscardFromDeck: the end-of-round discard of Under the Ash Mountains, 22106:B:2): how many cards left the deck (never 0). Only that record pushes it: no other step log changes.
  | { kind: "deckDiscard"; seat: number; count: number; cause: Cause }
  // A double-sided card turned over by a rule of its own (Reclaim the Beacon at X progress, 300070:A:2), not by a card effect that names it: the card, which keeps its place and shows its other side.
  | { kind: "flipsOver"; cardId: string; cause: Cause }
  // A character a record exhausted as an effect's own step (ExhaustCharacters: Frostbite, 303097:B:1): the character and the seat that controls it. A cost's exhaust and an attacker's are not told.
  | { kind: "exhaust"; seat: number; cardId: string; cause: Cause }
  // A player's token moved from one cave to another on the Caves Map (The Glittering Caves, MovePlayerToken): the seat and the two cave cards. The Setup placing the tokens, a swap of two caves and a move of Helm's token write none.
  | { kind: "caveMove"; seat: number; from: string; to: string; cause: Cause }
  // Tokens on the Fords objective (Blood in the Isen, families/eorl/isen/fords.ts): `placed` the tokens that arrived (`asked` the number the record named, `reduced` Grimrede's tax took 1 of it, `cap` the cap that held the rest back), `removed` tokens that left the objective, `moved` tokens removed from side B that went to the card `to` (Ealdwulf) instead.
  | { kind: "fordsTokens"; cardId: string; how: "placed" | "removed" | "moved"; amount: number; asked?: number; reduced?: true; cap?: number; to?: string; cause: Cause };

export type Payment = { heroId: string; amount: number };

export type PlayerIntent =
  | { type: "Keep" }
  | { type: "Mulligan" }
  | { type: "Pass" }
  // The players give the scenario up from the table menu: the game is lost, whatever window is open.
  | { type: "Resign" }
  | { type: "PlayCard"; cardId: string; payments: readonly Payment[]; hostId?: string }
  | { type: "Commit"; cardIds: readonly string[] }
  | { type: "CommitHide"; cardIds: readonly string[] }
  | { type: "CommitFortitude"; cardIds: readonly string[] }
  | { type: "CommitEscape"; cardIds: readonly string[] }
  | { type: "Travel"; locationId: string }
  | { type: "DeclineTravel" }
  | { type: "Engage"; enemyId: string }
  | { type: "DeclineEngage" }
  | { type: "ChooseEnemy"; enemyId: string }
  | { type: "DeclareDefender"; defenderId: string }
  | { type: "Undefended"; heroId?: string }
  | { type: "DeclareAttackers"; enemyId: string; attackerIds: readonly string[] }
  | { type: "DeclineAttack" }
  | { type: "Distribute"; assignments: readonly { cardId: string; amount: number }[] }
  | { type: "Trigger"; cardId: string; effectId: string; payments?: readonly Payment[] }
  | { type: "Choose"; optionId: string }
  | { type: "ChooseResolution"; optionId: string }
  | { type: "Draw"; amount?: number }
  | { type: "GainResources"; amount?: number }
  | { type: "PayCost"; amount?: number }
  | { type: "DealDamage"; amount?: number }
  | { type: "PlaceProgress"; amount?: number }
  | { type: "RaiseThreat"; amount?: number };

export type LegalIntent =
  | { type: "Keep" }
  | { type: "Mulligan" }
  | { type: "Pass" }
  | { type: "PlayCard"; cardId: string }
  | { type: "Commit" }
  | { type: "CommitHide" }
  | { type: "CommitFortitude" }
  | { type: "CommitEscape" }
  | { type: "Travel" }
  | { type: "DeclineTravel" }
  | { type: "Engage" }
  | { type: "DeclineEngage" }
  | { type: "ChooseEnemy" }
  | { type: "DeclareDefender" }
  | { type: "Undefended" }
  | { type: "DeclareAttackers" }
  | { type: "DeclineAttack" }
  | { type: "Distribute"; total: number }
  | { type: "Trigger"; cardId: string; effectId: string }
  | { type: "Choose"; optionId: string }
  | { type: "ChooseResolution"; optionId: string };

export type Selection =
  | { type: "PlayCard"; cardId: string }
  | { type: "Commit" }
  | { type: "CommitHide" }
  | { type: "CommitFortitude" }
  | { type: "CommitEscape" }
  | { type: "Travel" }
  | { type: "Engage" }
  | { type: "ChooseEnemy" }
  | { type: "DeclareDefender" }
  | { type: "Undefended" }
  | { type: "DeclareAttackers"; cardId: string }
  | { type: "Distribute" };

export const ENGINE_NUMBER_INTENTS = new Set<PlayerIntent["type"]>([
  "Draw",
  "GainResources",
  "PayCost",
  "DealDamage",
  "PlaceProgress",
  "RaiseThreat",
]);

export function suppliesNumber(intent: PlayerIntent): boolean {
  if (ENGINE_NUMBER_INTENTS.has(intent.type)) return true;
  const record = intent as { amount?: unknown; damage?: unknown; threat?: unknown; progress?: unknown };
  return record.amount != null || record.damage != null || record.threat != null || record.progress != null;
}
