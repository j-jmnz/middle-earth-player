// The filters a search verb reads on the encounter deck and discard pile (SearchReveal, ShuffleIntoDeck and the verbs that take them).
import { z } from "zod";

// A card in the encounter deck or discard pile: by code, by printed title (any code: a Nightmare deck's copy is another card of the title, "a copy of Cursed Dead", 903919:A:3), by trait, and by printed type ("each Nazgûl enemy", 141027:A:1).
export const searchSelector = {
  code: z.string().min(1).optional(), title: z.string().min(1).optional(),
  trait: z.string().min(1).optional(),
  // A card with any one of these traits ("an Orc, Troll, or Nazgûl enemy", 146073:A:1).
  traits: z.array(z.string().min(1)).min(2).optional(),
  // A non-unique card ("searches the encounter deck and discard pile for a non-unique Undead enemy", 19111:A:1).
  nonUnique: z.boolean().optional(), unique: z.literal(true).optional(), // `unique`: a unique card ("a different unique location", 904801:A:3)
  // `encounter-side-quest`: "search the encounter deck and discard pile for an encounter side quest" (09049:A:2).
  type: z.enum(["enemy", "location", "treachery", "objective", "encounter-side-quest"]).optional(),
  // A card with the Safe keyword (Across the Ettenmoors, mec108.safe): "search the encounter deck and discard pile for a location with the safe keyword" (10077:A:2). With `type: "objective"` the pool's other objectives stay out. `highestAttack`: only the enemies found with the highest printed Attack (506091:A:2).
  safe: z.literal(true).optional(),
  highestAttack: z.literal(true).optional(),
  // The Wizard's Quest (51001:A:1, 51003:B:1): a printed cost at most `maxCost` (`maxCostMulti` with two or more players), any of the printed `types`, only the top `top` cards of the encounter deck. `byChallenge`: "the opposing team" finds it, so nobody is asked:
  // the card that gives the players the greatest challenge (docs/scenarios/standalone-scenarios/the-wizards-quest.md, The Wizard's Quest, reading 3): of enemies and locations the highest Threat (enemies: then the highest Attack), then the one nearest the top; of any other card the one nearest the top.
  maxCost: z.number().int().min(0).optional(), maxCostMulti: z.number().int().min(0).optional(), types: z.array(z.enum(["enemy", "location", "treachery"])).min(2).optional(), top: z.number().int().positive().optional(), byChallenge: z.literal(true).optional(),
};
