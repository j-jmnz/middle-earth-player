import { z } from "zod";

// Effect records are data. The vocabulary here (verbs, conditions, triggers, timings) is owned by the
// catalog, and the reducer reads it. Amounts in authored records are fine; a player intent never supplies one.
// The vocabulary is split by behavior: stat modifiers (effect-schema-stats.ts), what a Pick offers (effect-schema-pick.ts), conditions and
// targets (effect-schema-conditions.ts), and the simple verbs (effect-schema-verbs.ts). This file composes them and keeps every export.
import { amountExprSchema, amountSchema, cardRefSchema } from "./effect-schema-amount.ts";
import { conditionSchema, when } from "./effect-schema-conditions.ts";
import { targetSchema } from "./effect-schema-targets.ts";
import { pickSchema, sphereSchema, whoSchema } from "./effect-schema-pick.ts";
import { modifierStatSchema, modifierUntilSchema } from "./effect-schema-stats.ts";
import { verbFlags } from "./verb-flags.ts";
import { simpleVerbs } from "./effect-schema-verbs.ts";
import { FAMILY_TRIGGERS } from "./families/index.ts";

// The type of the verb list the instruction unions are built from (MergedVerbs, the list of effect-schema-verbs.ts as the unions see it). The type checker removes subtypes from a union that a ternary, an array literal or a narrowing joins with another type, and
// it refuses a union of about a thousand members (TS2590). The verbs that hold no field but `when`, and those that hold a `code` and `when`, each read as one member whose `verb` is the union of
// their names, so the Instruction union has far fewer members. Only the type changes: the list at run time is the one of effect-schema-verbs.ts, and `verb === "Name"` narrows to the same shape.
type WhenShape = typeof when;
type CodeShape = { readonly code: z.ZodString } & WhenShape;
// A schema whose shape is `verb` and the fields of `Extra` only: its verb name, else never.
type NameIfShape<Schema, Extra> = Schema extends z.ZodObject<infer Shape, z.core.$strict>
  ? [Shape] extends [{ readonly verb: z.ZodLiteral<infer Name extends string> } & Extra]
    ? [Exclude<keyof Shape, "verb" | keyof Extra>] extends [never]
      ? [keyof Extra] extends [keyof Shape]
        ? Name
        : never
      : never
    : never
  : never;

type Merged<Names extends string, Extra extends z.core.$ZodShape> = z.ZodObject<{ readonly verb: z.ZodEnum<{ [Name in Names]: Name }> } & Extra, z.core.$strict>;

type Rest<List extends readonly unknown[]> = { [Index in keyof List]: [NameIfShape<List[Index], WhenShape>] extends [never] ? ([NameIfShape<List[Index], CodeShape>] extends [never] ? List[Index] : never) : never };

/** The verb list as the unions see it: the plain and the code verbs merged, the others as they are. */
type MergedVerbs<List extends readonly unknown[]> = readonly [...Rest<List>, Merged<NameIfShape<List[number], WhenShape>, WhenShape>, Merged<NameIfShape<List[number], CodeShape>, CodeShape>];

/** The verb list typed for the unions (MergedVerbs); the same array at run time. */
const unionVerbs = simpleVerbs as unknown as MergedVerbs<typeof simpleVerbs>;
const simpleInstructionSchema = z.discriminatedUnion("verb", unionVerbs);

export { isStatCondition, phaseNameSchema, type Condition } from "./effect-schema-conditions.ts";
export { amountExprSchema, amountSchema, cardRefSchema, conditionSchema, modifierStatSchema, modifierUntilSchema, pickSchema, sphereSchema, targetSchema };

// Events the engine announces. Forced and triggered effects name one of these.
export const triggerSchema = z.enum([
  "revealed",
  "hideFailed",
  "endOfPhase",
  "endOfRound",
  "firstPlayerTokenPassed",
  "hideSucceeded",
  "traveled",
  "leftPlay",
  // A hero or ally was destroyed by damage (not discarded, not returned to hand).
  "characterDestroyed",
  // Heard by the card itself: it was played from the hand, it entered play (played or put into play), it was committed to
  // the quest, it took damage. `allyLeftPlay` is heard by every card: an ally card left play.
  "played",
  "enteredPlay",
  "committed",
  "damaged",
  "allyLeftPlay",
  // A Response here can cancel what is about to happen: the "when revealed" effects of the card just revealed, the
  // shadow effect of the card just turned up in an attack (rr.cancel).
  "whenRevealedPending",
  "shadowPending",
  // An encounter card was just revealed from the encounter deck, before any of its effects (keywords included) resolve.
  // A Response here can cancel all of them (Frodo Baggins, 141001).
  "encounterRevealed",
  // Heard by every card that was attached to a location that left play (the event's subject).
  "hostLeftPlay",
  // An enemy was engaged with a player (subject), and a player's attack destroyed an enemy (heard by each attacker).
  "engaged",
  "attackDestroyed",
  // The staging step of the quest phase begins, before the first card is revealed (141051:A:2, rr.step-3-3).
  "stagingStepBegins",
  // Heard by the location itself: it became the active location (141048:A:2, rr.active-location).
  "becameActive",
  // Heard by the enemy itself: it attacks, before the defender is declared (141069:A:2, rr.step-6-4b).
  "attacks",
  // About a character: it was declared as a defender (the event's other card is the attacking enemy), or as an attacker (the
  // other card is the enemy it attacks).
  "declaredDefender",
  "declaredAttacker",
  // About the seat: its quest succeeded or failed this phase (rr.step-3-4), its threat was raised.
  "questSucceeded",
  "questFailed",
  "threatRaised",
  // About an encounter card: it was added to the staging area (revealed or put there).
  "addedToStaging",
  // About an enemy: its attack is over (the other card is the defender, when there was one).
  "attackResolved",
  // About a card: it was healed, it exhausted, it readied, it was discarded from a player's hand or deck.
  "healed",
  "exhausted",
  "readied",
  "discardedFromHand",
  "discardedFromDeck",
  // About the seat: a phase begins (the event's phase names it).
  "beginningOfPhase",
  // About a hero: a card effect added resources to its pool.
  "resourcesAdded",
  // About an enemy: damage destroyed it (any player's attack or effect).
  "enemyDestroyed",
  // About a character: damage was just dealt to it, before it can be destroyed by it. The window for "cancel X damage just
  // dealt" and "place that damage on ~ instead" (CancelDamage; the event's amount is `{ dealt: true }`).
  "damageDealt",
  // The triggers each mechanic family adds (src/catalog/families).
  ...FAMILY_TRIGGERS,
]);

// What a player pays to use an Action or Response. Resources come from the payments on the Trigger intent. A cost that asks
// the player to choose a card (exhaust a Dwarf character, discard a card from your hand) is the first instructions of the
// effect, with a condition that the choice can be made.
export const costSchema = z.discriminatedUnion("kind", [
  z.strictObject({ kind: z.literal("exhaustSelf") }),
  // `fromHand`: an event played from the hand adds itself to the victory display as a cost ("add ~ to the victory display to ...", 301007:A:2). It cannot be paid when the display already holds as many copies as its limit allows (rr.cost, hrd.limit-one-in-victory-display).
  z.strictObject({ kind: z.literal("addSelfToVictory"), fromHand: z.literal(true).optional() }),
  z.strictObject({ kind: z.literal("discardSelf") }),
  // The card the source is attached to exhausts too ("Exhaust ~ and attached hero").
  z.strictObject({ kind: z.literal("exhaustHost") }),
  // A card in play with this code exhausts (The One Ring).
  z.strictObject({ kind: z.literal("exhaustCode"), code: z.string().min(1) }),
  // A card in play that the player controls with this title exhausts, whichever printing the game deals ("exhaust The One Ring", 141001:A:1).
  z.strictObject({ kind: z.literal("exhaustNamed"), name: z.string().min(1) }),
  // `each`: every player's threat is raised, not only the payer's ("raise each player's threat by 2", 131079:A:3).
  z.strictObject({ kind: z.literal("raiseThreat"), amount: z.number().int().positive(), each: z.literal(true).optional() }),
  // Damage on the source itself ("Deal 1 damage to ~ to ...").
  z.strictObject({ kind: z.literal("damageSelf"), amount: z.number().int().positive() }),
  z.strictObject({ kind: z.literal("returnSelfToHand") }),
  // The top cards of the actor's deck go to the discard pile.
  z.strictObject({ kind: z.literal("discardDeckTop"), amount: z.number().int().positive() }),
  // `from`: only resources in the source's own pool (`self`), or its host's pool (`host`), may pay. Any hero of the actor's,
  // with a matching icon, otherwise.
  z.strictObject({
    kind: z.literal("resources"),
    amount: z.number().int().positive(),
    sphere: z.enum(["leadership", "tactics", "spirit", "lore", "neutral", "fellowship", "baggins"]).optional(),
    from: z.enum(["self", "host"]).optional(),
  }),
  // An event used from the hand: its printed cost is paid, and the card is discarded when the effect is done.
  z.strictObject({ kind: z.literal("playEvent") }),
]);


// A Choose whose options hold simple verbs only. It is the whole schema of a choice inside another choice's option: the "you may" in an option ("Deal 2 damage to an enemy. You may engage it.",
// 11204:A:4).
const simpleChoiceSchema = z.strictObject({
  verb: z.literal("Choose"),
  who: whoSchema,
  different: z.boolean().optional(),
  options: z
    .array(
      z.strictObject({
        id: z.string().min(1),
        requires: conditionSchema.optional(),
        instructions: z.array(simpleInstructionSchema),
      }),
    )
    .min(1),
});

// An Each inside a choice's option: the verb is run for each card that matches ("Add 2 resources to each Círdan's Blessing", 11202:A:3; "discard any number of the top 10", 11202:A:5 with `upTo`).
// Its instructions are simple verbs or a simple choice, as in the Each of a record's own instructions.
const optionEachSchema = z.strictObject({
  verb: z.literal("Each"),
  pick: pickSchema,
  instructions: z.array(z.discriminatedUnion("verb", [...unionVerbs, simpleChoiceSchema])),
  upTo: z.union([z.number().int().positive(), z.literal("any"), amountExprSchema]).optional(),
  taken: z.array(z.string()).optional(),
  ...when,
});

// An AfterAttack inside a choice's option: the instructions run once the attack in progress ends, as a record's own AfterAttack runs them ("Either raise your threat by 2, or return attacking enemy to the staging area after this attack", 145021:A:3).
const optionAfterAttackSchema = z.strictObject({ verb: z.literal("AfterAttack"), instructions: z.array(simpleInstructionSchema), ...when });

const choiceSchema = verbFlags(z.strictObject({
  verb: z.literal("Choose"),
  who: whoSchema,
  // Each option may be taken once in this effect: a later Choose of the same effect offers only the options not taken yet
  // ("each player chooses 1 different option", src/rules/families/deck/choose.ts).
  different: z.boolean().optional(),
  // The actor takes options one at a time, each once, up to this many (an amount: the number it reads, "choose up to X options, where X is its level", 11201:A:1), and may stop with "done"
  // (src/rules/windows/choices.ts). The options taken so far are kept as `different` keeps them; a Choose with `upTo` is `different`.
  upTo: z.union([z.number().int().positive(), amountExprSchema]).optional(),
  // An option holds simple verbs, a nested simple choice and an Each (a verb run for each matching card).
  options: z
    .array(
      z.strictObject({
        id: z.string().min(1),
        requires: conditionSchema.optional(),
        instructions: z.array(z.discriminatedUnion("verb", [...unionVerbs, simpleChoiceSchema, optionEachSchema, optionAfterAttackSchema])),
      }),
    )
    .min(1),
}), { runsInFrame: true });

// `endOfAttack`: when the player attack in progress ends (rr.step-6-8-4; "After this attack resolves, discard ~"), with the
// attacked enemy as the frame's other card (src/rules/families/attack/flow.ts).
const delaySchema = z.strictObject({
  verb: z.literal("Delay"),
  // `questSucceeded`: when the players quest successfully this phase, and never if they do not ("If the players quest
  // successfully, deal 1 damage to that enemy", 19112:A:1).
  // `beforeOpeningHand`: right after the starting heroes are placed, before the opening hand is drawn (a Setup that needs the players to choose: The One Ring, vom.the-one-ring).
  // `beginningOfTravel`: when the next travel phase begins ("advance to stage 3B at the beginning of the travel phase", 148004:B:2; rr.delayed-effects).
  // `questFailed`: when the players quest unsuccessfully this phase, and never if they do not ("If the players quest unsuccessfully this phase,
  // put the Nazgûl of Dol Guldur into play", 900307:A:1; rr.step-3-4).
  until: z.enum(["endOfPhase", "endOfRound", "questSucceeded", "questFailed", "endOfAttack", "beforeOpeningHand", "beginningOfTravel"]),
  uncancelable: conditionSchema.optional(),
  // With `endOfPhase`: the named phase, not the one running now ("At the end of the quest phase", 131073:A:1; revealed in another phase it waits for the next quest phase).
  // `Travel`: "At the end of the travel phase" (505055:A:2). `Combat`: "At the end of the combat phase" (307041:A:3).
  phase: z.enum(["Quest", "Travel", "Combat"]).optional(),
  // The delayed instructions act on the card the last Pick chose (Sneak Attack's ally).
  subject: z.literal("picked").optional(),
  instructions: z.array(simpleInstructionSchema),
  // The Delay is scheduled only when this holds ("The first player chooses a Stone-giant ... it engages ... at the end of the quest phase", 131073:A:1).
  ...when,
});

// Runs the instructions once for each card that matches the filter now, each time with that card as the picked card ("Ready
// each Dwarf character", "Deal 1 damage to each enemy in the staging area"). Nobody chooses.
const eachSchema = verbFlags(z.strictObject({
  verb: z.literal("Each"),
  pick: pickSchema,
  // A Delay here is made once for each card ("If any of those allies are still in play at the end of the round, discard them").
  instructions: z.array(z.discriminatedUnion("verb", [...unionVerbs, choiceSchema, delaySchema])),
  // The actor chooses up to this many (`any`: any number, an amount: the number it reads, "Choose up to X characters", 11195:A:1) of the matching cards, one at a time, and may stop ("search the top
  // 10 cards for up to 4 Rohan allies"); the instructions then run for each chosen card, and the effect's X becomes how many
  // were chosen. `totalCost`: the chosen cards' printed costs add up to at most this. `taken` is engine use: the cards chosen
  // so far (src/rules/families/deck/each.ts).
  upTo: z.union([z.number().int().positive(), z.literal("any"), amountExprSchema]).optional(),
  totalCost: amountSchema.optional(),
  taken: z.array(z.string()).optional(),
  // With `upTo`: the actor must choose that many (or all of them when fewer match: nothing is asked then), and `rest` runs for each matching card he did not choose, as the picked card ("Discard all but X allies you control", 148004:A:1). The chosen cards get `instructions`.
  rest: z.array(z.discriminatedUnion("verb", unionVerbs)).optional(),
  ...when,
}), { runsInFrame: true });

// A Shadow effect with it at its top level runs in a frame (the instructions it expands for each player queue behind it).
const forEachPlayerSchema = verbFlags(z.strictObject({
  verb: z.literal("ForEachPlayer"),
  order: z.enum(["lastFirst", "firstFirst"]),
  // `guardian`: only the player guarding Gollum, the instructions run for him as the acting player ("Raise the threat of the player guarding Gollum by 8", 02135:A:1). While a card says an effect that targets him also targets each other player (Dry Watercourse, 02132:A:1;
  // Ambushing Orcs, 900902:A:1) the other players follow, in player order (src/rules/families/guardian/seats.ts).
  // `otherThanGuardian`: each player but him, in player order ("reduce the threat of each player not guarding Gollum by 2", 02133:A:2).
  // `engaged`: only the player the source enemy is engaged with ("the engaged player chooses", 901703:A:2); nobody when it is not engaged.
  // `atStage`: the players at the source's stage, the seats that share the staging area the source lies in (or the stage it is attached to) once stages are separate, every player before ("each player at this stage deals 2 damage", 906602:A:2).
  // `rescuers`: the owners of the cards the last rescue returned, the first player first, each once ("that player" who rescued cards, 904102:A:2; mec108.captured-cards).
  seats: z.enum(["guardian", "otherThanGuardian", "engaged", "atStage", "rescuers"]).optional(),
  // At most this many players, in the order the effect runs ("one different 0 cost location per player (limit 2)", 51048:A:1).
  limit: z.number().int().positive().optional(),
  // An Each runs for the player acting: "deal 1 damage to each character controlled by the player guarding Gollum" is an Each of the characters he controls (02138:A:2).
  instructions: z.array(z.discriminatedUnion("verb", [...unionVerbs, choiceSchema, eachSchema])),
}), { runsInFrame: true });

// Instructions that run, with the attacking enemy as the source, once the attack in progress ends (a ForEachPlayer among them: "Captain Sahír makes an attack ... Each player searches ...", 12093:A:1). `when` is read as the shadow effect
// resolves, while the attack is still in progress ("If undefended, move the damage to the hero damaged by this attack", 900209:A:2).
// `onDamage`: the instructions run right after the attack's combat damage is placed, before the Responses to that damage (rr.delayed-effects; "After this attack damages a single hero", 303081:A:1; eorl/bree/after-damage.ts).
const afterAttackSchema = z.strictObject({
  verb: z.literal("AfterAttack"),
  onDamage: z.literal(true).optional(),
  instructions: z.array(z.discriminatedUnion("verb", [...unionVerbs, forEachPlayerSchema, choiceSchema])),
  ...when,
});

// Runs the instructions this many times ("Resolve that effect again for each copy of ~ in your discard pile").
const repeatSchema = verbFlags(z.strictObject({
  verb: z.literal("Repeat"),
  times: amountSchema,
  instructions: z.array(z.discriminatedUnion("verb", [...unionVerbs, choiceSchema])),
}), { runsInFrame: true });

const structuralVerbs = [choiceSchema, delaySchema, afterAttackSchema, forEachPlayerSchema, eachSchema, repeatSchema] as const;
export const instructionSchema = z.discriminatedUnion("verb", [...unionVerbs, ...structuralVerbs]);
/** Every top-level instruction schema as it is at run time, one for each verb (`instructionSchema` is typed with the merged verbs, family-manifest.ts, MergedVerbs). */
export const instructionVerbSchemas = [...simpleVerbs, ...structuralVerbs] as const;

export const timingSchema = z.enum([
  "setup",
  "forced",
  // A mandatory reaction that is not printed as Forced. It resolves before Forced effects on the same event.
  "triggered",
  "whenRevealed",
  "response",
  "action",
  "shadow",
  "constant",
  "questResolution",
  // The Setup and the Resolution printed on a campaign card (front and back).
  "campaignSetup",
  "resolution",
  "travel",
  "engagement",
  "beginningOfPhase",
  "endOfPhase",
  "endOfRound",
]);

// An optional paid cancel offered to the first player before the effect resolves.
export const cancelSchema = z.strictObject({
  cost: z.number().int().positive(),
  sphere: z.enum(["leadership", "tactics", "spirit", "lore", "neutral", "fellowship", "baggins"]).optional(),
  // The effect cannot be canceled while this holds.
  unless: conditionSchema.optional(),
});

// The uses an ability allows (rr.limits): `oncePerRoundEachPlayer` lets each player use it once a round; a `Group` limit counts
// every copy of the card for the whole group of players.
export const limitSchema = z.enum([
  "oncePerPhase",
  "oncePerRound",
  "oncePerRoundEachPlayer",
  "twicePerPhase",
  "twicePerRound",
  "thricePerRound",
  "fourPerRound",
  "thricePerPhase",
  "fivePerPhase",
  "oncePerAttack",
  "twicePerAttack",
  "oncePerGame",
  // Once per campaign: the use is recorded in the Campaign Log's `usedOnce` facts, by the card's code, so a later scenario's copy
  // of the card cannot use it again ("Limit once per campaign. Record in Campaign Log when used.", 41044:A:3; rules/player/usage.ts).
  "oncePerCampaign",
  "oncePerGameGroup",
  "thricePerGameGroup",
  // Once a round for each player, counting every copy of the card ("You cannot trigger this ability if you have already
  // triggered the ability of a Steward of Orthanc this round").
  "oncePerRoundGroupEachPlayer",
  // Once a phase for each player, counting every copy of the card; on an event's Action, its play ("You can only play 1 copy
  // of The Tree People each phase", src/rules/families/deck/play.ts).
  "oncePerPhaseGroupEachPlayer",
]);

// Which card an event must be about for an effect to hear it. Without it, an event about one card is heard by that card only.
// `self`: the source; `host`: the card it is attached to; a filter: any card that matches, from the source controller's side
// ("After a Silvan ally enters play", "After an enemy is added to the staging area").
export const subjectSchema = z.union([z.enum(["self", "host"]), pickSchema]);

export const effectSchema = z.strictObject({
  // "<code>:<timing>:<n>"
  id: z.string().min(1),
  cardCode: z.string(),
  // The printed lines this record implements, as "<code>:<side>:<n>" ledger line ids (data/printed). Every record names
  // at least one; scripts/checks/effect-coverage.test.ts checks that they exist, belong to cardCode and match the timing.
  lines: z.array(z.string().min(1)).min(1),
  timing: timingSchema,
  trigger: triggerSchema.optional(),
  // `oncePerRoundEachPlayer`: each player may use it once a round, and any player may.
  limit: limitSchema.optional(),
  // Records of one card that print one limit between them share it: each use of any of them counts for each ("Response: After you play a Song card ... (Limit once per phase.)" is a record for an attachment played and one for an event resolved, 307002:A:2). Every record of the group names the same string.
  limitGroup: z.string().min(1).optional(),
  // The record holds while the card's text box is blank: no card effect can blank or change this text (alep.faq-307014, Frodo Baggins' "the players lose the game"). Read by `hears`.
  unblankable: z.literal(true).optional(),
  // One cost, or several paid together ("Exhaust ~ and raise your threat by 1").
  cost: z.union([costSchema, z.array(costSchema).min(1)]).optional(),
  subject: subjectSchema.optional(),
  // The event happened to the source controller (`you`: "After you engage an enemy") or to another player (`other`).
  eventSeat: z.enum(["you", "other"]).optional(),
  // Any player may use this Action or Response, not only its controller ("Any player may trigger this ability").
  // A Setup record of a Nightmare setup card that acts for each player and must resolve before the quest card's Setup does (904801:A:3: its searches replace a step of the quest card's): its frames go down after the quest card's, so they resolve first (families/nightmare/setup.ts).
  resolvesFirst: z.literal(true).optional(),
  anyPlayer: z.boolean().optional(),
  // This Response is the player's the event happened to, whoever controls the source ("the engaged player may ...", 12125:A:3): the seat of the event answers it, and it is not offered when the event names no seat.
  // `guardian`: the player guarding Gollum answers it ("the player guarding Gollum may choose a new player to guard him", 02134:A:1).
  // `hostEngaged`: the player the source's host enemy is engaged with answers it, and it is not offered while the host is in the staging area (the Capture objectives, 17011:A:1 to 17013:A:1).
  // `defender`: the controller of the defending character the event names as `other` answers it, and it is not offered after an undefended attack (Noose of Vines, 17014:A:1).
  answeredBy: z.enum(["eventSeat", "guardian", "hostEngaged", "defender"]).optional(),
  // This Response is offered before the Forced effects of the same event resolve: "When" Responses resolve before "After" ones (rr.response), and the engine otherwise resolves every Forced effect first (Mûmak Trail, 17020:A:1).
  // It puts the marked Responses above every Forced frame of the event, a "When" Forced effect too; no record has that case.
  whenFirst: z.literal(true).optional(),
  // This Action, Response or Forced effect of a card that is not an event is used from its owner's hand, and only there ("put ~ into play
  // from your hand", rr.in-play-and-out-of-play: an ability that refers to being used from an out-of-play area; Lost in the Wild's Forced effect, 18026:A:1).
  fromHand: z.literal(true).optional(),
  // This Action of a card is used from its owner's discard pile and only there ("Action: ... return ~ from your discard pile", 304105:A:2): the card is not played, so an event's Action with this field is no part of its play from the hand.
  fromDiscard: z.literal(true).optional(),
  // This Forced effect, or Response (windows/responses.ts; Shores of Anduin, 302055:A:2), of a card works from the victory display and only there ("While Louis is in the victory display, each Troll enemy gains: Forced: ...", 900504:A:2; rr.in-play-and-out-of-play: an ability that refers to the out-of-play area it works from).
  fromVictory: z.literal(true).optional(),
  // This Action of a Guarded attachment is used while the attachment waits, out of play, on the encounter card that guards it ("Action: Exhaust Aragorn to discard the location guarding Elendilmir", 306187:A:4; wor.guarded-x): any player may use it, and only from there.
  fromGuard: z.literal(true).optional(),
  // A "revealed" event is heard only when the encounter deck itself revealed the card (staging, a surge, the top card;
  // rr.staging), not when a player searched for it and revealed it ("as it is revealed by the encounter deck", 01006:A:1).
  byEncounterDeck: z.literal(true).optional(),
  // A "revealed" event is not heard when the card was found in the encounter discard pile by a search ("revealed from the encounter deck" counts a search of the deck, 09016:A:3).
  notFromDiscard: z.literal(true).optional(),
  // A "revealed" event is not heard when a Response canceled the card's When Revealed effects: "after a 'when revealed' effect resolves" (rr.cancel, 301007:A:2).
  notCanceled: z.literal(true).optional(),
  // The inverse: a "revealed" event is heard only when a Response (or the effect itself) canceled the card's When Revealed effects ("If the effect below is canceled, the player who revealed this card raises their threat by 10", 505058:A:1).
  onlyCanceled: z.literal(true).optional(),
  // An "attached" event is heard only when a player played the attachment onto its host, from a hand or from another zone by an effect that says play (rr.play-and-put-into-play), not when an effect moved it, put it into play or a Setup attached it ("After you play an attachment on a Dale character", 18001:A:2).
  byPlay: z.literal(true).optional(),
  // This Forced effect initiates only after the Forced effects on the card with this code (or on a card with any of these codes), in the same moment, have resolved: "After resolving the Forced effect on Dol Guldur" (50907:A:1 after each stage 3, 50931:B:2, docs/scenarios/standalone-scenarios/attack-on-dol-guldur.md, Attack on Dol Guldur, reading 5). The first player's choice of order (OrderForced, families/encounter/forced-order.ts) does not offer it before them.
  afterForcedOn: z.union([z.string(), z.array(z.string())]).optional(),
  // This Forced effect is a keyword's (Frostbite X, alep.frostbite, 303097:B:1): it resolves before the other Forced effects of the same moment, with no choice of order, as the keyword's constant ability does.
  forcedFirst: z.literal(true).optional(),
  // The Forced effects that hear what this effect does (a draw, the last time counter taken off the stage) resolve after the whole effect, not between its steps (families/ring-maker/events.ts, The Fords of Isen).
  holdsEvents: z.literal(true).optional(),
  cancel: cancelSchema.optional(),
  // While this holds, nothing may cancel the effect ("If The One Ring is exhausted, this effect cannot be canceled").
  uncancelable: conditionSchema.optional(),
  condition: conditionSchema.optional(),
  instructions: z.array(instructionSchema),
}).refine((effect) => effect.timing === "resolution" || !effect.instructions.some((instruction) => instruction.verb === "GainXp"), {
  // The Resolution is the only place XP is awarded (dcce.gaining-xp): a GainXp line anywhere else would silently do nothing.
  message: "GainXp is a Resolution verb",
  path: ["timing"],
}).refine((effect) => effect.instructions.every((instruction) => instruction.verb !== "RemoveFromPool" || (instruction.codes != null) !== (instruction.choice != null)), {
  // RemoveFromPool takes the encounter cards it names or lets each player choose, never both and never neither (emce.campaign-pool-encounter).
  message: "RemoveFromPool names exactly one of codes and choice",
  path: ["instructions"],
}).refine((effect) => effect.instructions.every((instruction) => instruction.verb !== "AddEncounterToPool" || (instruction.codes != null) !== (instruction.fromDeck != null)), {
  // AddEncounterToPool names the codes it adds or the deck whose enemies in play it adds, never both and never neither (emce.campaign-pool-encounter).
  message: "AddEncounterToPool names exactly one of codes and fromDeck",
  path: ["instructions"],
}).refine((effect) => effect.instructions.every((instruction) => instruction.verb !== "RaiseStagingThreat" || (instruction.amount != null) !== (instruction.live != null)), {
  // RaiseStagingThreat names the amount it raises or the live count (the allies in a discard pile), never both and never neither (01104:A:1, 145060:A:2).
  message: "RaiseStagingThreat names exactly one of amount and live",
  path: ["instructions"],
}).refine((effect) => effect.instructions.every((instruction) => instruction.verb !== "AddSetAsideToStaging" || ((instruction.code != null) !== (instruction.trait != null) && !(instruction.outOfPlay === true && instruction.trait != null))), {
  // AddSetAsideToStaging names the code it adds or the trait the set aside cards share, never both and never neither (145078:B:1).
  message: "AddSetAsideToStaging names exactly one of code and trait, and outOfPlay only with code",
  path: ["instructions"],
});

export type Instruction = z.infer<typeof instructionSchema>;
export type SimpleInstruction = z.infer<typeof simpleInstructionSchema>;
/**
 * The instruction of the verbs `Name` names, as `Extract<Instruction, { verb: Name }>` reads for a verb with fields of its own. A verb that holds only `when` (or `code` and `when`) is one member
 * with the others of its kind (MergedVerbs), so `Extract` finds nothing for it; this gives that member, whose `verb` is the names of all of them. `From` is `SimpleInstruction` for the verbs of a Choose.
 */
type InstructionByVerb<From extends { readonly verb: string }> = { [Member in From as Member["verb"]]: Member };
export type InstructionOf<Name extends From["verb"], From extends { readonly verb: string } = Instruction> = InstructionByVerb<From>[Name];
export type PickSpec = z.infer<typeof pickSchema>;
export type Target = z.infer<typeof targetSchema>;
export type Trigger = z.infer<typeof triggerSchema>;
export type Timing = z.infer<typeof timingSchema>;
export type Cost = z.infer<typeof costSchema>;
export type Effect = z.infer<typeof effectSchema>;
export type ModifierUntil = z.infer<typeof modifierUntilSchema>;
export type ModifierStat = z.infer<typeof modifierStatSchema>;
export type Limit = z.infer<typeof limitSchema>;
export type Subject = z.infer<typeof subjectSchema>;
export type Amount = z.infer<typeof amountSchema>;
export type AmountExpr = z.infer<typeof amountExprSchema>;
export type CardRef = z.infer<typeof cardRefSchema>;
