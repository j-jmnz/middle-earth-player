// The vocabulary of The Hobbit (docs/scenarios/alep-standalone-scenarios/alep-the-hobbit.md, Readings): the stage piles, the Adventure objective, the boons area and the Resolution effects a card triggers. Rules: alep.the-hobbit-quest-structure,
// alep.the-hobbit-stages, alep.the-hobbit-boons-area, alep.the-hobbit-resolution-effects. The alep-standalone family spreads these lists into its own; src/rules/families/alep-standalone/hobbit/ runs and reads them.
import { z } from "zod";

import { when } from "../../effect-schema-conditions.ts";
import { verbFlags } from "../../verb-flags.ts";

const code = z.string().min(1);
const stage = z.union([z.literal(2), z.literal(3), z.literal(4), z.literal(5), z.literal(6)]);

export const HOBBIT_VERBS = [
  // Setup: "Create 5 piles of faceup encounter cards: Stage 2, Stage 3, Stage 4, Stage 5, and Stage 6 by separating the encounter cards by their Stage X trait" (503001:A:1): each set-aside card with a Stage X Trait joins the pile of its stage; the game keeps the state of The Hobbit from here.
  verbFlags(z.strictObject({ verb: z.literal("CreateStagePiles"), ...when }), { setupRuns: "top" }),
  // "Return all Stage X cards that are in the encounter deck, discard pile, set aside, or in play to the Stage X pile, where X is the stage number of the main quest. Take the Stage X+1 pile, set the unique cards from that pile aside, and shuffle the non-unique cards from that pile into the encounter deck" (503024:A:1).
  // The step to the next stage is the verb AdvanceStage after it.
  z.strictObject({ verb: z.literal("AdvanceStageFromPile"), ...when }),
  // "Add all Goblin and Warg enemies in play to the Stage 6 pile" (503003:B:3): each enemy in play with one of the Traits goes to the pile of the stage.
  z.strictObject({ verb: z.literal("MoveToStagePile"), stage, traits: z.array(code).min(1), ...when }),
  // "Shuffle the non-unique cards from the Stage 3 and Stage 6 piles together to form the encounter deck" (503006:A:1).
  z.strictObject({ verb: z.literal("BuildFinalDeck"), ...when }),
  // "Trigger all Resolution effects in play" (503024:B:3) and "Trigger the Resolution effect on the main quest" (503057:A:1): each card in the scope with a Resolution record (the timing `resolution`) resolves it, the first player choosing the order (alep.the-hobbit-resolution-effects).
  // `remaining` is engine use.
  z.strictObject({ verb: z.literal("TriggerResolution"), scope: z.enum(["inPlay", "mainQuest"]), remaining: z.array(z.string()).optional(), ...when }),
  // "Flip this card over" on the Adventure objective's side B (503024:B:3): the source shows side A again and its When Revealed effects resolve.
  z.strictObject({ verb: z.literal("FlipToFront"), ...when }),
  // A constant marker on a quest stage ("Do not flip this card over", 503003:A:1): the stage shows side A, and works with the text printed on side A only, until FlipHeldStage.
  z.strictObject({ verb: z.literal("HoldStageFaceup"), ...when }),
  // "Flip this card over" on a stage that holds its face (503003:A:2): the stage shows side B and the When Revealed effects printed on side B resolve.
  z.strictObject({ verb: z.literal("FlipHeldStage"), ...when }),
  // "Earn Lucky Number" (alep.the-hobbit-boons-area): the set-aside boon with the code is added to the boons area; a Title boon announces `titleBoonEarned`.
  z.strictObject({ verb: z.literal("EarnBoon"), code, ...when }),
  // "Distribute the 4 set aside copies of Longing for Home as equally as possible among the players. Shuffle the distributed copies in their respective player's deck" (503002:A:1): one copy at a time from the first player, round the table.
  z.strictObject({ verb: z.literal("DealBurdens"), ...when }),
  // "Reveal the set-aside Great Eagles" (503013:A:1) and its kin: the set-aside card with the code is revealed by the first player as an encounter card; nothing with none set aside.
  z.strictObject({ verb: z.literal("RevealByCode"), code, ...when }),
  // Riddles in the Dark (503003:A:1, 503041:A:1; alep.faq-the-hobbit-riddles-examples). `BuildRiddleDeck`: the Riddle cards wherever they lie out of play are shuffled into the Riddle Deck. `RevealRiddle`: the top card goes to the victory display and its title is what the players spell.
  // `NoteRiddled`: the last picked card was exhausted for the riddle, so its title's letters join the acting player's attempt. `ScoreRiddle`: the acting player raises their threat by 1 for each letter of the title they lack (a letter counted as often as the title holds it), and the next player starts again.
  // `RemoveRiddleDeck`: the deck leaves the game and the cards exhausted for the riddles are forgotten.
  z.strictObject({ verb: z.literal("BuildRiddleDeck"), ...when }),
  z.strictObject({ verb: z.literal("RevealRiddle"), ...when }),
  z.strictObject({ verb: z.literal("NoteRiddled"), ...when }),
  z.strictObject({ verb: z.literal("ScoreRiddle"), ...when }),
  z.strictObject({ verb: z.literal("RemoveRiddleDeck"), ...when }),
  // Poison tokens (503004:A:1; the official poison family is another rule): "place 1 poison token on it" puts `amount` tokens (1 by default) on the picked card, the card the answered event is about (`subject`) or the defending character (`defender`); each token takes 1 hit point from the character.
  // `RemovePoison`: up to `amount` tokens (all with none) leave the picked character; `ReplacePoisonWithDamage` (503004:B:3): each token on a character becomes a damage token on it.
  z.strictObject({ verb: z.literal("PlacePoison"), amount: z.number().int().positive().optional(), target: z.enum(["picked", "subject", "defender"]).optional(), ...when }),
  z.strictObject({ verb: z.literal("RemovePoison"), amount: z.number().int().positive().optional(), ...when }),
  z.strictObject({ verb: z.literal("ReplacePoisonWithDamage"), ...when }),
  // "Each player distributes 13 barrel tokens among player cards they control" (503005:A:1): the acting player puts `amount` tokens one at a time on the player cards they control in play (`left` is engine use). `ClearBarrels` (503005:B:1): every barrel token leaves the game.
  z.strictObject({ verb: z.literal("DistributeBarrels"), amount: z.number().int().positive(), left: z.number().int().optional(), ...when }),
  z.strictObject({ verb: z.literal("ClearBarrels"), ...when }),
  // Smaug the Wealthy (503057:A:1): `NameCardType` the acting player names a card type, `DiscardTopMatching` they discard the top card of their deck and the condition `hobbit: typeMatched` tells whether it has the type named.
  z.strictObject({ verb: z.literal("NameCardType"), ...when }),
  z.strictObject({ verb: z.literal("DiscardTopMatching"), ...when }),
  // The Stage 6 pile (503006:A:1). `MoveFromStagePile`: the cards of the pile with the code, the Trait and the type go to the staging area or are set aside. `SearchStagePile`: the acting player chooses `count` cards of the pile with different titles and engages them (`left` and `taken` are engine use).
  z.strictObject({ verb: z.literal("MoveFromStagePile"), stage, to: z.enum(["staging", "setAside"]), code: code.optional(), trait: z.string().min(1).optional(), type: z.string().min(1).optional(), exceptTrait: z.string().min(1).optional(), ...when }),
  z.strictObject({ verb: z.literal("SearchStagePile"), stage, count: z.number().int().positive(), trait: z.string().min(1).optional(), type: z.string().min(1).optional(), left: z.number().int().optional(), taken: z.array(z.string()).optional(), ...when }),
  // "Crazy Cob makes an immediate attack against the ready character with the most poison tokens" (503052:A:1, alep.errata.503052): the source enemy attacks the controller of the picked character, which must be declared as the defender.
  z.strictObject({ verb: z.literal("AttackPickedCharacter"), ...when }),
  // Merrymaking Elves (503055:A:1): the effect notes whether this is the first time it is revealed this phase (the condition `hobbit: firstMerry`).
  z.strictObject({ verb: z.literal("NoteMerrymaking"), ...when }),
  // Longing for Home (503023:A:1): the source, in a hand or a discard pile, attaches to the picked hero as a Condition attachment under its owner's control.
  z.strictObject({ verb: z.literal("AttachLongingToPicked"), ...when }),
  // Bolg (503068:A:3): the players with no Army enemy engaged now are the ones it is considered engaged with until the end of the combat phase.
  z.strictObject({ verb: z.literal("NoteBolgSeats"), ...when }),
] as const;

export const HOBBIT_TRIGGERS = [
  // A Title boon was added to the boons area (subject: the boon); heard by every card ("Forced: After a Title boon is earned", 503023:A:2).
  "titleBoonEarned",
] as const;

export const HOBBIT_FLAGS = [
  // On Bolg (503068:A:3): during the combat phase each player with no Army enemy engaged is considered engaged with it (core/engaged.ts, hobbit/hooks.ts bolgEngages).
  "engagedWithUnarmied",
] as const;
