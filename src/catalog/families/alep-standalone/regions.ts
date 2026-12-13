// The vocabulary of the Middle-earth Map of The Nine are Abroad (docs/scenarios/alep-standalone-scenarios/the-nine-are-abroad.md, Readings): the regions, what lies on them, the tokens, the moves of the group and the rumors. Rules: alep.middle-earth-map, alep.exploring-middle-earth,
// alep.investigate-rumors. The alep-standalone family spreads these lists into its own; src/rules/families/alep-standalone/regions/ runs and reads them.
import { z } from "zod";

import { positiveAmountSchema } from "../../effect-schema-amount.ts";
import { when } from "../../effect-schema-conditions.ts";
import { verbFlags } from "../../verb-flags.ts";

const direction = z.enum(["north", "south", "east", "west", "northeast", "southeast", "southwest", "northwest"]);
const code = z.string().min(1);
// Where a card is placed: the group's current region, the region of the event answered (a token or a card placed there), a region by its code, a region with a Trait and no copy of the card on it (the first player chooses), the border of two regions or the side of a region off the grid.
const placement = z.union([
  z.literal("current"),
  z.literal("event"),
  z.strictObject({ code }),
  z.strictObject({ trait: z.string().min(1) }),
  z.strictObject({ between: z.tuple([code, code]) }),
  z.strictObject({ beside: z.strictObject({ code, side: z.enum(["west", "east"]) }) }),
]);

export const REGION_VERBS = [
  // "Assemble the Middle-earth Map" (501011:A:1; alep.middle-earth-map): the set-aside Region cards go to the map, ten regions in a grid of 3 by 4.
  verbFlags(z.strictObject({ verb: z.literal("AssembleMap"), ...when }), { setupRuns: "top" }),
  // "Place 1 progress token on the region that shares a Trait with the greatest number of heroes" (501011:A:1; alep.faq-the-nine-are-abroad-region-tie): the mark of the group's current region. The first player chooses among a tie.
  z.strictObject({ verb: z.literal("PlaceStartRegion"), ...when }),
  // "Place this card on Eriador" and its kin (alep.faq-the-nine-are-abroad-revealing): `card` (the source by default, or the last picked card) lies on the region `where` names, or beside or between regions. A trait region is chosen by the first player among the regions
  // without a copy of the card; none left leaves the card on no region. `track`: the card is the Nazgûl enemy stage 1B placed ("the Nazgûl enemy that entered play last").
  z.strictObject({ verb: z.literal("PlaceOnRegion"), card: z.enum(["self", "picked"]).optional(), where: placement, track: z.literal(true).optional(), ...when }),
  // Resource tokens on a region (alep.exploring-middle-earth): on the current region, on the region of the event, or on the region the actor chooses among those next to the current one in the directions named (an edge offers nothing). A region that holds a third token is announced
  // (`regionHoldsThree`). `code`: the region with that code instead.
  z.strictObject({ verb: z.literal("PlaceRegionTokens"), amount: z.number().int().positive(), where: z.union([z.literal("current"), z.literal("event"), z.strictObject({ oneOf: z.array(direction).min(1) }), z.strictObject({ code })]), ...when }),
  // Takes the tokens off the region of the event or every region (501011:B:1, 501012:A:1).
  z.strictObject({ verb: z.literal("RemoveRegionTokens"), amount: z.number().int().positive().optional(), on: z.enum(["event", "every"]), ...when }),
  // "Move 1 resource token from your current region to a neighboring region" (501015:A:3): the actor chooses a region north, east, south or west of the current one.
  z.strictObject({ verb: z.literal("MoveRegionToken"), ...when }),
  // The group moves from its current region to `to` without paying (The Carrock: any other region; Charter the Dream-chaser: a Coastland region other than this one, `trait`). The move is announced (`groupMoved`).
  z.strictObject({ verb: z.literal("MoveCurrentRegion"), to: z.union([z.literal("any"), z.strictObject({ trait: z.string().min(1) })]), ...when }),
  // "Your group investigates rumors" (alep.investigate-rumors): with a ready character the players must begin; each pass exhausts one ready character to discard the top X cards of the encounter deck, and the discarded cards with a Rumor effect are set aside. The players stop when they choose,
  // the first player chooses one set-aside card, all of them are discarded and the chosen card's Rumor effect resolves. A card in play with a Forced effect on `investigationBegins` replaces it.
  verbFlags(z.strictObject({ verb: z.literal("InvestigateRumors"), ...when }), { runsInFrame: true }),
  // "Trigger this card's shadow effect" (alep.faq-501014): the shadow effect of `of` resolves outside an attack for the player `by` names as the defending player (an instruction that names the attacking enemy does nothing).
  verbFlags(z.strictObject({ verb: z.literal("ResolveShadowEffect"), of: z.enum(["self", "subject", "picked", "witchKing"]), by: z.enum(["actor", "eachPlayer", "firstPlayer"]), ...when }), { runsInFrame: true }),
  // "Reveal the bottommost location in the encounter discard pile" (501015:A:2): the lowest card of the type in the encounter discard pile is revealed as an encounter card.
  z.strictObject({ verb: z.literal("RevealBottomOfDiscard"), type: z.literal("location"), ...when }),
  // "Attach the set aside Chief of the Nine objective to the Nazgûl enemy that entered play last" (501012:A:1): the set-aside card with the code attaches to the last Nazgûl enemy stage 1B placed.
  z.strictObject({ verb: z.literal("AttachSetAsideToLastNazgul"), code, ...when }),
  // "Deal 1 damage to its attached character" (501045:A:3): the card the last picked attachment is attached to takes `amount` damage from the encounter card. Nothing with no picked attachment.
  z.strictObject({ verb: z.literal("DamageHostOfPicked"), amount: z.number().int().positive(), ...when }),
  // "Add progress to the main quest (bypassing any active locations)" (501038:A:2): the main quest card takes `amount` at once, with the locations on the current region taking none of it.
  z.strictObject({ verb: z.literal("MainQuestProgress"), amount: positiveAmountSchema, ...when }),
  // The first player divides `amount` progress among the locations on the current region (engine use: the frame quest.ts pushes; `shares` are the shares chosen so far; families/alep-standalone/regions/progress.ts).
  z.strictObject({ verb: z.literal("SplitRegionProgress"), amount: z.number().int().positive(), shares: z.array(z.number().int().min(0)).optional() }),
] as const;

export const REGION_TRIGGERS = [
  // A resource token was placed on a region (the event's subject: the region), a third one (`regionHoldsThree`), and the group moved between two regions (subject: the region it moved to, other: the one it left).
  "regionTokenPlaced",
  "regionHoldsThree",
  "groupMoved",
  // The Rumor effect of a card the players chose when they investigated rumors (heard by the chosen card alone; the verb InvestigateRumors runs the records of this trigger in a frame).
  "rumorChosen",
  // Heard by the card in play whose record replaces the investigation: the group would investigate rumors (501012:B:2). The verb InvestigateRumors runs those records in a frame instead of investigating.
  "investigationBegins",
] as const;

export const REGION_FLAGS = [
  // On the table: no Response can cancel the Black Speech effects ("Black Speech card effects cannot be canceled", 501051:A:3; modelled on `sharkeyUncancelable`).
  "blackSpeechUncancelable",
  // On the table (501014:A:1, Shadows of Terror): Nazgûl enemies are immune to player card effects in every zone, the encounter deck and its discard pile included (alep.faq-501014).
  "nazgulImmuneAnywhere",
  // On an enemy until the end of the round: it was on the group's current region at some point of the round, so it may be optionally engaged and makes engagement checks (engine use; families/alep-standalone/regions/round.ts). On the table `regionMoved`: the free move of the round is used.
  // On an enemy (the Witch-king, 501013:A:1): its attacks are immune to sentinel, so only the attacked player's characters defend them (families/alep-standalone/regions/hooks.ts).
  "immuneToSentinel",
  // On an enemy: it was dealt a shadow card with a shadow effect this round (501028:A:2, Pursuing Wargs). On an enemy (501031:A:2): characters attacking it use their Willpower in place of their Attack, as against a Spectral enemy.
  "shadowEffectDealt",
  "attackedByWillpower",
  "regionMet",
  "regionMoved",
] as const;
