// The eorl family's pieces (src/catalog/families/eorl.ts, Ambush at Erelas): templates for the loot pile verbs and the samples read-fields.test.ts checks them with, and the words for a loot amount and a loot pile pick.
import { cardRef } from "./amounts.ts";
import { str, type Obj } from "./kit.ts";
import { amt, pck, type Samples, type Templates } from "./family-kit.ts";

const MEASURE: Readonly<Record<string, string>> = {
  count: "the number of cards",
  highestCost: "the highest printed cost among the cards (a card with an X cost counts 0)",
  distinctCosts: "the number of different printed costs among the cards (an X cost is a cost of its own)",
  distinctSpheres: "the number of different spheres among the cards (Neutral is a sphere)",
  distinctTypes: "the number of different player card types among the cards",
};

/** The words for the amount `loot`: a measure of the cards in the loot pile of a card. */
export function lootAmountText(expr: Obj): string {
  const read = (expr.loot ?? {}) as Obj;
  const kind = read.type === "ally" ? " ally" : read.type === "attachment" ? " attachment" : "";
  const only = read.staging === true ? ", counted only while that card is in the staging area (0 otherwise)" : "";
  return `${MEASURE[str(read.measure)] ?? str(read.measure)}${kind === "" ? "" : ` (only the${kind} cards)`} in the loot pile of ${cardRef(read.of)}${only}`;
}

const isObjOf = (value: unknown): Obj => (typeof value === "object" && value !== null ? (value as Obj) : {});

const HOLDER: Readonly<Record<string, string>> = { any: "of any enemy or objective", self: "of this card", subject: "of the card the event is about", host: "of this card's host", attacker: "of the attacking enemy" };

/** The words for the pick key `lootPile`. */
export const lootPileText = (value: unknown): string => `in the loot pile ${HOLDER[str(value)] ?? str(value)} (a card there is faceup, in no player's control and not in play; its text is blank)`;

/** The words for the amount `damageUpToPrinted`: the damage on a card, capped at its printed hit points. */
export const damageUpToPrintedText = (ref: unknown): string =>
  ref === "subject"
    ? "the number of damage tokens that were on the card the event is about as it left play (a \"When\" Response: the damage is still on it when this resolves), at most that card's printed hit points"
    : `the number of damage tokens on ${cardRef(ref)}, at most its printed hit points`;

const WATCH: Readonly<Record<string, string>> = {
  discard: "the next encounter card revealed is discarded without resolving its effects, not even its keywords or When Revealed, as soon as it is revealed",
  threatZero: "the next such card added to the staging area has Threat 0",
  damage: "the first such card revealed takes damage from the source",
  readyHost: "when such a card is revealed while the source is ready and its host exhausted, the source exhausts and its host readies",
};

const STEED_HOLDER: Readonly<Record<string, string>> = { wild: "Wild Steeds", captured: "Captured Steeds", self: "this card", picked: "the picked card", subject: "the card the event is about", attacker: "the attacking enemy", activeLocation: "the active location", bank: "the supply", eachEnemy: "each enemy in play" };

/** The words for the amount `steeds`: the steeds on a card. */
export const steedsAmountText = (ref: unknown): string => `the number of steeds on ${STEED_HOLDER[str(ref)] ?? str(ref)} (a steed is a token of its own, not a resource)`;

/** The words for the pick keys `hasSteeds` and `awaitsSteed`. */
export function steedsPickNotes(pick: Obj): { hasSteeds: string | null; awaitsSteed: string | null } {
  return {
    hasSteeds: pick.hasSteeds === true ? "that holds at least 1 steed" : pick.hasSteeds === false ? "that holds no steed" : null,
    awaitsSteed: pick.awaitsSteed === true ? "that has not taken its steed on entering play (an enemy that entered play earlier, or engaged from the staging area, has)" : null,
  };
}

const SEAT_MEASURE: Readonly<Record<string, string>> = { highestThreat: "the highest threat", mostCardsInHand: "the most cards in hand", fewestCharacters: "the fewest characters (heroes and allies) under their control" };

export const EORL_TEMPLATES: Templates = {
  EngageSeatBy: (i) => ({ text: `this enemy, when it is in the staging area, engages the player with ${SEAT_MEASURE[str(i.measure)] ?? str(i.measure)}, with no engagement check, read when the effect resolves (the first player chooses among players that tie; nothing happens when it is already engaged)`, read: ["measure"] }),
  AlliesAttackControllers: () => ({ text: "each player's ally of the highest cost (the first player chooses among allies that tie, all picked before anything changes) becomes an enemy, all of them together, and lies in the staging area as one; then, in player order, each makes an immediate attack against the player who controls it, dealt a shadow card and made with its own Attack, the player declaring defenders; its tokens and attachments stay until the last attack has ended, and then all of them are removed from the game and their attachments are discarded (a player with no ally has no attack)", read: [] }),
  ShuffleHalfAllies: () => ({ text: "the acting player chooses half, rounded up, of the non-objective allies they control, one at a time, and shuffles each into its owner's deck (its attachments are discarded and its tokens go; the player has none to choose with no ally)", read: [] }),
  RevealMustering: (i) => ({ text: `the first player chooses a set-aside card with the trait Mustering (one left is taken without asking) and reveals it${i.advanceIfNone === true ? "; with none left the main quest advances at once" : ""}`, read: ["advanceIfNone"] }),
  FlipMustering: () => ({ text: "the Mustering side quest the event is about turns over where it lies, to its side B in the staging area: an objective that stays in play, with no progress and out of the victory display, its When Revealed effects (those of side B) resolve", read: [] }),
  CannotEnterPlay: () => ({ text: "this card cannot enter play: it cannot be played from any place, and no effect can put it into play (it stays in a hand, a deck, a discard pile or out of the game)", read: [] }),
  LimitHandPlays: (i) => ({ text: `the player who controls this card (no other player) cannot play ${(Array.isArray(i.cardTypes) ? i.cardTypes : []).map(str).join(" or ")} cards from their hand while the hand holds more than ${str(i.max)} cards, the card being played counted; a card put into play by an effect, or played from the discard pile, is not barred`, read: ["cardTypes", "max"] }),
  TurnShadowFaceup: (i) => ({ text: `${i.which === "last" ? "the shadow card dealt last to" : "the first facedown shadow card dealt to"} ${cardRef(i.target)} is turned faceup; it stays dealt to the enemy and its shadow effect resolves only when that enemy attacks (nothing happens when there is none facedown to turn)`, read: ["target", "which"] }),
  LeaveGuard: () => ({ text: "this attachment stops hanging on the encounter card that guards it and stays out of play; nothing is announced, so its owner is not asked to put it into play when that card leaves (the instructions after it put it into play)", read: [] }),
  AttachFromCollection: (i) => ({ text: `the acting player searches their collection (every deck-legal player attachment of the card table, the ones the deck holds copies of included: no boon, treasure or encounter card) for ${typeof i.trait === "string" ? `a ${i.trait} ` : "an "}attachment with a printed cost of ${str(i.cost)} that this hero may take (a unique one not already in play; one that fits is chosen from a list of the others) and attaches it to this hero; nothing when none fits`, read: ["trait", "cost"] }),
  Guarded: (i) => ({ text: `the Guarded keyword: when this attachment is played or put into play, encounter cards are discarded from the top of the deck until a ${(Array.isArray(i.types) ? i.types : []).map(str).join(" or ")} is discarded; that card is added to the staging area and guards this attachment, out of play, until the guard leaves play; then its owner puts it into play (an empty encounter deck is refilled by shuffling the encounter discard pile, and the discarding goes on; with no such card in the deck or the discard pile the attachment enters play at once)`, read: ["types"] }),
  ExhaustToReduce: (i, ctx) => ({ text: `as part of the cost of playing this card, its player may exhaust any number of ${pck({ ...(isObjOf(i.pick)), control: "you" }, ctx)}, each lowering the cost by 1 (the cost not paid with resources is paid so)`, read: ["pick"] }),
  ShiftInDiscard: (i) => ({ text: `this card moves ${Number(i.steps) > 0 ? "up" : "down"} ${Math.abs(Number(i.steps))} card(s) in its owner's discard pile, past the cards between (the top is the last card put there); nothing moves when the place is beyond the top or the bottom`, read: ["steps"] }),
  PlayFromDiscard: (i) => ({ text: `this card may be played from its owner's discard pile${i.only === true ? ", and from nowhere else" : ""}${i.oncePerRound === true ? ", once each round for each copy (a play from the hand is not counted)" : ""}`, read: ["only", "oncePerRound"] }),
  ExhaustCharacters: (i, ctx) => ({ text: `the acting player exhausts ${amt(i.amount, ctx)} ready character(s) they control, chosen one at a time (all of them when they have fewer; nothing with none ready)${typeof i.amount === "object" && i.amount != null && (i.amount as Obj).frostbite === true ? ". Frostbite runs at the beginning of the round, before the resource phase's steps, with no action window before it, round 1 included" : ""}`, read: ["amount"] }),
  AddTimeCounters: (i, ctx) => ({ text: `${i.amount == null ? "the printed Time X number of" : amt(i.amount, ctx)} time counter(s) go on the card in play with the code ${str(i.code)} (an objective that is added, never revealed, so the keyword put none on it)`, read: ["code", "amount"] }),
  AttachFoundToQuest: (i) => ({ text: `the first player searches the encounter deck, the encounter discard pile and the victory display, in that order, for a copy of ${str(i.title)} and attaches the first found to the main quest faceup, not revealed (nothing when none is found)`, read: ["title"] }),
  PlaceSnowbankProgress: (i, ctx) => ({ text: `the acting player chooses the copy of Snowbank in the staging area that takes ${amt(i.amount, ctx)} progress${i.damage === true ? " (the damage the Escort would take); the progress goes whole on that copy and what exceeds its quest points is lost" : ""}`, read: ["amount", "damage"] }),
  MoveSteeds: (i, ctx) => ({
    text: `${i.all === true ? "every steed" : i.amount == null ? "1 steed" : `${amt(i.amount, ctx)} steed(s)`} moves from ${STEED_HOLDER[str(i.from)] ?? str(i.from)} to ${i.to === "eachEnemy" ? "each enemy in play, staged or engaged, the oldest first, 1 steed each while the source holds any (when it holds fewer steeds than there are enemies, the first player chooses which enemy is next, one at a time)" : (STEED_HOLDER[str(i.to)] ?? str(i.to))}; as many move as the source holds, none is no failure${i.entering === true ? "; it is the steed the enemy takes as it enters play, so the enemy is noted as having taken it and takes none when it engages from the staging area afterwards" : ""}; a steed on a card is no resource`,
    read: ["from", "to", "amount", "all", "entering"],
  }),
  // Where the attack in progress ends (AfterAttack) the source is the attacking enemy, so "this card" there is that enemy.
  CaptureSteeds: (i, ctx) => ({
    text: `${i.each === "enemyInPlay" ? "each enemy in play" : i.each === "enemyInStaging" ? "each enemy in the staging area" : i.of == null && ctx.attacker === true ? "the attacking enemy" : cardRef(i.of ?? "self")} captures its steeds: all its steeds move to Captured Steeds, then 1 steed moves from Wild Steeds to it (none when Wild Steeds holds none)${i.each == null ? "" : "; the oldest enemy goes first, and when Wild Steeds holds fewer steeds than there are enemies the first player chooses which enemy is next, one at a time"}`,
    read: ["of", "each"],
  }),
  ResolveLooter: () => ({ text: "the Looter keyword resolves: a random card from the engaged player's hand and the top cards of their deck go into the enemy's loot pile", read: [] }),
  AddToLootPile: (i, ctx) => ({
    text: `${i.from === "deckTop" ? `the top ${i.amount == null ? "1" : amt(i.amount, ctx)} card(s) of the acting player's deck (the defending player's, in a Shadow line)` : i.from === "subject" ? "the card the event is about (in play, it leaves play first: its attachments are discarded and its leaving is heard; or from its owner's discard pile)" : i.from === "picked" ? "the picked card (from play, a hand, a discard pile or another loot pile)" : str(i.from)} go${i.from === "deckTop" && i.amount == null ? "es" : i.from === "deckTop" ? "" : "es"} into the loot pile of ${cardRef(i.to ?? "self")}, faceup, in no player's control, still owned by the seat it came from`,
    read: ["from", "to", "amount"],
  }),
  MoveLoot: (i) => ({
    text: `${i.which === "picked" ? "the picked loot pile card" : i.which === "pile" ? `each card in the loot pile of ${cardRef(i.of ?? "self")}` : str(i.which)} goes to ${i.to === "hand" ? "the hand of" : i.to === "discard" ? "the discard pile of" : str(i.to)} its owner (the player whose deck it came from, not the player the holder is engaged with)`,
    read: ["to", "which", "of"],
  }),
  PlayFromLoot: () => ({ text: "the picked loot pile card goes to its owner's discard pile, and its owner chooses: leave it there, or play it from there for no cost (a card with no legal play stays discarded; a card played has its printed text again)", read: [] }),
  DamageOrExhaustEach: (i, ctx) => ({ text: `each character, any player's, with more than 1 hit point left (fixed before any damage) takes ${amt(i.amount, ctx)} damage; each other character, one whose damage was prevented too, is exhausted`, read: ["amount"] }),
  TakeAllyFromCollection: (i) => ({
    text: `the acting player chooses a ${str(i.trait)} ally of their collection (every deck-legal one in the card table, any sphere, unique or not, that their deck, hand, discard pile and play area hold fewer copies of than the deck allows) and adds it to their hand outside their deck${i.reduceCost == null ? "" : `; that card costs ${String(i.reduceCost)} less (never below 0) in the round it is added, round 1 for a Setup, and only that card spends the reduction`}`,
    read: ["trait", "reduceCost"],
  }),
  TakeAttachmentFromCollection: () => ({
    text: "the acting player chooses an attachment of the player card table (every deck-legal player attachment of any sphere, a title their deck holds too; no boon, treasure or encounter card, in a campaign or a standalone game) and adds it to their hand outside their deck, unless a copy of that title was in their own deck or opening hand at the Setup (or a deck card the Setup put into play): then it leaves the game and nothing goes to the hand",
    read: [],
  }),
  PrintedSphere: (i) => ({ text: `the printed sphere of the side the card shows is ${str(i.sphere)}, in place of its other side's: its resource payments, the resource match of the cards it pays for, and a pick on a sphere or on a printed icon all read it`, read: ["sphere"] }),
  FlipWhenUnengaged: () => ({ text: "the card flips to its other side as soon as nothing is resolving and its controller has no enemy engaged with them (checked after every step, so a flip needs no player to act)", read: [] }),
  GrantNextSecrecy: (i) => ({ text: `the next card the acting player plays this ${i.until === "endOfRound" ? "round" : "phase"} gains Secrecy ${String(i.amount)}: it costs ${String(i.amount)} less while the player's threat is 20 or less, on top of any printed Secrecy; the gain lapses at the end of the ${i.until === "endOfRound" ? "round" : "phase"}`, read: ["amount", "until"] }),
  GrantNoResourceMatch: (i) => ({ text: `the card picked last, a card in the acting player's hand, needs no resource match to be played until ${i.until === "endOfPhase" ? "the end of the phase" : str(i.until)}: a hero of any sphere pays its cost (the cost is still paid)`, read: ["until"] }),
  GrantTraitUntil: (i) => ({ text: `the card picked last gains the trait ${str(i.trait)} until ${i.until === "endOfRound" ? "the end of the round" : str(i.until)}, besides its own traits`, read: ["trait", "until"] }),
  ShuffleDiscardIntoTop: (i) => ({ text: `the top card of the encounter discard pile is shuffled with the top ${str(i.top)} cards of the encounter deck and the ${Number(i.top) + 1} cards go back on top of it, in the order the shuffle gives`, read: ["top"] }),
  TravelAsSecond: () => ({ text: "the picked staging-area location is traveled to as a second active location, when exactly 1 location is active: its Travel cost is paid and its Travel effect resolves, and the first active location stays", read: [] }),
  // VictoryLimit (sidequests family) and WatchReveals (encounter family) are read here with the player cards that use them (301007:A:1, 301011:A:2); the engine is src/rules/families/sidequests/victory.ts and encounter/reveal.ts.
  VictoryLimit: (i) => ({ text: `the victory display holds at most ${String(i.copies)} cards with this card's printed title: a copy that would be added when that many are there is not added, and a cost that adds this card to the display cannot be paid then`, read: ["copies"] }),
  WatchReveals: (i) => ({
    text: `${WATCH[str(i.effect)] ?? str(i.effect)}${typeof i.amount === "number" ? ` (${String(i.amount)})` : ""}${i.type == null ? "" : i.not === true ? `, for a card that is not a ${str(i.type)}` : `, for a ${str(i.type)} card`}: only the next card revealed is watched, whichever card it is (the watch ends with that reveal), and the watch lapses at the end of the ${i.until === "endOfRound" ? "round" : i.until === "endOfPhase" ? "phase" : str(i.until)} when none is revealed`,
    read: ["effect", "type", "not", "amount", "until"],
  }),
  EngageDiscardedAndAttack: (i) => ({
    text: `${i.enemy == null ? "the topmost enemy in the encounter discard pile (the one discarded last; nothing happens with no enemy there)" : `the enemy ${str(i.enemy)} (the one that engaged already, when this effect resumes after the attack in progress)`}${i.noAttack === true ? " engages the acting player (no attack is made)" : " engages the acting player and makes an immediate attack against them"}${i.defender === "highestWillpower" ? ", and the defending player must declare as defender a ready character they control with the highest Willpower among those that can, if able (a character with less Willpower is not a legal defender while one can defend)" : ""}`,
    read: ["defender", "enemy", "noAttack"],
  }),
  CheckSubjectEngagement: () => ({ text: "the enemy the event is about, if it is in the staging area, makes engagement checks: each player in turn from the first, the first whose threat reaches its engagement cost engages it (a table that bars engagement checks bars this one); the record's condition is read when the enemy is added, at the event, not when this step resolves", read: [] }),
};

export const EORL_SAMPLES: Samples = {
  EngageSeatBy: [{ verb: "EngageSeatBy", measure: "highestThreat" }, { verb: "EngageSeatBy", measure: "mostCardsInHand" }, { verb: "EngageSeatBy", measure: "fewestCharacters" }],
  AlliesAttackControllers: [{ verb: "AlliesAttackControllers" }],
  ShuffleHalfAllies: [{ verb: "ShuffleHalfAllies" }],
  RevealMustering: [{ verb: "RevealMustering" }, { verb: "RevealMustering", advanceIfNone: true }],
  FlipMustering: [{ verb: "FlipMustering" }],
  CannotEnterPlay: [{ verb: "CannotEnterPlay" }],
  LimitHandPlays: [{ verb: "LimitHandPlays", cardTypes: ["ally", "attachment"], max: 2 }],
  TurnShadowFaceup: [{ verb: "TurnShadowFaceup", target: "picked" }, { verb: "TurnShadowFaceup", target: "picked", which: "last" }],
  LeaveGuard: [{ verb: "LeaveGuard" }],
  AttachFromCollection: [{ verb: "AttachFromCollection", trait: "Title", cost: 1 }],
  Guarded: [{ verb: "Guarded", types: ["location"] }, { verb: "Guarded", types: ["enemy", "location"] }],
  ExhaustToReduce: [{ verb: "ExhaustToReduce", pick: { type: "attachment", control: "you", trait: "Title", state: "ready" } }],
  ShiftInDiscard: [{ verb: "ShiftInDiscard", steps: 1 }, { verb: "ShiftInDiscard", steps: -2 }],
  PlayFromDiscard: [{ verb: "PlayFromDiscard" }, { verb: "PlayFromDiscard", only: true }, { verb: "PlayFromDiscard", oncePerRound: true }],
  MoveSteeds: [{ verb: "MoveSteeds", from: "wild", to: "captured" }, { verb: "MoveSteeds", from: "bank", to: "wild", amount: { players: true, times: 3, plus: 1 } }, { verb: "MoveSteeds", from: "wild", to: "eachEnemy" }, { verb: "MoveSteeds", from: "activeLocation", to: "self", all: true }, { verb: "MoveSteeds", from: "wild", to: "subject", entering: true }],
  CaptureSteeds: [{ verb: "CaptureSteeds" }, { verb: "CaptureSteeds", of: "attacker" }, { verb: "CaptureSteeds", each: "enemyInPlay" }, { verb: "CaptureSteeds", each: "enemyInStaging" }],
  ResolveLooter: [{ verb: "ResolveLooter" }],
  AddToLootPile: [{ verb: "AddToLootPile", from: "deckTop" }, { verb: "AddToLootPile", from: "deckTop", amount: 2, to: "attacker" }, { verb: "AddToLootPile", from: "subject" }, { verb: "AddToLootPile", from: "picked", to: "host" }],
  MoveLoot: [{ verb: "MoveLoot", to: "hand", which: "picked" }, { verb: "MoveLoot", to: "discard", which: "pile", of: "subject" }],
  PlayFromLoot: [{ verb: "PlayFromLoot" }],
  DamageOrExhaustEach: [{ verb: "DamageOrExhaustEach", amount: 1 }],
  CheckSubjectEngagement: [{ verb: "CheckSubjectEngagement" }],
  VictoryLimit: [{ verb: "VictoryLimit", copies: 3 }],
  WatchReveals: [{ verb: "WatchReveals", effect: "discard", type: "location", not: true, until: "endOfPhase" }, { verb: "WatchReveals", effect: "damage", amount: 2, until: "endOfRound" }],
  EngageDiscardedAndAttack: [{ verb: "EngageDiscardedAndAttack", defender: "highestWillpower" }, { verb: "EngageDiscardedAndAttack", enemy: "id" }, { verb: "EngageDiscardedAndAttack", noAttack: true }],
  TakeAllyFromCollection: [{ verb: "TakeAllyFromCollection", trait: "Creature" }, { verb: "TakeAllyFromCollection", trait: "Creature", reduceCost: 2 }],
  TakeAttachmentFromCollection: [{ verb: "TakeAttachmentFromCollection" }],
  PrintedSphere: [{ verb: "PrintedSphere", sphere: "tactics" }],
  FlipWhenUnengaged: [{ verb: "FlipWhenUnengaged" }],
  GrantNextSecrecy: [{ verb: "GrantNextSecrecy", amount: 1 }],
  TravelAsSecond: [{ verb: "TravelAsSecond" }],
  GrantNoResourceMatch: [{ verb: "GrantNoResourceMatch", until: "endOfPhase" }],
  GrantTraitUntil: [{ verb: "GrantTraitUntil", trait: "Forest", until: "endOfRound" }],
  ExhaustCharacters: [{ verb: "ExhaustCharacters", amount: 1 }, { verb: "ExhaustCharacters", amount: { frostbite: true } }],
  AddTimeCounters: [{ verb: "AddTimeCounters", code: "303084" }, { verb: "AddTimeCounters", code: "303084", amount: 2 }],
  AttachFoundToQuest: [{ verb: "AttachFoundToQuest", title: "Unnatural Cold" }],
  PlaceSnowbankProgress: [{ verb: "PlaceSnowbankProgress", amount: 2 }, { verb: "PlaceSnowbankProgress", amount: 2, damage: true }],
  ShuffleDiscardIntoTop: [{ verb: "ShuffleDiscardIntoTop", top: 5 }],
};
