// The vocabulary attachments on enemies, locations, quests and threat dials: Traps, Guarded, played unattached adds to effect records: simple verbs, triggers and stat flags.
// effect-schema-verbs.ts, effect-schema.ts and effect-schema-stats.ts compose them.
import { z } from "zod";

import type { CatalogFamily } from "../family-manifest.ts";
import { cardRefSchema, positiveAmountSchema } from "../effect-schema-amount.ts";
import { when } from "../effect-schema-conditions.ts";
import { pickSchema } from "../effect-schema-pick.ts";
import { verbFlags } from "../verb-flags.ts";

// The encounter card types a Guarded keyword names: "Guarded (enemy)", "Guarded (location)", "Guarded (enemy or location)".
const guardType = z.enum(["enemy", "location"]);

const VERBS = [
  // Constant on an encounter card attached by its own text: it counts as an attachment with this trait while attached
  // ("Counts as a Condition attachment", 141043:A:2, 141055:A:2), so "a Condition attachment" finds it (01061:A:1); with no trait it counts as an attachment only ("Counts as an attachment", 50208:A:2).
  z.strictObject({ verb: z.literal("CountsAs"), cardType: z.literal("attachment"), trait: z.string().min(1).optional(), ...when }),
  // Constant on an attachment: it is played (or put into play) unattached into the staging area ("Play Ranger Spikes into
  // the staging area unattached") or into its player's own play area ("Play into your play area unattached"), or onto a
  // player's threat dial ("Attach to a player's threat dial"): into that player's play area, under their control. The table
  // offers "staging" or "seat:N" as its host. `limitPerPlayer`: not onto the dial of a player who already controls a copy
  // ("Limit 1 per player").
  z.strictObject({ verb: z.literal("PlayInto"), into: z.enum(["staging", "playArea", "threatDial"]), limitPerPlayer: z.boolean().optional(), ...when }),
  // The source attachment is attached to the card the reference names ("attach Ranger Spikes to the next eligible enemy that
  // enters the staging area": `subject`), when that card is in play and may have it (not immune to player card effects, not
  // barred from having attachments). It leaves the staging area, a play area or its old host and goes into its controller's
  // play area on that card; the `attached` event is announced. `attachment: picked`: the last picked attachment goes in place of the source ("attach an
  // unattached Trap attachment you control to that enemy", 300018:A:2, with `card: previous` the enemy picked before it).
  z.strictObject({ verb: z.literal("AttachSourceTo"), card: cardRefSchema, attachment: z.literal("picked").optional(), ...when }),
  // Constant on an attachment, the Guarded (X) keyword (wor.guarded-x): when the card is played or put into play, its player
  // discards encounter cards until one of these types is discarded and adds that card to the staging area; the attachment is then
  // guarded by that card: out of play, shown attached to it, until it leaves play. Then its player puts the attachment into
  // play (the `unguarded` event, then PutIntoPlay with `unguarded`). With no card of those types in the encounter deck or its discard pile it enters play at
  // once.
  z.strictObject({ verb: z.literal("Guarded"), types: z.array(guardType).min(1), ...when }),
  // Engine use (Guarded): discards encounter cards from the top of the deck until one of `types` is discarded (the discard pile is
  // shuffled into an empty deck first), adds that card to the staging area and attaches `card` to it as its guard (wor.guarded-x).
  z.strictObject({ verb: z.literal("GuardWith"), card: z.string().min(1), types: z.array(guardType).min(1), ...when }),
  // The actor heals up to `amount` damage from among the cards that match `pick` (from their side), one damage at a time on
  // the card they choose each time, and may stop ("heals up to 5 damage from among characters he controls"). `exact` withholds Done while a damaged card remains and less than `amount` is healed ("heal 4 damage from among characters in play", 16050:A:1). Engine use: `capped` lists the cards a heal-reducing attachment cut to 1 damage for this effect (900608:A:2).
  z.strictObject({ verb: z.literal("HealAmong"), amount: positiveAmountSchema, pick: pickSchema, exact: z.literal(true).optional(), healed: z.number().int().min(0).optional(), capped: z.array(z.string()).optional(), ...when }),
  // The actor declares an attack against the card the reference names ("declare an attack against the attached enemy"): they
  // (Not the attack family's DeclareAttack, which declares one given attacker.) choose its attackers one at a time among their ready characters that may attack it, then stop; each exhausts (unless it
  // does not exhaust to attack) and the attack resolves (rr.step-6-8-1). It is an attack an effect makes, beside the one the
  // framework allows against each enemy (faq.limitations-on-attacks). `discardSource`: the source is discarded first, its
  // host read before ("discards Ambush to declare an attack against the attached enemy"). `enemy` and `attackers` are engine
  // use: the enemy read, the attackers chosen so far.
  z.strictObject({
    verb: z.literal("ChooseAttackers"),
    target: cardRefSchema,
    discardSource: z.boolean().optional(),
    enemy: z.string().optional(),
    attackers: z.array(z.string()).optional(),
    ...when,
  }),
  // "Attach a set aside Overcome by Fear to your threat dial", "Each player attaches a copy of Overcome by Fear to his threat dial" (145022:A:2, 145063:A:1): a set-aside copy of the card goes onto the actor's threat dial, in their play area under their control
  // (rr.attachment-cards). Without `code` it is the source card itself ("Setup: Attach to your threat dial", 145016:A:1). Nothing happens when the dial already holds a copy (Limit 1 per threat dial) or no copy is left; an option that does this names
  // the condition `canAttachToDial`.
  // `firstPlayer`: the first player's dial, whoever reveals the card ("Attach to the first player's threat dial", 51045:A:2); `unlimited`: a dial that holds a copy takes another (the card prints no limit).
  verbFlags(z.strictObject({ verb: z.literal("AttachToDial"), code: z.string().min(1).optional(), firstPlayer: z.literal(true).optional(), unlimited: z.literal(true).optional(), ...when }), { setupRuns: "inForEachPlayer" }),
  // "Detach Overcome by Fear and set it aside, out of play" (145016:A:3, 145065:A:1): the copy on the actor's threat dial (of this `code`, or the source itself) goes back to the set-aside cards. Nothing happens with none on the dial (`onDial`).
  z.strictObject({ verb: z.literal("DetachFromDial"), code: z.string().min(1).optional(), ...when }),
  // "Remove each unattached copy of Overcome by Fear from the game" (145063:A:1): every set-aside copy of the code leaves the game.
  z.strictObject({ verb: z.literal("RemoveSetAside"), code: z.string().min(1), ...when }),
  // Engine use (takesProgressFirst): the player answers whether progress from questing successfully goes on the locations
  // that may take it first (`first`), this quest phase.
  z.strictObject({ verb: z.literal("QuestProgressFirst"), first: z.boolean(), ...when }),
  // Engine use (progressBeforeActive): two locations could take the progress first and the order matters, so the first player names one (08052:A:3, 310103:A:1).
  // `rest` is where what is left goes: the quest (`questing`: from questing) or the active location.
  z.strictObject({ verb: z.literal("PlaceBeforeActive"), amount: z.number().int().positive(), rest: z.enum(["quest", "questing", "location"]), ...when }),
] as const;

const TRIGGERS = [
  // Heard by each card (the event's card) that was attached to the event's other card: an enemy that damage destroyed
  // (rr.destroy), or a quest card that was defeated (its stage advanced, rr.quest-advancement). The attachment hears it from
  // wherever it went ("When attached enemy is destroyed", "After attached quest card is defeated": that card is `other`).
  "hostDefeated",
  // Heard by a Guarded attachment (the event's card) whose guard just left play: its player puts it into play.
  "unguarded",
] as const;

const FLAGS = [
  // On a card: no treachery card can be attached to it ("cannot have treachery card attachments", 143019:A:3): a treachery that would attach cannot, as with cannotHaveAttachments.
  "cannotHaveTreachery",
  // On an enemy: any character may choose it as the target of an attack, in the staging area or engaged with any player
  // ("Any character may choose attached enemy as the target of an attack").
  "attackableByAny",
  // Held by the table: the total Threat in the staging area is reduced by this much, not below 0 ("reduce the total Threat in
  // the staging area by X").
  "lessStagingThreat",
  // On a card: its printed text box is blank, except for its traits (rr.blank): its own records do not apply. Text gained from
  // another source is not blanked.
  "blankText",
  // On a location: progress from questing successfully may be placed on it after the active location and before the current
  // quest (Explorer's Almanac). The players answer once each quest phase (QuestProgressFirst).
  "takesProgressFirst",
  // While held in the staging area, progress headed for an active location goes on this location first (08052:A:3, 310103:A:1); with no active location it bars nothing.
  "progressBeforeActive",
  // Held by the table until the end of the phase: the players' answer (1: yes, 0: no) for takesProgressFirst.
  "progressFirst",
  // On a card that does not ready (`doesNotReady`): the resources its pool may pay to ready it in the refresh phase after all ("does not
  // ready during the refresh phase unless you pay 2 resources from that hero's pool", 01080:A:1). The controller is asked once, before the
  // phase readies cards (rules/families/attachments/ready.ts); `readyAsked` (held by the table until the end of the phase) marks that.
  "readyPayment",
  "readyAsked",
] as const;

export const manifest = { name: "attachments", verbs: VERBS, triggers: TRIGGERS, flags: FLAGS } as const satisfies CatalogFamily;
