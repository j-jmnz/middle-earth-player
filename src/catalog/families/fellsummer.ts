// The vocabulary the player cards of Strange News in Bree (A Long-extended Party, 308001 to 308011; docs/scenarios/alep-player-cards.md, Strange News in Bree) add to effect records: Turncoat, attribute tokens, the Staff attachments' options and the threat
// a failed quest raises. Simple verbs and stat flags; effect-schema-verbs.ts and effect-schema-stats.ts compose them. src/rules/families/fellsummer/ runs them. The rules are the publisher's spans alep.turncoat*, alep.attribute-tokens and alep.faq-308008, alep.faq-308010.
import { z } from "zod";

import type { CatalogFamily } from "../family-manifest.ts";
import { amountSchema, positiveAmountSchema } from "../effect-schema-amount.ts";
import { conditionSchema, when } from "../effect-schema-conditions.ts";
import { pickSchema } from "../effect-schema-pick.ts";
import * as shared from "./fellsummer/shared.ts";
import * as pies from "./fellsummer/pies.ts";
import * as sundown from "./fellsummer/sundown.ts";
import * as oldforest from "./fellsummer/oldforest.ts";
import * as bree from "./fellsummer/bree.ts";
import * as fangs from "./fellsummer/fangs.ts";
import * as brandywine from "./fellsummer/brandywine.ts";

// The player cards' verbs; the cycle's scenarios each add their own in fellsummer/<name>.ts.
const VERBS = [
  // A constant marker on an attachment ("Attached card gains turncoat", 308010:A:1): while the source is attached to a printed enemy, the enemy holds turncoat (alep.turncoat-enemies): it is an ally under the control of the source's controller. The settle sweep of the family turns the enemy and turns it back
  // (families/fellsummer/turncoat.ts). A card cannot have two instances of turncoat (alep.turncoat-faq-2): a second attachment that grants it changes nothing.
  z.strictObject({ verb: z.literal("GrantTurncoat"), ...when }),
  // A constant marker on a card ("Limit 1 copy in play per Istari character in play", 308010:A:1): no more copies of the source's title are in play than characters with `trait` are in play; the family discards the excess, the first player choosing which (alep.faq-308010). Read by the condition `fellUnderLimit`.
  z.strictObject({ verb: z.literal("LimitPerTrait"), trait: z.string().min(1), ...when }),
  // Places 1 attribute token of `stat` on the source (alep.attribute-tokens), or on the last picked card with `target: picked` ("place 1 Threat token on any 1 location in the staging area", 310079:A:2): the card has +1 of that attribute for each token (the stat modifier lasts while the card is in play, which is when the tokens are removed too).
  // `amount`: that many tokens ("place X Threat tokens here", 505020:B:2). A constant marker `AttributeTokenCap` holds the most of one kind a card may have.
  z.strictObject({ verb: z.literal("PlaceAttributeToken"), stat: z.enum(["willpower", "attack", "defense", "threat"]), target: z.literal("picked").optional(), amount: positiveAmountSchema.optional(), ...when }),
  z.strictObject({ verb: z.literal("AttributeTokenCap"), max: z.number().int().positive(), ...when }),
  // "Reduce each player's threat increase for questing unsuccessfully by N" (308007:A:2 until the end of the round; 308008:A:1 as a constant, N read from the controller's table): the threat a failed quest raises is N less, to 0 at least (rr.step-3-4).
  z.strictObject({ verb: z.literal("ReduceQuestThreat"), amount: amountSchema, until: z.literal("endOfRound").optional(), ...when }),
  // The last picked Staff attachment's action, without its cost: the actor chooses `count` different options of its first Choose and resolves them in order (308011:B:2). Nothing with no picked Staff or a Staff with no Choose in its action.
  z.strictObject({ verb: z.literal("ResolveStaffOptions"), count: positiveAmountSchema, ...when }),
  // Readies (`ready`) or exhausts (`exhaust`) the card the last picked attachment is attached to (308011:B:1, B:2).
  z.strictObject({ verb: z.literal("HostOfPicked"), act: z.enum(["ready", "exhaust"]), ...when }),
  // A constant on a card ("Cannot enter play unless Fulfil Your Oath is in the victory display", 309039:A:1): the card is neither played nor put into play while the condition does not hold (families/fellsummer/bars.ts).
  z.strictObject({ verb: z.literal("CannotEnterUnless"), condition: conditionSchema, ...when }),
  // A constant on a card ("You cannot control more than 2 Wall cards", 309046:A:1): no card with `trait` enters play under the control of a player who controls `max` of them (families/fellsummer/bars.ts).
  z.strictObject({ verb: z.literal("ControlLimit"), trait: z.string().min(1), max: z.number().int().positive(), ...when }),
  // Removes the allies the source Ring Wall put between the Walls before a new arrangement ("Arrange up to X allies you control into a row between your Wall attachments", 309046:A:2; alep.faq-309046): the flag `betweenWalls` it gave ends.
  z.strictObject({ verb: z.literal("ClearWallRow"), ...when }),
  // The last picked Fear attachment (an Oathbreaker ally attached to an enemy): the enemy it is attached to takes `damage`, and the attachment returns to its controller's play area as an ally ("Deal 2 damage to the enemy and return that attachment to your play area as an ally", 309044:A:2).
  // A constant on a card in the victory display ("any player can play Oathbreaker allies in their discard pile as if they were in their hand by also raising their own threat by 1 as an additional cost. (Limit 3 times per round for each player.)", 309049:B:2):
  // each player may play the allies that match `pick` from their discard pile, the seat's threat rising by `threat` as an additional cost, `perRound` times a round (families/fellsummer/discard.ts).
  z.strictObject({ verb: z.literal("DiscardPlayGrant"), pick: pickSchema, threat: z.number().int().positive(), perRound: z.number().int().positive(), ...when }),
  // The last picked attachment, from its owner's hand, goes onto the source card in play, whatever its host rules and its Guarded (X) keyword say ("Attach an Artifact card from your hand to Saruman. Ignore eligibility and the guarded (X) keyword", 309038:A:2).
  z.strictObject({ verb: z.literal("AttachPickedToSource"), ...when }),
  // "When the attached enemy would take any amount of damage, increase that amount by 1" (310081:A:3), an optional Response to the damage just dealt (`damageDealt`, about the host; rr.cancel puts the "would" window after the placing, as for Patrol Leader): the event's card takes `amount` more damage, before it can be destroyed by the first.
  // The damage is placed with no new event, so the Response is offered once for a damage. Read where the host holds `damageIncreaseOffer`.
  z.strictObject({ verb: z.literal("IncreaseDamageDealt"), amount: z.number().int().positive(), ...when }),
  z.strictObject({ verb: z.literal("ReturnFearAttachment"), damage: z.number().int().positive(), ...when }),
  // A constant on a card in play ("exhaust either Galadriel or The Gifts of Galadriel to attach it to a character that would be ineligible due to its Traits or resource icons", 505062:B:2): while a card that matches `payers` can pay (the controller has one that is ready) and the Forced record `response` has uses left,
  // the hosts offered for an attachment the controller plays or puts into play also hold the characters that fail only on Traits or resource icons (families/fellsummer/gifts.ts, alep.faq-505062). `response` then pays and gives the draw or the resource when it is attached there.
  z.strictObject({ verb: z.literal("AttachBeyondTraits"), payers: pickSchema, response: z.string().min(1), ...when }),
  ...shared.VERBS,
  ...pies.VERBS,
  ...sundown.VERBS,
  ...oldforest.VERBS,
  ...bree.VERBS,
  ...fangs.VERBS,
  ...brandywine.VERBS,
] as const;

// `tokenWillpower`, `tokenAttack`, `tokenDefense`: the count of attribute tokens of that kind a card holds, an engine mark kept beside the stat modifier each token adds. `questThreatCut`: held by a seat until the end of the round (ReduceQuestThreat). `eliminationRaise`: held by a seat, it raises the seat's threat elimination level by that number (309037:A:1); eliminationLevel (rules/core/eliminate.ts) reads it. `betweenWalls`: held by an ally an arrangement of Ring Wall A put between the Walls (ClearWallRow ends the arrangement). `fearAttached`: held by an enemy an Oathbreaker ally is attached to as a Fear attachment (the pick filter fearAttached). `discardGrantPlays`: held by a seat until the end of the round, the plays of a DiscardPlayGrant it has made.
// `threatConsidered`: held by a seat until the end of the round, the threat the seat is considered to have ("your threat is considered to be 20", 310075:A:1); seatThreat (families/play/hooks.ts) reads it. `damageIncreaseOffer`: held by an enemy that carries a card with an `IncreaseDamageDealt` Response (310081:A:3): the damage placed on it is offered to that Response even when Toughness left none (core/damage.ts).
const FLAGS = ["threatConsidered", "damageIncreaseOffer", "tokenWillpower", "tokenAttack", "tokenDefense", "questThreatCut", "eliminationRaise", "betweenWalls", "fearAttached", "discardGrantPlays", "artifactsBound", ...shared.FLAGS, ...pies.FLAGS, ...sundown.FLAGS, ...oldforest.FLAGS, ...bree.FLAGS, ...fangs.FLAGS, ...brandywine.FLAGS] as const;

export const manifest = { name: "fellsummer", verbs: VERBS, triggers: [...shared.TRIGGERS, ...pies.TRIGGERS, ...sundown.TRIGGERS, ...oldforest.TRIGGERS, ...bree.TRIGGERS, ...fangs.TRIGGERS, ...brandywine.TRIGGERS], flags: FLAGS } as const satisfies CatalogFamily;
