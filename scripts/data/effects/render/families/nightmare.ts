// The nightmare, prisoner and dungeon families' pieces (src/catalog/families/nightmare.ts, prisoner.ts, dungeon.ts): immediate attacks, set-aside engagements, prisoners and Orc Guards: templates and samples.
import { amt, type ConditionTemplates, type Samples, type Templates } from "../family-kit.ts";
import { cardRef } from "../amounts.ts";
import { str } from "../kit.ts";

export const NIGHTMARE_TEMPLATES: Templates = {
  ShuffleEachIntoPile: (i) => ({ text: `Setup: each copy of the cards with code ${Array.isArray(i.codes) ? i.codes.map(str).join(" and ") : "?"} in the encounter deck (or set aside) is moved facedown into the ${str(i.pile)} deck, which is shuffled (nothing in a game that did not deal the deck)`, read: ["pile", "codes"] }),
  ReadyAfterDiscard: () => ({ text: "the source's host readies after its controller discards the cards it must from the top of his deck (the answer yes of the refresh phase's question; with too few cards in the deck nothing happens)", read: [] }),
  Uncancelable: (i) => ({ text: `(marker, does nothing when run) while this card is in play and its record holds, no Response cancels ${[i.card === true ? "the card" : null, i.whenRevealed === true ? "the When Revealed effects" : null, i.shadow === true ? "the Shadow effect" : null].filter((part) => part != null).join(", ")} of an encounter card${typeof i.trait === "string" ? ` with the trait ${i.trait}` : ""}`, read: ["trait", "card", "whenRevealed", "shadow"] }),
  SafeTravelCost: (i, ctx) => ({
    text: i.cardId == null
      ? `(a marker, the verb does nothing when run) while this card is in play, traveling to a location with the Safe keyword costs one more: ${i.cost === "engage" ? "a player the first player chooses engages this card from the staging area (it is paid when this card is already engaged)" : i.cost === "attack" ? "this card makes an immediate attack against the player it is engaged with, with a shadow card of its own" : i.cost === "spend" ? `each player spends ${amt(i.amount ?? 1, ctx)} resource(s) from their heroes' pools` : str(i.cost)}`
      : `the Travel cost of the card with id ${str(i.cardId)}: ${i.cost === "engage" ? "the player the last pick chose engages it" : i.cost === "attack" ? "it makes an immediate attack against the player it is engaged with" : str(i.cost)}`,
    read: ["cost", "amount", "cardId"],
  }),
  DiscardUntilSafeGuard: () => ({ text: "the acting player discards cards from the top of the encounter deck until a location with the Safe keyword is discarded (the deck is not refilled); it leaves the discard pile for the staging area, guarded by the side quest that is newest in the staging area (unguarded with none), and nothing is revealed", read: [] }),
  AttackActor: (i) => ({ text: `this enemy attacks the acting player now, as an attack outside the combat phase: from the staging area though it is not engaged, or while it is engaged with them${i.anywhere === true ? " or with another player" : ""}; it is dealt a shadow card of its own (nothing when it is ${i.anywhere === true ? "" : "engaged with another player or "}out of play)`, read: ["anywhere"] }),
  EngageSetAside: (i) => ({ text: `one set-aside copy of the card with code ${str(i.code)} is put into play engaged with the acting player (nothing with no copy set aside)`, read: ["code"] }),
  NotCanceledBy: (i) => ({ text: `(marker, does nothing when run) a Response on a card with the trait ${str(i.trait)} cannot cancel this card's effects`, read: ["trait"] }),
  AttachToDamagedDefender: () => ({ text: "(a shadow effect) once the attack in progress ends, this shadow card is attached faceup to the defending character if the attack dealt it damage (an undefended attack has no defending character)", read: ["card", "to", "dealt"] }),
  TakeMorePrisoners: () => ({ text: "heard when a hero was taken prisoner at stage 1B: more heroes are captured at random with the game's seed, from players who have none captured, until the number captured is 1 with 1 or 2 players, 2 with 3 and 3 with 4; each is facedown, \"the prisoner\", as the first (nothing is announced for them)", read: [] }),
  TakeHeroPrisoner: (i) => ({ text: `when the attack ends: ${cardRef(i.card)}, the hero the reference names, if it is still in play, is turned facedown as a "prisoner" when this attack dealt it damage${i.dealt === true ? " (the attack keeps the damage it dealt for this)" : ""}; it keeps its damage`, read: ["card", "dealt"] }),
  EngageOutOfPlay: (i) => ({ text: `the card with code ${str(i.code)} is put into play engaged with the first player from wherever it is out of play: set aside, the encounter deck, its discard pile or the victory display (nothing when it is in play)`, read: ["code"] }),
  DealRevealedAsShadow: () => ({ text: "this treachery, being revealed, is dealt facedown to the picked enemy in play as a shadow card, with no tokens, and is not discarded after its When Revealed effect; it resolves its Shadow effect when that enemy attacks (nothing with no enemy picked: the card is discarded as any revealed treachery is)", read: [] }),
  PutCopiesOnPileBottom: (i, ctx) => ({ text: `${amt(i.count, ctx)} copies of the card with code ${str(i.code)} go from the encounter deck or the set-aside cards to the bottom of the ${str(i.pile)} deck, facedown, one at a time (fewer when fewer are there; nothing when the game has no such deck)`, read: ["pile", "code", "count"] }),
  AttachCard: (i) => ({ text: `${typeof i.code === "string" ? `the attacker's shadow card with code ${str(i.code)} (dealt to it still, or already in the encounter discard pile)` : "this card"} attaches faceup to ${i.to === "mainQuest" ? "the main quest card" : i.to === "named" ? `the card in play titled ${str(i.name)} (staging area or engaged)` : "no card"}, though that card prints "Cannot have attachments": the card's own order wins (nothing with no such host or card)`, read: ["to", "name", "code"] }),
  HealEnemies: (i) => ({ text: `all damage is healed from each ${str(i.trait)} enemy in play (in the staging area or engaged)`, read: ["trait"] }),
  TransferShadows: () => ({ text: "each shadow card dealt to this enemy is dealt, facedown and in the same order, to the enemy the effect picked last (nothing with none picked)", read: [] }),
  DiscardWhenDefeated: () => ({ text: "(marker, does nothing when run) when this side quest is defeated it is placed in the encounter discard pile, with no progress, instead of the victory display", read: [] }),
  PickMostHitPoints: () => ({ text: "the enemy with the most printed hit points in the victory display and the encounter discard pile becomes the picked card (the first player chooses among a tie; nothing is picked with no enemy there)", read: [] }),
  AttackOthersUndefended: () => ({ text: "(a shadow effect, left for the end of the attack) the attack also resolves against each other player, undefended: each of them chooses a hero they control, which takes the enemy's Attack as damage", read: [] }),
  RemoveEnemyDamage: () => ({ text: "all damage is removed from every enemy in play; each player raises their threat by the damage removed from the enemies engaged with them; the effect's X becomes the damage removed", read: [] }),
  PickLowestEngagement: () => ({ text: "the enemy in the staging area with the lowest engagement cost becomes the picked card (the first player chooses among a tie; nothing is picked when there is none)", read: [] }),
  PickHighestDefense: () => ({ text: "the enemy in play (in the staging area or engaged) with the highest Defense becomes the picked card (the first player chooses among a tie; nothing is picked when there is no enemy in play)", read: [] }),
  MoveProgressToSelf: () => ({ text: "all the progress tokens on the picked card move to this card", read: [] }),
  ReturnFromDiscardEngaged: (i) => ({ text: `the topmost ${str(i.trait)} enemy in the encounter discard pile returns to play engaged with the acting player (it is not revealed; nothing when there is none)`, read: ["trait"] }),
  ExcessToRanger: () => ({ text: "(a shadow effect) the damage this attack deals beyond the remaining hit points of the character it damages is assigned to the Ranger objective picked just before (the first found when none was picked; lost when none is in play)", read: [] }),
  PlaceOrcGuard: () => ({ text: "the acting player places the top card of their deck facedown in front of them as if it just engaged them: it is an \"Orc Guard\", an enemy with 1 hit point, 1 Attack and 1 Defense engaged with them, held under an enemy the engine makes as a stand-in (when it leaves play the card goes to its owner's discard pile; nothing with an empty deck)", read: [] }),
  LimitPlays: (i) => ({ text: `the players, as a group, cannot play more than ${str(i.max)} ${str(i.cardType)} cards each round (cards put into play without being played are not counted)`, read: ["cardType", "max"] }),
  AttachToDeck: (i) => ({ text: `this treachery, being revealed, is attached to the top of ${i.who === "firstPlayer" ? "the first player's" : "a player's"} deck, in play, controlled by nobody; the next draw from that deck is replaced by discarding it (the card's own constant says so)`, read: ["who"] }),
  TurnFaceUp: (i) => ({ text: `Setup: the set-aside card with code ${str(i.code)} is turned faceup, still out of play`, read: ["code"] }),
  TakePrisoner: () => ({ text: "one hero of all the heroes the players control is selected at random with the game's seed and turned facedown: it and each card attached to it become the \"prisoner\": facedown, blank, in play but controlled by nobody, so nothing can use or damage them, and the hero collects no resources (prisonerTaken is announced about the hero)", read: [] }),
  RescuePrisoner: (i) => ({ text: `the prisoner hero is flipped faceup with ${str(i.damage)} damage placed on it; its controller controls it again, with the cards attached to it faceup; it has been rescued (prisonerRescued is announced) and no hero is the prisoner any more`, read: ["damage"] }),
  SelectLoggedPrisoner: () => ({ text: "the prisoner named in the Campaign Log is selected instead: when the log names a hero the players control, that hero is the prisoner and the one selected at random is back among its player's heroes as it was (nothing with no such hero, so the random one stays)", read: [] }),
  CaptureWithPrisoner: (i) => ({ text: `the card in play with code ${str(i.code)} is captured as well: placed facedown next to the prisoner, in play but controlled by nobody, and it does not leave play (nothing with no prisoner or no such card)`, read: ["code"] }),
  FreeCaptive: (i) => ({ text: `the captured card in play with code ${str(i.code)} is flipped faceup with ${str(i.damage)} damage placed on it and returns to the first player's play area`, read: ["code", "damage"] }),
};

export const NIGHTMARE_SAMPLES: Samples = {
  ShuffleEachIntoPile: [{ verb: "ShuffleEachIntoPile", pile: "angmarOrcs", codes: ["903812", "903813"] }],
  ReadyAfterDiscard: [{ verb: "ReadyAfterDiscard" }],
  Uncancelable: [{ verb: "Uncancelable", trait: "Weather", card: true, whenRevealed: true, shadow: true }, { verb: "Uncancelable", whenRevealed: true }],
  AttackActor: [{ verb: "AttackActor" }, { verb: "AttackActor", anywhere: true }],
  SafeTravelCost: [{ verb: "SafeTravelCost", cost: "engage" }, { verb: "SafeTravelCost", cost: "attack", cardId: "i1" }, { verb: "SafeTravelCost", cost: "spend", amount: 2 }],
  DiscardUntilSafeGuard: [{ verb: "DiscardUntilSafeGuard" }],
  EngageSetAside: [{ verb: "EngageSetAside", code: "12158" }],
  NotCanceledBy: [{ verb: "NotCanceledBy", trait: "Ring-bearer" }],
  AttachToDamagedDefender: [{ verb: "AttachToDamagedDefender" }],
  TakeMorePrisoners: [{ verb: "TakeMorePrisoners" }],
  TakeHeroPrisoner: [{ verb: "TakeHeroPrisoner", card: "other", dealt: true }],
  EngageOutOfPlay: [{ verb: "EngageOutOfPlay", code: "01102" }],
  DealRevealedAsShadow: [{ verb: "DealRevealedAsShadow" }],
  PutCopiesOnPileBottom: [{ verb: "PutCopiesOnPileBottom", pile: "harad", code: "907102", count: { players: true } }],
  AttachCard: [{ verb: "AttachCard", to: "named", name: "Thaurdir" }, { verb: "AttachCard", to: "mainQuest", code: "904506" }],
  HealEnemies: [{ verb: "HealEnemies", trait: "Undead" }],
  TransferShadows: [{ verb: "TransferShadows" }],
  DiscardWhenDefeated: [{ verb: "DiscardWhenDefeated" }],
  PickMostHitPoints: [{ verb: "PickMostHitPoints" }],
  AttackOthersUndefended: [{ verb: "AttackOthersUndefended" }],
  RemoveEnemyDamage: [{ verb: "RemoveEnemyDamage" }],
  PickLowestEngagement: [{ verb: "PickLowestEngagement" }],
  PickHighestDefense: [{ verb: "PickHighestDefense" }],
  MoveProgressToSelf: [{ verb: "MoveProgressToSelf" }],
  ReturnFromDiscardEngaged: [{ verb: "ReturnFromDiscardEngaged", trait: "Brigand" }],
  ExcessToRanger: [{ verb: "ExcessToRanger" }],
  PlaceOrcGuard: [{ verb: "PlaceOrcGuard" }],
  LimitPlays: [{ verb: "LimitPlays", cardType: "ally", max: 1 }],
  AttachToDeck: [{ verb: "AttachToDeck", who: "firstPlayer" }],
  TurnFaceUp: [{ verb: "TurnFaceUp", code: "01102" }],
  TakePrisoner: [{ verb: "TakePrisoner" }],
  RescuePrisoner: [{ verb: "RescuePrisoner", damage: 1 }],
  SelectLoggedPrisoner: [{ verb: "SelectLoggedPrisoner" }],
  CaptureWithPrisoner: [{ verb: "CaptureWithPrisoner", code: "01135" }],
  FreeCaptive: [{ verb: "FreeCaptive", code: "01135", damage: 1 }],
};

export const NIGHTMARE_CONDITIONS: ConditionTemplates = {
  playedAllyThisPhase: () => ({ text: "the acting player played an ally from his hand in the Planning phase of this round (an ally put into play by an effect is not played)", read: [] }),
};

export const NIGHTMARE_CONDITION_SAMPLES: Readonly<Record<string, readonly Record<string, unknown>[]>> = {
  playedAllyThisPhase: [{ kind: "playedAllyThisPhase" }],
};
