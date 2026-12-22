// The verbs, triggers and stat flags only Fangs in the Dark (fangs-in-the-dark) adds to effect records. fellsummer.ts spreads them into the family's manifest; src/rules/families/fellsummer/fangs/ runs them. A verb that pushes effects or asks a player in a
// Shadow line is flagged `runsInFrame`, one a quest card's Setup uses `setupRuns` (../../verb-flags.ts). Each entry has a comment that says what the engine does.
import { z } from "zod";

import type { VerbSchema } from "../../family-manifest.ts";
import { when } from "../../effect-schema-conditions.ts";
import { verbFlags } from "../../verb-flags.ts";

export const VERBS = [
  // "Create the Bree-landers deck and the play area containing Wolfsbane Jack" (309071:A:1; alep.bree-landers-deck): Jack and the Bree-landers objective go into the Bree-landers play area and the other set-aside cards of the set are shuffled into the Bree-landers deck.
  verbFlags(z.strictObject({ verb: z.literal("FangsBreeDeck"), ...when }), { setupRuns: "top" }),
  // "Look at the top 2 cards of the Bree-landers deck. Reveal one of them and put it into play. Put the other on the bottom of the deck" (309052:A:1, `look: 2`) and "reveal the top card of the Bree-landers deck" (309063:A:1, `look: 1`):
  // the card enters play in the Bree-landers play area (alep.bree-landers-player). The first player chooses among two. An empty deck: nothing (alep.bree-landers-deck).
  verbFlags(z.strictObject({ verb: z.literal("FangsRevealBree"), look: z.union([z.literal(1), z.literal(2)]), ...when }), { runsInFrame: true }),
  // A player, as the picked player for ActAs: `breeLanders` the Bree-landers player, nobody chooses; `unengaged` a player with no enemy engaged with them, the first player choosing (309066:A:1; the Bree-landers count). With none, no player is picked.
  verbFlags(z.strictObject({ verb: z.literal("FangsPickSeat"), which: z.enum(["breeLanders", "unengaged"]), ...when }), { runsInFrame: true }),
  // "Each engaged Wolf enemy engages the previous player" (309066:A:1; alep.previous-player): every enemy with `trait` engaged with a player engages the player before the acting one in turn order; one already with that player stays.
  z.strictObject({ verb: z.literal("FangsEngagePrevious"), trait: z.string().min(1), ...when }),
  // "When Girdley Island is explored, flip it over, reveal Orc-eyes and add him to the staging area" (309060:A:2): the source turns to side B, its own card (rules/core/side-b.ts), in the staging area, and side B's When Revealed effects resolve.
  verbFlags(z.strictObject({ verb: z.literal("FangsTurnOver"), ...when }), { runsInFrame: true }),
  // "Travel: Spend 2 resources from Wolfsbane Jack's resource pool" (309064:A:2): the pool of the Jack in play pays `amount`; with fewer, nothing is spent and the players cannot travel to the location (rr.travel).
  z.strictObject({ verb: z.literal("FangsSpendFromJack"), amount: z.number().int().positive(), ...when }),
  // "Search the encounter deck and discard pile for the enemy with the highest Attack and add it to the staging area" (309073:A:1): the highest printed Attack in the two; the acting player chooses among different titles that tie (the first player for the Bree-landers). Not revealed. With no enemy, nothing.
  verbFlags(z.strictObject({ verb: z.literal("FangsSearchHighestAttack"), ...when }), { runsInFrame: true }),
] as const satisfies readonly VerbSchema[];
export const TRIGGERS = [] as const satisfies readonly string[];
// `fangsOnlyGirdley` (held by the table): no location but Girdley Island can become the active location (309073:B:1). `fangsBreeLanders`: the marker of the Bree-landers objective (309051:A:1), whose rules the engine holds in the Bree-landers seat. `fangsPresentAtQuest`: the quest stage was in play when the quest phase began ("if this stage was in play for the entire phase", 309072:B:1, 309073:B:2).
export const FLAGS = ["fangsBreeLanders", "fangsPresentAtQuest", "fangsOnlyGirdley"] as const satisfies readonly string[];
