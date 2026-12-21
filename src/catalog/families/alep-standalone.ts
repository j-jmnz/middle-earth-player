// The alep-standalone family (A Long-extended Party's standalone scenarios, docs/scenarios/alep-standalone-scenarios.md; first The Scouring of the Shire, docs/scenarios/alep-standalone-scenarios/the-scouring-of-the-shire.md): a second encounter deck that never
// discards (the Sharkey deck), a stage whose progress is capped by the tokens on another card, a Shirriff taken over by the player it is engaged with, and the cancel bar of one card Trait. Simple verbs and stat flags;
// effect-schema-verbs.ts and effect-schema-stats.ts compose them. src/rules/families/alep-standalone/ runs and reads them.
import { z } from "zod";

import type { CatalogFamily } from "../family-manifest.ts";
import { when } from "../effect-schema-conditions.ts";
import { verbFlags } from "../verb-flags.ts";
import { REGION_FLAGS, REGION_TRIGGERS, REGION_VERBS } from "./alep-standalone/regions.ts";
import { HOBBIT_FLAGS, HOBBIT_TRIGGERS, HOBBIT_VERBS } from "./alep-standalone/hobbit.ts";
import { MIRROR_FLAGS, MIRROR_TRIGGERS, MIRROR_VERBS } from "./alep-standalone/mirror.ts";
import { SIEGE_TRIGGERS, SIEGE_VERBS } from "./alep-standalone/siege.ts";

const VERBS = [
  // Setup: "Create the Sharkey deck" (500001:A:1; alep.sharkey-deck): every set-aside card with the Trait joins the deck (`deck`: the Sharkey deck, the zone `sharkeyDeck` of `piles`), facedown, and the deck is shuffled with the game's seed.
  verbFlags(z.strictObject({ verb: z.literal("BuildSecondDeck"), deck: z.literal("sharkey"), trait: z.string().min(1), ...when }), { setupRuns: "top" }),
  // "Reveal the top card of the Sharkey deck. Then, put the revealed card on the bottom of the Sharkey deck" (500007:A:2): the first player reveals the top card of the deck, as the encounter deck's top card is revealed (rr.reveal); its When Revealed effects resolve,
  // and the card then goes to the bottom of its own deck (core/piles.ts DECKS, deckRoute), never to the discard pile. An empty deck reveals nothing.
  z.strictObject({ verb: z.literal("RevealFromDeck"), deck: z.literal("sharkey"), ...when }),
  // "Choose 1 player to take control of a Shirriff enemy engaged with them and attach Roused Hobbits to it (if there are no engaged Shirriff enemies, remove Roused Hobbits from the game)" (500016:B:2): the first player chooses among the enemies
  // with the Trait that are engaged with a player; the source attaches to the enemy, and the player it is engaged with controls the source, so a `GrantTurncoat` constant of the source makes the enemy that player's ally. With no such enemy the source leaves the game.
  z.strictObject({ verb: z.literal("AttachToEngagedEnemy"), trait: z.string().min(1), ...when }),
  // "Put 3 non-Doom encounter side quests from the set-aside cards into play" (500003:A:1): one set-aside encounter side quest without the Trait `exceptTrait` is drawn by the game's seed and added to the staging area.
  z.strictObject({ verb: z.literal("AddRandomSideQuestToStaging"), exceptTrait: z.string().min(1), ...when }),
  // "Remove each Shirriff enemy in play and in the encounter deck from the game" (500004:A:1): every card of the type (enemy) that prints the Trait, in play or in the encounter deck, leaves the game; one in the victory display stays, and cards of other types with the Trait stay.
  z.strictObject({ verb: z.literal("RemoveEnemiesWithTrait"), trait: z.string().min(1), ...when }),
  // A constant marker on a two-sided encounter side quest ("Forced: When this quest is defeated, flip this card over and reveal it", 500016:A:2): the defeated side quest is not added to the victory display; it stays in the staging area with its side B up, and the When Revealed effects of side B
  // resolve in the first player's name (families/sidequests/quest.ts, defeatSideQuest). The card's side A records stop working and its side B records start (families/dreamchaser/faces.ts).
  z.strictObject({ verb: z.literal("FlipToBackWhenDefeated"), ...when }),
  // "Forced: After a Gang of Ruffians is defeated, flip this card over and reveal it" (500020:A:1): the source, in the staging area, shows side B and its When Revealed effects resolve, as for `FlipToBackWhenDefeated`. `target`: the card in play with that code flips instead ("Flip Shadows of Terror over", 501012:A:1).
  z.strictObject({ verb: z.literal("FlipToBack"), target: z.string().min(1).optional(), ...when }),
  // "Discard all attachments from the hero they control with the most attachments" (500012:A:1): the acting player's hero with the most attachments (the player chooses among a tie) loses them all.
  verbFlags(z.strictObject({ verb: z.literal("DiscardMostAttachments"), ...when }), { runsInFrame: true }),
  // "The first player discards all resources from each hero they control" (500018:A:3): every hero the acting player controls loses all its resource tokens (discarded, not spent).
  z.strictObject({ verb: z.literal("DiscardAllHeroResources"), ...when }),
  // "Remove all attachments and discard all tokens from the highest cost ally you control and attach it facedown under The Lockholes" (500027:A:2): the acting player's ally with the highest printed cost (they choose among a tie) loses its attachments and tokens and is captured
  // underneath the source (families/captured/): out of play, facedown, until `ReturnCapturedAlly`.
  z.strictObject({ verb: z.literal("ImprisonAlly"), ...when }),
  // "After The Lockholes is explored, return the attached ally to its owner's control, faceup and ready" (500027:A:3): each card captured under the source is put back into play under its owner, ready. A Forced effect of the source's leaving play, read as the location is explored.
  z.strictObject({ verb: z.literal("ReturnCapturedAlly"), ...when }),
  ...REGION_VERBS,
  ...SIEGE_VERBS,
  ...HOBBIT_VERBS,
  ...MIRROR_VERBS,
] as const;

const TRIGGERS = [
  // Heard by the enemy that attacks: its attack is about to deal combat damage, the shadow effects resolved and the defender declared ("When Gang of Ruffians would deal damage during an attack", 500026:A:1; rr.step-6-4-3).
  "wouldDealDamage",
  ...REGION_TRIGGERS,
  ...SIEGE_TRIGGERS,
  ...HOBBIT_TRIGGERS,
  ...MIRROR_TRIGGERS,
] as const;

const FLAGS = [
  // On the table (Saruman's constant, 500007:A:1): no cancel Response is offered against the When Revealed effects of a card with the Trait Sharkey ("Sharkey card effects cannot be canceled"). The cancel of the whole reveal is barred too
  // (faq.cancel-encounter-card). Read by cancelBarred (families/encounter/cancel.ts).
  "sharkeyUncancelable",
  // On a quest stage (500005:B:1): it cannot hold more progress than the resource tokens on the cards that hold `tokenCapsStage` in play; with no such card in play it has no cap. Read by stageCapRoom (families/mordor/stage-cap.ts).
  "stageCappedByTokens",
  // On a card in play (Saruman, 500005:A): the resource tokens on it cap the progress of a stage that holds `stageCappedByTokens`.
  "tokenCapsStage",
  // On an enemy (Gang of Ruffians, 500026:A:1): the damage of its attack is not dealt to the defender; the defending player distributes it among their characters (families/alep-standalone/spread.ts, read by combatDamage in families/defense/excess.ts).
  "spreadsCombatDamage",
  // On the table (500001:A:1 setup): the condition `questProgressNoted` counts only progress placed on the main stage by questing successfully (rr.step-3-4), kept to the end of the round (500002:B:2). Read by noteQuestPhase (families/wizardry/progress.ts).
  "noteQuestingProgress",
  // On a seat (500021:A:1, the acting player, until the end of the round): no character that seat controls is declared as a defender or an attacker, whenever it enters play (families/alep-standalone/fight-bar.ts).
  "cannotFight",
  // On Roused Hobbits (500016:B:1): when it is discarded from the enemy it lies on, that enemy is removed from the game with it (families/alep-standalone/rouse.ts, removeHostWithIt).
  "removesHostWhenLeaves",
  ...REGION_FLAGS,
  ...HOBBIT_FLAGS,
  ...MIRROR_FLAGS,
] as const;

export const manifest = { name: "alep-standalone", verbs: VERBS, triggers: TRIGGERS, flags: FLAGS } as const satisfies CatalogFamily;
