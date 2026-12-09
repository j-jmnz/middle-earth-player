// The Glittering Caves pieces (src/catalog/families/eorl.ts, engine src/rules/families/eorl/caves/): templates for the cave verbs and the samples read-fields.test.ts checks them with, the words for the `cave` condition kind and for the two amounts the caves read.
import { str, type Obj } from "./kit.ts";
import { amt, type ConditionTemplates, type Samples, type Templates } from "./family-kit.ts";

const MOVES: Readonly<Record<string, string>> = {
  connected: "a cave connected to the cave their token is on (adjacent, with a path on both borders they share)",
  adjacent: "a cave next to the cave their token is on, connected or not",
  within2: "a cave 1 or 2 grid steps from the cave their token is on, connected or not (the cave between is skipped, so no Forced effect is heard there)",
};
const HELM_MOVES: Readonly<Record<string, string>> = {
  nearest: "Helm Hammerhand's token moves 1 adjacent cave toward the nearest player, if able (no move when a nearest player is on his cave; the first player chooses among equal steps)",
  undamagedCave: "Helm Hammerhand's token moves directly to the one undamaged cave, if he is not there",
  nextPlayer: "Helm Hammerhand's token moves directly to the cave of the next player in player order after a player on his cave (the first player chooses that player among several; no move when there is none or that player is on his cave)",
};

export const CAVES_TEMPLATES: Templates = {
  SetUpCavesMap: () => ({ text: "the 12 caves are shuffled and laid out in a grid of 4 columns by 3 rows; in turn from the first player each player swaps 2 adjacent caves or passes, until 6 swaps are made or every player passes in a row; when some cave cannot be reached from the top left cave through connected caves, each player raises their threat by 1 and the caves are dealt and swapped again (no limit); then each player's token goes on the top left cave and Helm Hammerhand's token on the bottom right cave (no move is made)", read: [] }),
  SetUpClues: () => ({ text: "the Clue deck of the 12 Search for the Horn cards is shuffled; the top 2 cards for each player (in hard mode the top 10) name caves that get a token, repeated while every named cave is in the left half; the bottom card is removed from the game unseen; 1 of the rest is attached facedown to each cave with a player token, a damage token goes on each cave the others name, and those others are shuffled into the encounter deck (no card is shown to a player)", read: [] }),
  MovePlayerToken: (i) => ({ text: `the acting player moves their token to ${MOVES[str(i.to)] ?? str(i.to)}, choosing the cave; the move is announced (Lurking Ghûl hears it and the cave reached hears it) and the player has moved this round; it cannot be made while Helm's Horn is in play or when no such cave exists`, read: ["to"] }),
  SearchThisCave: () => ({ text: "the clue attached to this cave (the cave the acting player's token is on, when the card is not a cave) is revealed by the acting player as if the encounter deck revealed it: its When Revealed effects, its staging, then a damage token on the cave named in its corner and the search is announced (stage 1 advances when exactly 1 undamaged cave remains), then a Surge of that card; with no clue on the cave nothing happens", read: [] }),
  RemoveProgressFromCave: (i, ctx) => ({ text: `${amt(i.amount, ctx)} progress tokens are removed from the cave the acting player's token is on (the cost of the Travel Action: the record's condition says the cave holds that many)`, read: ["amount"] }),
  DistributeCaveProgress: (i, ctx) => ({ text: `the first player puts ${amt(i.amount, ctx)} progress one point at a time on ${i.any === true ? "any caves, with or without a player token" : "the caves that hold a player token"} (the engine's own step when a stage redirects progress)`, read: ["amount", "any"] }),
  AttachHornToUndamaged: (i) => ({ text: `the set-aside card with the code ${str(i.code)} (Helm's Horn) is attached facedown as a clue to the one undamaged cave; nothing when it is not set aside or no cave is the only undamaged one`, read: ["code"] }),
  MoveHelm: (i) => ({ text: HELM_MOVES[str(i.to)] ?? str(i.to), read: ["to"] }),
  FlipHelm: (i) => ({ text: `the card with the code ${str(i.code)} (Helm Hammerhand) in the staging area is flipped to its other side, keeping its damage and shadow cards`, read: ["code"] }),
  DiscardCostly: (i) => ({ text: i.which === "highest" ? "the acting player discards the ally or attachment they control with the highest printed cost (they choose among equal ones; nothing without one)" : i.which === "twoOrMore" ? "the acting player discards an ally or attachment they control with a printed cost of 2 or more (they choose; nothing without one)" : str(i.which), read: ["which"] }),
  RemoveEventsFromGame: () => ({ text: "each event card in the acting player's hand and discard pile is removed from the game (no event is no failure)", read: [] }),
  DiscardCharactersUntil: (i) => ({ text: `the acting player discards characters they control, of their choice one at a time, until they control ${str(i.max)} or fewer (a discard is not a destruction)`, read: ["max"] }),
  DiscardAttachmentsUntil: (i) => ({ text: `the acting player discards attachments they control, of their choice one at a time, until no character they control has more than ${str(i.max)} attachments`, read: ["max"] }),
  DiscardOneAttachmentEach: () => ({ text: "from each character the acting player controls that has an attachment, the acting player discards 1 attachment of their choice (whoever controls it), if able", read: ["done"] }),
  NameAndDiscardMatch: () => ({ text: "the acting player names a card type, then a sphere, then 1 card is discarded at random from their hand; when it has both the type and the sphere named, this cave is searched (nothing with an empty hand)", read: ["type", "sphere"] }),
  RevealChosenTreachery: () => ({ text: "the acting player chooses a treachery in the encounter discard pile and reveals it (its staging, Surge, then back to the discard pile); nothing when there is none", read: [] }),
  DiscardUntilEngage: () => ({ text: "cards are discarded from the top of the encounter deck until an enemy is discarded, and that enemy engages the acting player; with no enemy left all are discarded and nobody engages", read: [] }),
  PlaceProgressOnCave: (i, ctx) => ({ text: `the first player chooses 1 cave with no player token (Helm's token does not count) and ${amt(i.amount, ctx)} progress is placed on it (an encounter card's effect: nothing redirects it); nothing when every cave holds a token`, read: ["amount"] }),
  DealToHelm: (i) => ({ text: `this card, explored, is dealt facedown as a shadow card to the card with the code ${str(i.code)} (Helm Hammerhand), on either side, in or out of combat; it stays on him until an attack of his uses it`, read: ["code"] }),
  HelmAttacks: (i) => ({ text: `the card with the code ${str(i.code)} (Helm Hammerhand) makes an immediate attack against the player at his cave with the highest threat (the first player chooses among equal threats)${i.surgeIfNone === true ? "; when no attack is made this card gains Surge" : "; no attack when no player is at his cave"}`, read: ["code", "surgeIfNone"] }),
  AttachToCave: () => ({ text: "the first player chooses any 1 of the 12 caves and this card is attached faceup to it, as an attachment", read: [] }),
  SwapCaves: () => ({ text: "the acting player chooses a cave next to the cave this card is attached to (connected or not) and the two caves trade places in the grid, each keeping its progress, damage, clues, attachments and the player and Helm tokens on it (no move is made)", read: [] }),
};

export const CAVES_SAMPLES: Samples = {
  SetUpCavesMap: [{ verb: "SetUpCavesMap" }],
  SetUpClues: [{ verb: "SetUpClues" }],
  MovePlayerToken: [{ verb: "MovePlayerToken", to: "connected" }, { verb: "MovePlayerToken", to: "adjacent" }, { verb: "MovePlayerToken", to: "within2" }],
  SearchThisCave: [{ verb: "SearchThisCave" }],
  RemoveProgressFromCave: [{ verb: "RemoveProgressFromCave", amount: 4 }],
  DistributeCaveProgress: [{ verb: "DistributeCaveProgress", amount: 3 }, { verb: "DistributeCaveProgress", amount: 2, any: true }],
  AttachHornToUndamaged: [{ verb: "AttachHornToUndamaged", code: "304111" }],
  MoveHelm: [{ verb: "MoveHelm", to: "nearest" }, { verb: "MoveHelm", to: "undamagedCave" }, { verb: "MoveHelm", to: "nextPlayer" }],
  FlipHelm: [{ verb: "FlipHelm", code: "304112" }],
  DiscardCostly: [{ verb: "DiscardCostly", which: "highest" }, { verb: "DiscardCostly", which: "twoOrMore" }],
  RemoveEventsFromGame: [{ verb: "RemoveEventsFromGame" }],
  DiscardCharactersUntil: [{ verb: "DiscardCharactersUntil", max: 6 }],
  DiscardAttachmentsUntil: [{ verb: "DiscardAttachmentsUntil", max: 2 }],
  DiscardOneAttachmentEach: [{ verb: "DiscardOneAttachmentEach" }],
  NameAndDiscardMatch: [{ verb: "NameAndDiscardMatch" }],
  RevealChosenTreachery: [{ verb: "RevealChosenTreachery" }],
  DiscardUntilEngage: [{ verb: "DiscardUntilEngage" }],
  PlaceProgressOnCave: [{ verb: "PlaceProgressOnCave", amount: 4 }],
  DealToHelm: [{ verb: "DealToHelm", code: "304112" }],
  HelmAttacks: [{ verb: "HelmAttacks", code: "304112" }, { verb: "HelmAttacks", code: "304112", surgeIfNone: true }],
  AttachToCave: [{ verb: "AttachToCave" }],
  SwapCaves: [{ verb: "SwapCaves" }],
};

const WHERE: Readonly<Record<string, string>> = {
  atSource: "the acting player's token is on this cave (or on the cave this card is attached to)",
  oneUndamaged: "exactly 1 cave holds no damage token",
  helmAtPlayer: "Helm Hammerhand's token is on the cave of a player in the game",
  allAtUndamaged: "exactly 1 cave is undamaged and every player in the game has their token on it",
  atStream: "the acting player's token is on a cave with the trait Stream",
  helmHere: "Helm Hammerhand's token is on the acting player's cave",
  helmNear: "Helm Hammerhand's token is on the acting player's cave or on a cave next to it",
  helmCanStep: "Helm Hammerhand can move 1 adjacent cave toward the nearest player (no nearest player is on his cave)",
  canSearch: "the cave holds a clue and, while the stage needs every player at the undamaged cave, the cave may be searched",
  progressHere: "the acting player's cave holds at least the number of progress tokens named",
  canMove: "a cave is connected to the acting player's cave and the Horn does not bar moves",
  canMoveAdjacent: "a cave is next to the acting player's cave and the Horn does not bar moves",
  canMoveWithin2: "a cave 1 or 2 grid steps from the acting player's cave exists and the Horn does not bar moves",
  searchOrMove2: "the cave can be searched, or a cave 1 or 2 grid steps away can be moved to",
  hasCostly: "the acting player controls an ally or attachment (with a printed cost of at least the number named, when one is)",
  moved: "the acting player's token has moved this round",
  engagedUnmoved: "this enemy is engaged with a player whose token has not moved this round",
  attackerEngaged: "the enemy that attacks is engaged with the defending player, or is considered engaged with each player",
};

export const CAVES_CONDITION_TEMPLATES: ConditionTemplates = {
  cave: (c) => ({ text: `${c.is === false ? "not: " : ""}${WHERE[str(c.where)] ?? str(c.where)}${typeof c.atLeast === "number" ? ` (${String(c.atLeast)})` : ""}`, read: ["where", "atLeast", "is"] }),
};

export const CAVES_CONDITION_SAMPLES: Samples = {
  cave: Object.keys(WHERE).map((where): Obj => ({ kind: "cave", where })).concat([{ kind: "cave", where: "moved", is: false }, { kind: "cave", where: "progressHere", atLeast: 4 }]),
};

/** The words for the amounts `connectedCaves` and `cluesInPlay`, or null for any other. */
export function cavesAmountText(expr: Obj): string | null {
  if (expr.connectedCaves === true) return "the number of caves connected to the cave the acting player's token is on";
  if (expr.cluesInPlay === true) return "the number of clue cards attached to caves";
  return null;
}
