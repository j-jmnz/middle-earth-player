// The vocabulary the burden deck, the Ring-bearer's life and the other encounter effects of Flight to the Ford add to effect records: simple verbs, triggers and stat flags.
// effect-schema-verbs.ts, effect-schema.ts and effect-schema-stats.ts compose them.
import { z } from "zod";

import type { CatalogFamily } from "../family-manifest.ts";
import { positiveAmountSchema } from "../effect-schema-amount.ts";
import { when } from "../effect-schema-conditions.ts";
import { pickSchema } from "../effect-schema-pick.ts";
import { verbFlags } from "../verb-flags.ts";

const VERBS = [
  // Setup: the Ring-bearer's life is set to `value` (mec109.ringbearers-life). The scenario's definition already starts the
  // game with it (data/scenarios `life`); this verb is how the Setup record says so.
  z.strictObject({ verb: z.literal("SetLife"), value: z.number().int().positive(), ...when }),
  // The Ring-bearer's life goes down by `amount`, to a minimum of 0, and the step names its cause. Healing never raises it. At 0
  // the players lose the game (mec109.ringbearers-life). Nothing happens in a game with no life number.
  z.strictObject({ verb: z.literal("ReduceLife"), amount: positiveAmountSchema, ...when }),
  // Setup: the burden deck is shuffled (mec109.burden-deck).
  z.strictObject({ verb: z.literal("ShuffleBurdenDeck"), ...when }),
  // The actor reveals the top card of the burden deck and resolves it as if it were just revealed from the encounter deck: its
  // keywords and When Revealed effects resolve, and a treachery goes to the encounter discard pile (mec109.burden-deck). It is
  // not offered to the cancels of a card revealed from the encounter deck. Nothing is revealed when the burden deck is empty.
  z.strictObject({ verb: z.literal("RevealBurden"), ...when }),
  // The top card of the burden deck goes into the encounter deck: shuffled in (`encounterShuffle`), or placed on top
  // (`encounterTop`). Nothing happens when the burden deck is empty.
  z.strictObject({ verb: z.literal("MoveBurden"), to: z.enum(["encounterShuffle", "encounterTop"]), ...when }),
  // When Revealed: the source treachery is attached to the Ring-bearer, the hero that has the Ring-bearer trait ("Attach to the
  // Ring-bearer"). It stays in the encounter discard pile when there is no Ring-bearer in play.
  z.strictObject({ verb: z.literal("AttachSelfToRingBearer"), ...when }),
  // Each enemy engaged with a player makes an immediate attack against that player, one after the other in player order
  // (rr.attacks-outside-the-combat-phase). The running effect counts the attacks made, so `noneReturned` reads true when no
  // enemy attacked. `enemy` is engine use: the enemy whose attack is next.
  // `own`: only the enemies engaged with the actor ("Each Undead enemy engaged with you makes an immediate attack", 144026:A:2).
  // `notStaging`: only enemies in an engagement area, not a staging enemy considered engaged ("Each enemy engaged with a player, and not in the staging area", 142086:A:2).
  // `trait`: only the engaged enemies with this trait ("All engaged Troll enemies attack", 900208:A:1); `notTrait`: only those without it ("Each engaged non-Ship enemy makes an immediate attack", 11067:A:1).
  z.strictObject({ verb: z.literal("ImmediateAttackEach"), enemy: z.string().min(1).optional(), shadow: z.literal(false).optional(), trait: z.string().min(1).optional(), notTrait: z.string().min(1).optional(), own: z.literal(true).optional(), notStaging: z.literal(true).optional(), ...when }),
  // Setup: one copy of the card goes into each player's deck, which is shuffled ("each player shuffles 1 copy of Poisoned Counsels into his deck", 143072:A:1; a burden that functions like a
  // player card, mec112.poisoned-counsels-searching-eye). The Setup runs once the starting hands are drawn, so the copy is never in an opening hand. Inside a Choose of the quest card's Setup it makes the record run. A Campaign Setup shuffles a copy in with `ShuffleIntoEachDeck` (campaign family) instead; this one is for a scenario's own Setup.
  verbFlags(z.strictObject({ verb: z.literal("ShuffleCopyIntoEachDeck"), code: z.string().min(1), ...when }), { setupRuns: "inChoose" }),
  // The first player token passes to the next player in the game; with no other player it stays (rr.first-player).
  z.strictObject({ verb: z.literal("PassFirstPlayer"), ...when }),
  // The quest phase ends at once: the cards it has yet to reveal are not revealed and the quest is not resolved
  // (rr.step-3-3). Nothing happens outside the quest phase.
  // `own`: only the acting player's quest phase ends, once the areas are separate ("End your quest phase (do not resolve the quest)", 148004:A:1): no more cards are revealed for that player, his characters stop being committed and his quest is not resolved
  // (ScenarioState.questEnded); the other players finish theirs. With one shared staging area it ends the phase as it does without `own`.
  z.strictObject({ verb: z.literal("EndQuestPhase"), own: z.literal(true).optional(), ...when }),
  // All the progress on the current quest card is removed: the encounter side quest that is the current quest while one is (mec108.side-quests-in-play: "If this attack destroys a character, remove all progress from the current quest", 10025:A:2), else the main quest card.
  // `of: stage` is the main quest card whatever the current quest is ("discard all progress from this stage", 10015:B:2).
  z.strictObject({ verb: z.literal("RemoveAllQuestProgress"), of: z.literal("stage").optional(), ...when }),
  // A lasting set: the stat of each card that matches `holders` now is set to `value` until `until`, whatever else modifies it
  // (rr.modifiers: "reduce ... to 0"). `holders` is read from the actor's side; `target: picked` sets the stat of the card last picked instead ("reduce the chosen attribute of that enemy to 0", 301008:A:2).
  // `threat` is the Threat of an enemy or a location.
  z.strictObject({
    verb: z.literal("SetStatUntil"),
    stat: z.enum(["willpower", "attack", "defense", "threat"]),
    value: z.number().int().min(0),
    until: z.enum(["endOfPhase", "endOfRound"]),
    holders: pickSchema.optional(),
    target: z.literal("picked").optional(),
    ...when,
  }),
] as const;

const TRIGGERS = [
  // About a card in play (a location): progress was just placed on it and it is still in play (141061:A:2). Each placement is one
  // event, whatever the number of tokens.
  "progressPlaced",
] as const;

const FLAGS = [
  // On a hero: damage that would be placed on it reduces the Ring-bearer's life by that much instead (141057:A:2).
  "damageToLife",
  // On a card: damage cannot be healed from it (141057:A:1).
  "cannotBeHealed",
  // On an enemy: it is not dealt a shadow card (141061:A:1).
  "noShadowDealt",
  // On the table: no player draws in the draw cards step of the resource phase ("Skip the draw cards step during the first round of the game", 141078:A:2).
  "skipDraw",
] as const;

export const manifest = { name: "burden", verbs: VERBS, triggers: TRIGGERS, flags: FLAGS } as const satisfies CatalogFamily;
