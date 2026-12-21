// The vocabulary of The Mirror of Galadriel (docs/scenarios/alep-standalone-scenarios/the-mirror-of-galadriel.md, The Mirror of Galadriel): the four module objectives chosen at Setup, the Wave and Villain decks and their reveal at the staging step. Rules: alep.the-mirror-of-galadriel-modular,
// alep.faq-the-mirror-of-galadriel-decks. The alep-standalone family spreads these lists into its own; src/rules/families/alep-standalone/mirror/ runs and reads them.
import { z } from "zod";

import { positiveAmountSchema } from "../../effect-schema-amount.ts";
import { when } from "../../effect-schema-conditions.ts";
import { verbFlags } from "../../verb-flags.ts";

const code = z.string().min(1);
const wave = z.enum(["wave1", "wave2", "villain"]);

export const MIRROR_VERBS = [
  // Before Player Setup (505005:A:1): the first player chooses the Scenario, the Villain, the Wave 1 and the Wave 2 objective among the objectives the box deals (a Wave objective whose cards the app holds), one question for each.
  // `RemoveUnchosenObjectives`: every other Scenario, Villain and Wave objective leaves the game. `ResolveChosenObjectives`: the Setup effects of the four chosen objectives resolve in that order.
  verbFlags(z.strictObject({ verb: z.literal("ChooseModuleObjectives"), ...when }), { setupRuns: "top" }),
  z.strictObject({ verb: z.literal("RemoveUnchosenObjectives"), ...when }),
  z.strictObject({ verb: z.literal("ResolveChosenObjectives"), ...when }),
  // "Search your collection for the 8 enemies in the Plundering Goblins encounter set. Shuffle them together to create the Wave 1 deck. Set this card aside, then flip it over" (505022:A:1): the app tracks no collection, so the record lists the cards (`codes`, a code once for each copy).
  // `aside` are set aside out of play (one copy each), `bottom` goes under the shuffled deck. The source objective is set aside, side B up. Every code named is loaded with the world (src/campaign/world.ts, collectionTaken).
  verbFlags(z.strictObject({ verb: z.literal("BuildWaveDeck"), wave: z.enum(["wave1", "wave2"]), codes: z.array(code).min(1), aside: z.array(code).optional(), bottom: z.array(code).optional(), ...when }), { collection: "card" }),
  // "Set aside Sauron from The Mirror of Galadriel - Sauron encounter set. Shuffle the remaining cards of that encounter set together to create the Villain deck" (505043:A:1): the set-aside cards of the set but `except` make the Villain deck, facedown and shuffled.
  z.strictObject({ verb: z.literal("BuildVillainDeck"), set: z.string().min(1), except: code, ...when }),
  // "Reveal the set-aside Wave 1 card" (505006:A:1): the first player reveals the chosen objective of the wave (or Villain), now showing its side B. `SetCurrentWave`: "make the Wave 1 deck the current wave deck".
  z.strictObject({ verb: z.literal("RevealWaveObjective"), wave, ...when }),
  z.strictObject({ verb: z.literal("SetCurrentWave"), wave, ...when }),
  // "Shuffle the Wave 1 deck and the encounter discard pile into the encounter deck" (505007:A:1): the deck is emptied into the encounter deck with the discard pile, and the encounter deck is shuffled.
  z.strictObject({ verb: z.literal("ShuffleWaveIntoEncounter"), wave, ...when }),
  // "Flip this card over and add it to the staging area" (505020:A:1, 505043:A:1): the source Scenario or Villain objective shows side B and lies in the staging area.
  z.strictObject({ verb: z.literal("FlipIntoStaging"), ...when }),
  // Retreat X (alep.the-mirror-of-galadriel-retreat): the acting player places X progress on their active location, and what it cannot take on the main quest. X is the final value (0 does nothing). The game holds one shared active location until the per-player ones are built.
  z.strictObject({ verb: z.literal("Retreat"), amount: positiveAmountSchema, ...when }),
  // Siege of Middle-earth (505019:A:2): the acting player reveals the top card of the current wave deck as if from the encounter deck, and may then engage it if it is an enemy. A card of the deck that is not an enemy stays where it was revealed.
  // `OfferWaveEngage` and `EngageWaveCard` are engine use (`id` the revealed card): the question and its answer.
  z.strictObject({ verb: z.literal("RevealFromWaveDeck"), ...when }),
  z.strictObject({ verb: z.literal("OfferWaveEngage"), id: z.string().min(1), ...when }),
  z.strictObject({ verb: z.literal("EngageWaveCard"), id: z.string().min(1), ...when }),
] as const;

export const MIRROR_TRIGGERS = [] as const;

export const MIRROR_FLAGS = [] as const;
