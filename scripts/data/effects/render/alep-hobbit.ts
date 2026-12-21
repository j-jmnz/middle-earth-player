// The Hobbit's pieces (src/catalog/families/alep-standalone/hobbit.ts; the engine is src/rules/families/alep-standalone/hobbit/): templates for its verbs, the words of its condition kind and the samples read-fields.test.ts checks them with.
import { type ConditionTemplates, type Samples, type Templates } from "./family-kit.ts";
import { str } from "./kit.ts";

const list = (value: unknown): string => (Array.isArray(value) ? value.map(str).join(" or ") : str(value));
const stageWords = (value: unknown): string => `the Stage ${str(value)} pile`;
const nameOfCode = (code: unknown, ctx: { nameOf?: ((code: string) => string | undefined) | undefined }): string => `${ctx.nameOf?.(str(code)) ?? str(code)} (${str(code)})`;

export const ALEP_HOBBIT_TEMPLATES: Templates = {
  CreateStagePiles: () => ({ text: "Setup: every set-aside encounter card with a Stage X trait is put faceup into the pile of its stage (Stage 2 to Stage 6); the game starts to keep The Hobbit's state (poison, barrel and riddle tokens)", read: [] }),
  AdvanceStageFromPile: () => ({ text: "every Stage X card in the encounter deck, the discard pile, set aside or in play returns to the pile of the stage the main quest is at (X); then the pile of stage X+1 is taken: its unique cards are set aside and its non-unique cards are shuffled into the encounter deck (the step to the next stage is the step after this)", read: [] }),
  MoveToStagePile: (i) => ({ text: `every enemy in play, staged or engaged, with the trait ${list(i.traits)} is added to ${stageWords(i.stage)}`, read: ["stage", "traits"] }),
  BuildFinalDeck: () => ({ text: "the non-unique cards of the Stage 3 and Stage 6 piles are shuffled together to form the encounter deck", read: [] }),
  TriggerResolution: (i) => ({ text: `each card ${i.scope === "mainQuest" ? "that is the main quest" : i.scope === "inPlay" ? "in play" : "in no scope"} with a Resolution effect resolves it, the first player choosing the order${Array.isArray(i.remaining) ? " (engine use: the cards left to resolve)" : ""}`, read: ["scope", "remaining"] }),
  FlipToFront: () => ({ text: "this card flips over to side A and its When Revealed effects resolve", read: [] }),
  HoldStageFaceup: () => ({ text: "marker: this quest stage shows side A and works with the text printed on side A only, until it is flipped over by FlipHeldStage", read: [] }),
  FlipHeldStage: () => ({ text: "this quest stage flips over to side B and the When Revealed effects printed on side B resolve", read: [] }),
  EarnBoon: (i, ctx) => ({ text: `the set-aside boon ${nameOfCode(i.code, ctx)} is added to the boons area (a boon with the trait Title is announced to the cards that hear it)`, read: ["code"] }),
  DealBurdens: () => ({ text: "Setup: the 4 set-aside copies of Longing for Home are distributed as equally as possible among the players, one copy at a time from the first player, and shuffled into each player's deck", read: [] }),
  RevealByCode: (i, ctx) => ({ text: `the first player reveals the set-aside ${nameOfCode(i.code, ctx)} as an encounter card (nothing when none is set aside)`, read: ["code"] }),
  BuildRiddleDeck: () => ({ text: "the Riddle cards wherever they lie out of play are shuffled into the Riddle Deck", read: [] }),
  RevealRiddle: () => ({ text: "the top card of the Riddle Deck goes to the victory display, and its title is what the players spell", read: [] }),
  NoteRiddled: () => ({ text: "the last picked card was exhausted for the riddle: the letters of its title join the acting player's attempt", read: [] }),
  ScoreRiddle: () => ({ text: "the acting player raises their threat by 1 for each letter of the title they lack (a letter counts as often as the title holds it); then the next player starts again", read: [] }),
  RemoveRiddleDeck: () => ({ text: "the Riddle Deck leaves the game and the cards exhausted for the riddles are forgotten", read: [] }),
  PlacePoison: (i) => ({ text: `${i.target === "subject" ? "the card the answered event is about" : i.target === "defender" ? "the defending character" : "the picked card"} gets ${typeof i.amount === "number" ? i.amount : 1} poison token${i.amount === 1 || i.amount === undefined ? "" : "s"} (a character in play only; each token takes 1 hit point from it)`, read: ["amount", "target"] }),
  RemovePoison: (i) => ({ text: `${typeof i.amount === "number" ? `up to ${i.amount}` : "every"} poison token${i.amount === 1 ? "" : "s"} leave${i.amount === 1 ? "s" : ""} the picked character`, read: ["amount"] }),
  ReplacePoisonWithDamage: () => ({ text: "each poison token on a character becomes a damage token on it (put there, not dealt: nothing cancels it)", read: [] }),
  DistributeBarrels: (i) => ({ text: `the acting player puts ${str(i.amount)} barrel tokens, one at a time, on the player cards they control in play (their heroes, allies and attachments)${typeof i.left === "number" ? ` (engine use: ${i.left} left)` : ""}`, read: ["amount", "left"] }),
  ClearBarrels: () => ({ text: "every barrel token leaves the game", read: [] }),
  NameCardType: () => ({ text: "the acting player names a card type", read: [] }),
  DiscardTopMatching: () => ({ text: "the acting player discards the top card of their deck; the condition typeMatched tells whether it has the type named", read: [] }),
  MoveFromStagePile: (i, ctx) => ({ text: `from ${stageWords(i.stage)}, each ${[i.type, i.trait ? `with the trait ${str(i.trait)}` : null, i.exceptTrait ? `without the trait ${str(i.exceptTrait)}` : null, i.code ? `named ${nameOfCode(i.code, ctx)}` : null].filter(Boolean).join(" ") || "card"} ${i.to === "staging" ? "is added to the staging area" : i.to === "setAside" ? "is set aside" : "stays"}`, read: ["stage", "to", "type", "trait", "exceptTrait", "code"] }),
  SearchStagePile: (i) => ({ text: `the acting player chooses ${str(i.count)} ${i.type ? str(i.type) : "card"}${i.count === 1 ? "" : "s"}${i.trait ? ` with the trait ${str(i.trait)}` : ""}, each with a different title, from ${stageWords(i.stage)} and engages them${typeof i.left === "number" ? ` (engine use: ${i.left} left to choose)` : ""}${Array.isArray(i.taken) ? ` (engine use: ${i.taken.length} already taken)` : ""}`, read: ["stage", "count", "type", "trait", "left", "taken"] }),
  AttackPickedCharacter: () => ({ text: "this enemy makes an immediate attack against the controller of the picked character, which must be declared as the defender", read: [] }),
  NoteMerrymaking: () => ({ text: "the table notes whether this is the first time this card is revealed in this phase of this round (the condition firstMerry)", read: [] }),
  AttachLongingToPicked: () => ({ text: "this card, from a hand or a discard pile, attaches to the picked hero as a Condition attachment under its owner's control", read: [] }),
  NoteBolgSeats: () => ({ text: "the players with no Army enemy engaged now are the ones this enemy is considered engaged with until the end of the combat phase", read: [] }),
};

export const ALEP_HOBBIT_SAMPLES: Samples = {
  CreateStagePiles: [{ verb: "CreateStagePiles" }],
  AdvanceStageFromPile: [{ verb: "AdvanceStageFromPile" }],
  MoveToStagePile: [{ verb: "MoveToStagePile", stage: 6, traits: ["Goblin", "Warg"] }],
  BuildFinalDeck: [{ verb: "BuildFinalDeck" }],
  TriggerResolution: [{ verb: "TriggerResolution", scope: "inPlay" }, { verb: "TriggerResolution", scope: "mainQuest", remaining: ["i1"] }],
  FlipToFront: [{ verb: "FlipToFront" }],
  HoldStageFaceup: [{ verb: "HoldStageFaceup" }],
  FlipHeldStage: [{ verb: "FlipHeldStage" }],
  EarnBoon: [{ verb: "EarnBoon", code: "503011" }],
  DealBurdens: [{ verb: "DealBurdens" }],
  RevealByCode: [{ verb: "RevealByCode", code: "503062" }],
  BuildRiddleDeck: [{ verb: "BuildRiddleDeck" }],
  RevealRiddle: [{ verb: "RevealRiddle" }],
  NoteRiddled: [{ verb: "NoteRiddled" }],
  ScoreRiddle: [{ verb: "ScoreRiddle" }],
  RemoveRiddleDeck: [{ verb: "RemoveRiddleDeck" }],
  PlacePoison: [{ verb: "PlacePoison" }, { verb: "PlacePoison", amount: 2, target: "subject" }, { verb: "PlacePoison", amount: 3, target: "defender" }],
  RemovePoison: [{ verb: "RemovePoison" }, { verb: "RemovePoison", amount: 1 }, { verb: "RemovePoison", amount: 2 }],
  ReplacePoisonWithDamage: [{ verb: "ReplacePoisonWithDamage" }],
  DistributeBarrels: [{ verb: "DistributeBarrels", amount: 13 }, { verb: "DistributeBarrels", amount: 13, left: 4 }],
  ClearBarrels: [{ verb: "ClearBarrels" }],
  NameCardType: [{ verb: "NameCardType" }],
  DiscardTopMatching: [{ verb: "DiscardTopMatching" }],
  MoveFromStagePile: [{ verb: "MoveFromStagePile", stage: 6, to: "staging", type: "enemy", trait: "Stage 3", exceptTrait: "Army" }, { verb: "MoveFromStagePile", stage: 6, to: "staging", code: "503068" }, { verb: "MoveFromStagePile", stage: 6, to: "setAside", type: "objective" }],
  SearchStagePile: [{ verb: "SearchStagePile", stage: 6, count: 2, trait: "Army", type: "enemy" }, { verb: "SearchStagePile", stage: 6, count: 1, left: 1, taken: ["i1"] }],
  AttackPickedCharacter: [{ verb: "AttackPickedCharacter" }],
  NoteMerrymaking: [{ verb: "NoteMerrymaking" }],
  AttachLongingToPicked: [{ verb: "AttachLongingToPicked" }],
  NoteBolgSeats: [{ verb: "NoteBolgSeats" }],
};

// The words of each `is` of the condition kind `hobbit`; `min` is read where the words use it.
const HOBBIT_IS: Readonly<Record<string, (min: unknown) => string>> = {
  riddleDeck: () => "the Riddle Deck is still in the game",
  riddleCards: () => "the Riddle Deck holds a card",
  boonsAtLeast: (min) => `B, the number of boons in the boons area, is at least ${str(min)}`,
  boonsBelow: (min) => `B, the number of boons in the boons area, is below ${str(min)}`,
  progressAtLeast: (min) => `the main quest stage holds at least ${str(min)} progress`,
  lowProgress: () => "the main quest stage holds fewer progress tokens than twice the number of characters (heroes and allies) in play",
  allUnique: () => "every character in play is unique",
  allUnrestricted: () => "no attachment in play has the keyword Restricted",
  typeMatched: () => "the card just discarded has the type the acting player named",
  firstMerry: () => "this is the first time this card is revealed in this phase of this round",
  mustBoth: () => "B is at least 4 and the picked player is the acting player",
  mayChoose: () => "B is below 4 or the picked player is not the acting player",
};

export const ALEP_HOBBIT_CONDITIONS: ConditionTemplates = {
  hobbit: (c) => {
    const words = typeof c.is === "string" ? HOBBIT_IS[c.is] : undefined;
    return { text: words ? words(c.min) : `The Hobbit's ${str(c.is)}`, read: c.is === "boonsAtLeast" || c.is === "boonsBelow" || c.is === "progressAtLeast" ? ["is", "min"] : ["is"] };
  },
};

export const ALEP_HOBBIT_CONDITION_SAMPLES: Samples = {
  hobbit: Object.keys(HOBBIT_IS).map((is) => ({ kind: "hobbit", is, ...(is === "boonsAtLeast" || is === "boonsBelow" || is === "progressAtLeast" ? { min: 4 } : {}) })),
};

/** The words of the pick key `hobbit` (src/catalog/pick/alep-fields.ts). */
export function hobbitPickWords(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const words: Readonly<Record<string, string>> = {
    riddled: "that was exhausted for Riddles in the Dark and is still exhausted",
    poisoned: "with at least 1 poison token",
    mostPoisoned: "that is ready and has the most poison tokens among the ready cards (every ready card when none is poisoned)",
    inBoons: "in the boons area",
    needsBarrels: "that needs barrel tokens: a hero that is not a Baggins hero with fewer than 2, an ally or a player attachment with none",
    topWillpower: "that has the highest Willpower among the heroes its controller controls",
  };
  return words[value] ?? null;
}
