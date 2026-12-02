// The uncharted family (phase 41, The Fate of Númenor): the Uncharted deck and its double-sided locations (dcce.uncharted, dcce.uncharted-deck), the objective ally Calphon, the
// bottom of a deck, and the Campaign Setup choices of the campaign card 11179. Simple verbs; effect-schema-verbs.ts composes them and src/rules/families/uncharted/index.ts runs them (the
// helpers are beside it in src/rules/families/uncharted/). The rules are the Dream-chaser Campaign Expansion rulebook (dcce.*, data/rules/entries.json).
import { z } from "zod";

import type { CatalogFamily } from "../family-manifest.ts";
import { positiveAmountSchema } from "../effect-schema-amount.ts";
import { phaseNameSchema, when } from "../effect-schema-conditions.ts";
import { verbFlags } from "../verb-flags.ts";

const who = z.enum(["actor", "firstPlayer", "picked"]);

const VERBS = [
  // Setup: "Prepare the Uncharted deck" (dcce.uncharted-deck). The double-sided locations dealt as the Uncharted deck are shuffled, each Lost Island side up.
  verbFlags(z.strictObject({ verb: z.literal("PrepareUnchartedDeck"), ...when }), { setupRuns: "top" }),
  // "Add N copies of Lost Island from the top of the Uncharted deck to the staging area" (11025:A:1, 11025:B:3, 11026:A:1, 11035:A:2): the top `count` cards of the deck join the
  // staging area without being revealed, Lost Island side up. The Uncharted deck is not shuffled by this verb.
  z.strictObject({ verb: z.literal("AddLostIslands"), count: positiveAmountSchema, ...when }),
  // "Add Shrine to Morgoth to the staging area, Lost Island side faceup" (11026:A:1): the card with this code, set aside, joins the staging area on its Lost Island side.
  z.strictObject({ verb: z.literal("AddSetAsideLostIsland"), code: z.string().min(1), ...when }),
  // "Remove all progress from each Uncharted location in the staging area and shuffle them so that the players do not know which one is which" (11026:A:1, 11035:A:2): each
  // Lost Island in the staging area loses its progress and the seed shuffles their places in the staging area among themselves.
  z.strictObject({ verb: z.literal("ScrambleUncharted"), turnSubject: z.literal(true).optional(), ...when }),
  // "Flip it over" (11030:B:3 and the other Lost Island sides, dcce.uncharted): the card (the source by default) turns to its other side, loses all progress, and is announced
  // as flipped over, which the Forced effects "After ~ is flipped over while active" hear.
  // `back`: the location turns to its Uncharted side, not the location side: it loses all progress and the player cards attached to it (that side cannot have them), and nothing is announced ("flip each adjacent location to its 'Lost Island' or 'Edge of the Temple' side", 905107:A:2).
  z.strictObject({ verb: z.literal("FlipUncharted"), target: z.enum(["self", "picked", "subject"]).optional(), back: z.literal(true).optional(), ...when }),
  // "Look at its facedown side" (11030:B:4, 11032:A:1): the actor sees the other side of a Lost Island, the card itself (or the picked one), in a look window; the card stays
  // facedown and none of the Forced effects of its other side happen (dcce.uncharted). `remove`: this much progress is first taken off the card ("Remove 4 progress from Lost
  // Island to look at its facedown side").
  z.strictObject({ verb: z.literal("LookAtFacedown"), target: z.enum(["self", "picked"]).optional(), remove: z.number().int().positive().optional(), ...when }),
  // "Add progress to Explore the Island equal to that location's printed quest points" (11025:B:2): the quest card's own effect, which puts progress on the current quest card
  // even where the quest card says no other progress can be placed on it (a quest effect, not a player card effect or the quest phase). A full stage advances.
  z.strictObject({ verb: z.literal("AddStageProgress"), amount: positiveAmountSchema, ...when }),
  // Setup: "Prepare the Grotto deck" (12092:A:1, dcce.grotto-deck): the double-sided locations the scenario dealt as its Grotto deck are shuffled; each lies Grotto side faceup and its
  // Underwater side is never looked at before a flip. The Shrine to Morgoth is set aside by the scenario's piles.
  verbFlags(z.strictObject({ verb: z.literal("PrepareGrottoDeck"), ...when }), { setupRuns: "top" }),
  // "Add the top 2 locations from the Grotto deck to the staging area, Grotto side faceup" (12092:A:1, 12092:B:2), and with `flip`, "and flip that location to its Underwater side" (12108:A:1): the
  // top `count` cards of the Grotto deck join the staging area without being revealed; each is then flipped, losing the progress it has (none yet), and announced as flipped over.
  z.strictObject({ verb: z.literal("AddFromGrottoDeck"), count: positiveAmountSchema, flip: z.boolean().optional(), ...when }),
  // "Flip it to its Underwater side" (12098:A:2, 12099:A:1, 12100:A:2), "flip Shrine to Morgoth to its Underwater side, without removing its progress tokens" (12094:A:2): a double-sided location whose two
  // sides are two cards (dcce.grotto-deck) shows its other side. Flipping removes all progress from it (dcce.grotto-deck) unless `keepProgress`; the flip is announced like FlipUncharted's. Nothing
  // happens while the table holds noFlipActive and the card is the active location (12105:A:1).
  z.strictObject({ verb: z.literal("FlipDoubleSided"), target: z.enum(["self", "picked", "subject"]).optional(), keepProgress: z.boolean().optional(), ...when }),
  // "Resolve its Forced effect as if it is the end of the quest phase" (12105:A:1): the active location hears the end of `phase` now. Only its own Forced effects (and Responses) answer, and their conditions read `phase`.
  z.strictObject({ verb: z.literal("ResolveActiveForced"), phase: phaseNameSchema, ...when }),
  // "Return an Underwater location from the victory display to the bottom of the Grotto deck, Grotto side faceup" (905209:A:2): the last picked card goes to the bottom of the Grotto deck on its Grotto side, bare of tokens. With none picked the part of the effect did not resolve (rr.then).
  z.strictObject({ verb: z.literal("PutOnGrottoBottom"), ...when }),
  // Setup: "The first player takes control of Calphon" (11025:A:1): the set-aside copy of the card with this name comes into play, ready, under the first player.
  // `withCard`: under the control of the player who controls the card in play with this name instead ("Put Calaerion into play under the control of the player with the Dream-chaser", 11191:A:2).
  // `to: "lastPlayer"`: the last player takes control of it instead of the first ("the last player takes control of Na'asiyah", 12092:A:1).
  // `to: "anyPlayer"`: "Put Gavin into play under any player's control" (11209:A:3): the first player chooses which player takes it (the only player takes it without being asked).
  // `to: "actor"`: the player who uses the effect takes it ("Take control of 1 set aside copy of Dol Amroth Warship", 12136:A:3).
  verbFlags(z.strictObject({ verb: z.literal("PutSetAsideInPlay"), name: z.string().min(1), withCard: z.string().min(1).optional(), to: z.enum(["firstPlayer", "lastPlayer", "anyPlayer", "actor"]).optional(), ...when }), { setupRole: "afterSetup", setupRuns: "top" }),
  // Campaign Setup: "Attach Spyglass to Calphon" (11179:A:2): the set-aside copy of the card with this code is attached to the card in play with that name. A card dealt on its
  // Upgraded side stays so. `uncontrolled`: the card lies attached, controlled by nobody, not revealed, wherever its host lies (the staged Stone of Erech with Derufin attached, 50302:A:1), not in a play area. `claimed` (with `uncontrolled`): it is a claimed objective lying on its host, so a host that leaves play lets it return to the staging area when its text says so (`returnsToStagingArea`; Gríma on The Islet, 07059:A:1).
  verbFlags(z.strictObject({ verb: z.literal("AttachSetAsideTo"), code: z.string().min(1), to: z.string().min(1), uncontrolled: z.literal(true).optional(), claimed: z.literal(true).optional(), ...when }), { setupRole: "afterSetup" }),
  // Campaign Setup: "For each character in play, its controller may deal 1 damage to it to reduce their threat by 1" (11179:A:2). In player order, each character in play is
  // offered to its controller (trade or keep); a trade deals `damage` to it and lowers that player's threat by `threat`. `character` is engine use: the character being decided.
  verbFlags(z.strictObject({ verb: z.literal("TradeDamageForThreat"), damage: z.number().int().positive(), threat: z.number().int().positive(), character: z.string().optional(), ...when }), { setupRole: "afterSetup" }),
  // The campaign card stays beside the quest deck while the scenario is played, because a card of the scenario places resources on it (Revenant, 11181:A:4) and its Resolution
  // counts them (11179:B:4). Changes nothing when it runs; rules/families/burden/campaign.ts reads it.
  z.strictObject({ verb: z.literal("KeepCampaignCard"), ...when }),
  // "Place 1 resource on the campaign card" (11181:A:4): the campaign card in play gains `amount` resource tokens.
  z.strictObject({ verb: z.literal("AddCampaignResource"), amount: positiveAmountSchema, ...when }),
  // "Look at the bottom card of your deck" / "the bottom 5 cards" (110013:A:2, 110013:B:3): the deck of the actor, of the first player (`firstPlayer`, 904709:A:1: whoever attacks) or of the last picked player (`picked`), shown in a look
  // window. The cards shown are the ones the effect looked at, the bottom one the picked card, so a Pick with `looked` and SwapPicked can switch one with a card in hand.
  z.strictObject({ verb: z.literal("LookAtBottom"), count: positiveAmountSchema.optional(), deck: z.enum(["own", "picked", "encounter", "firstPlayer"]).optional(), ...when }),
  // "Discard the bottom card of your deck" (11033:A:2, 11034:A:1, 11071:A:2, 11070:A:2): the bottom card of the deck of `who` (the actor; the first player) goes to its owner's discard pile, announced as discarded from the deck, and the effect remembers it, so the condition `discardedCost` can read its printed cost.
  verbFlags(z.strictObject({ verb: z.literal("DiscardBottom"), who: z.enum(["actor", "firstPlayer"]).optional(), ...when }), { runsInFrame: true }),
  // "Then, he discards each card in his hand with a printed cost higher than that of the discarded card" (11034:A:1): from the hand of `who`, each card whose printed cost is higher
  // than that of the card DiscardBottom discarded goes to its owner's discard pile.
  z.strictObject({ verb: z.literal("DiscardCostlier"), who: who.exclude(["picked"]).optional(), ...when }),
  // "Discard the top X cards of the encounter deck" (11073:A:1): the top `count` cards go to the encounter discard pile, face up, and are the cards the effect looked at (a Shadow effect with it runs in a frame, which holds them, 904307:A:2). With `reset` a deck that runs out during the quest phase is reset (the discard pile shuffled into it, rr.running-out-of-cards)
  // and the discard goes on from the new deck ("Discard the top 5 cards of the encounter deck", 10097:A:1; faq.last-encounter-card).
  verbFlags(z.strictObject({ verb: z.literal("DiscardEncounterTop"), count: positiveAmountSchema, reset: z.literal(true).optional(), ...when }), { runsInFrame: true }),
  // "Each player adds an Undead enemy discarded by this effect to the staging area" (11073:A:1): in player order, each player adds one card of this trait and type among the
  // cards DiscardEncounterTop discarded and that are still in the encounter discard pile, choosing among them (`seat` is engine use: the player adding now). With `own` only the actor adds one, among the cards the actor's own discard looked at ("each player discards ... and chooses an Undead
  // enemy he discarded in this way", 10097:A:1: run inside ForEachPlayer).
  z.strictObject({ verb: z.literal("StageLooked"), trait: z.string().min(1), type: z.enum(["enemy"]), own: z.literal(true).optional(), seat: z.number().int().min(0).optional(), ...when }),
  // "Each player must exhaust a character he controls" (11033:A:1): in player order, each player chooses one of the ready characters they control to exhaust, the card choosing
  // for itself when there is one; a player with none exhausts nothing (`seat` is engine use: the player exhausting now).
  z.strictObject({ verb: z.literal("EachExhaustsOne"), seat: z.number().int().min(0).optional(), ...when }),
  // "Look at a shadow card. You may discard it." (11180:B:3): the shadow card dealt to the last picked enemy has been looked at; the actor chooses to discard it or keep it.
  z.strictObject({ verb: z.literal("MayDiscardShadow"), ...when }),
  // "The players, as a group, must remove characters with a total of at least X Willpower from the quest" (11075:A:1): the first player removes committed characters of any
  // player, one at a time, until their Willpower adds up to `amount` or none is left (`left` is engine use: the Willpower still to remove).
  z.strictObject({ verb: z.literal("RemoveWillpowerFromQuest"), amount: positiveAmountSchema, left: z.number().int().min(0).optional(), ...when }),
  // "Choose an Uncharted location in the staging area and flip it over. If it has a Forced effect, resolve it as if that location were active. If it does not have a Forced effect, switch it with the active location, if able" (904712:A:1, Nightmare):
  // the last picked Lost Island turns to its real side and loses its progress; when that side has a Forced effect for being flipped over, it resolves as if the location were active (the event carries `asActive`), else the card becomes the active location and the
  // one that was active returns to the staging area (nothing moves with no active location).
  z.strictObject({ verb: z.literal("FlipUnchartedAsActive"), ...when }),
  // "Choose and remove characters from the attack until only X or fewer characters are attacking, where X is the looked-at card's printed cost" (904709:A:1, Nightmare): the card a LookAtBottom looked at is the last picked card; X is its printed cost (0 for a card with none, rr.the-letter-x); the first player removes
  // attackers of the attack in progress one at a time, who stay exhausted and do not ready. With no card looked at nothing is removed.
  z.strictObject({ verb: z.literal("LimitAttackersToPickedCost"), ...when }),
  // "Each player chooses and removes his characters from the quest until only X or fewer of his characters are questing, where X is the printed cost of the card that player discarded" (904711:A:1, Nightmare): the actor removes his committed characters one at a time, until the printed cost of
  // the card DiscardBottom discarded (0 for a card with none) is all that is left; with nothing discarded nothing is removed. The ones removed stay exhausted.
  z.strictObject({ verb: z.literal("RemoveCommittedToDiscardedCost"), ...when }),
] as const;

const TRIGGERS = [
  // About a location: it was flipped over (FlipUncharted), now on its other side. "Forced: After Lush Jungle is flipped over while active" (the record's condition says
  // `sourceIn activeLocation`).
  "flippedOver",
  // About a location: the players would travel to it, before the travel happens ("Forced: When the players would travel to Shrine to Morgoth", 904701:A:3, Nightmare). A Forced effect that hears it takes the place of the travel: the players choose a location again.
  "wouldTravel",
  // About an enemy: a player attack was declared against it with its attackers, before their strength is read ("Forced: After attackers are declared during an attack against Guardian of the Golden King", 904709:A:1). Announced only in a game whose cards hear it.
  "attackersDeclared",
] as const;

const FLAGS = [
  // On a card: no more than this much damage is placed on it at a time, the rest is not placed ("When 3 or more damage would be placed on Revenant, place 2 damage instead",
  // 11181:A:3). The smallest limit the card holds counts; Revenant's Forced records set it when it joins the staging area and when it engages a player.
  "damageLimit",
  // On a seat ("your deck cannot be searched", 11069:A:1) or on the table ("players cannot draw cards or search their decks", 11027:A:1, with the flag cannotDraw): a Pick
  // from a deck that is not the cards the effect looked at offers nothing.
  "noDeckSearch",
  // On a character: it loses the ranged keyword it has (11030:A:1).
  "loseRanged",
  // On a character: it loses the sentinel keyword it has ("All characters lose the ranged and sentinel keywords", 900907:A:2).
  "loseSentinel",
  // On a card: no player card can be attached to it ("Cannot have player card attachments", the Lost Island side).
  "noPlayerAttachments",
  // On a location: while it is the active location it contributes its Threat to the staging area's ("it contributes its Threat to the staging area", 11072:A:1).
  "activeThreat",
  // On the table: the active location cannot be flipped this round ("You cannot flip the active location this round", 12105:A:1); FlipDoubleSided reads it.
  "noFlipActive",
  // On a card: it cannot enter the staging area ("Shrine to Morgoth cannot enter the staging area", 12094:A:1); moveCard refuses a move there.
  "cannotEnterStaging",
  // On a card: card effects cannot ready it ("characters cannot ready from card effects", 12102:A:1); the refresh phase still does. Read by readyBarred (rules/core/holder-classes.ts).
  "cannotReadyByEffect",
] as const;

export const manifest = { name: "uncharted", verbs: VERBS, triggers: TRIGGERS, flags: FLAGS } as const satisfies CatalogFamily;
