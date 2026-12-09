import type { Condition, Effect, Instruction, PickSpec } from "../../../catalog/boundary.ts";

import { STAGES } from "./the-gap-of-rohan-quest.ts";
import { EACH_PLAYER, CAN_PICK, IN_STAGING, PHASE, GALMOD, ESCORT, SNOWBANK, UNNATURAL_COLD, GALMOD_OBJECTIVE, MY_CHARACTER, MY_READY_CHARACTER } from "./the-gap-of-rohan-kit.ts";

// Records for The Gap of Rohan (Oaths of the Rohirrim part 6, fan-made). Every line is read from the scan ledger (data/printed/oaths-of-the-rohirrim.json); the keyword lines Surge are read from the cards. The readings of each line are in
// docs/scenarios/oaths-of-the-rohirrim/the-gap-of-rohan.md. The systems are the eorl family's: Frostbite X (eorl/gap/frostbite.ts), the time counters of Gálmód (eorl/gap/time-gal.ts, with the Time X engine of Angmar Awakened), the replacement of progress and damage by Snowbank (eorl/gap/snowbank.ts) and Unnatural Cold's search
// (eorl/gap/attach-found.ts). The quest cards are in the-gap-of-rohan-quest.ts.
// Rules: alep.frostbite, mec108.time-x, rr.replacement-effects, rr.guarded, rr.explored, rr.attachment-cards, rr.shadow-effects, rr.travel, rr.blank, rr.immune, rr.forced (data/rules/entries.json).
const SELF = "self" as const;
const HOLD = "whileSourceInPlay" as const;
const stat = (name: string, amount = 1): Instruction => ({ verb: "ModifyStat", stat: name as never, amount, until: HOLD, target: SELF });
// "Attacking enemy gets +X Attack for this attack. X is the Frostbite value on the main quest."
const ATTACKER_PLUS_FROSTBITE: Instruction = { verb: "ModifyStat", stat: "attack", amount: { frostbite: true }, until: "endOfAttack", target: "attacker" };
// The top card of the encounter deck the effect just discarded is a treachery card.
const DISCARDED_TREACHERY: Condition = { kind: "less", left: 0, right: { discardedMatching: { type: "treachery", control: "any" } } };
const MY_ALLY: PickSpec = { type: "ally", control: "you" };
const MY_HERO_READY: PickSpec = { type: "hero", control: "you", state: "ready", canExhaust: true };
const SNOWBANK_PICK: PickSpec = { type: "location", control: "any", stagingOnly: true, names: ["Snowbank"] };
// A copy of Snowbank in the encounter discard pile.
const SNOWBANK_IN_DISCARD: PickSpec = { type: "location", control: "any", from: "encounterDiscard", names: ["Snowbank"] };
const COLD_ATTACHED: PickSpec = { type: "card", control: "any", allInPlay: true, attached: true, names: ["Unnatural Cold"] };
// "Attach to the main quest": the ally that entered play (enteredPlay) or the enemy that was revealed, added to the staging area or put into play engaged (addedToStaging, which every such enemy announces); it is dealt 1 damage; an ally's controller may exhaust it to cancel that effect (303095:A:1).
const COLD_DAMAGE: Instruction = { verb: "DamageCard", amount: 1, target: "subject" };

export const AUTHORED_EFFECTS: readonly Effect[] = [
  // 303084 Gálmód (objective). Time 7 (the keyword; the Setup and the stages put the counters on him, eorl/gap/time-gal.ts). When the last time counter is removed, the players lose the game.
  { id: "303084:constant:1", cardCode: GALMOD, lines: ["303084:A:1"], timing: "constant", instructions: [{ verb: "Time", amount: 7 }] },
  { id: "303084:forced:1", cardCode: GALMOD, lines: ["303084:A:2"], timing: "forced", trigger: "lastTimeCounterRemoved", subject: SELF, instructions: [{ verb: "LoseGame", reason: "The last time counter left Gálmód" }] },

  // 303085 Gálmód's Escort (Immune is the keyword). It cannot leave the staging area except by being destroyed (`leavesStagingWhenDefeated`), is considered engaged with each player (it attacks each in turn with a shadow card of its own for each attack, and any player may attack it),
  // and is never engaged. A:2: damage that would be dealt to it is dealt as progress to a copy of Snowbank in the staging area first (core/damage.ts, eorl/gap/snowbank.ts).
  {
    id: "303085:constant:1",
    cardCode: ESCORT,
    lines: ["303085:A:1"],
    timing: "constant",
    instructions: [stat("cannotLeaveStaging"), stat("leavesStagingWhenDefeated"), stat("engagedWithAll"), stat("cannotBeEngaged"), stat("attackableByAny")],
  },
  { id: "303085:constant:2", cardCode: ESCORT, lines: ["303085:A:2"], timing: "constant", instructions: [stat("damageToSnowbank")] },

  // 303086 Frantic Dunlending (Surge is the keyword). Forced: at the end of the round it returns to the staging area (it is returned, not added). Shadow: +X Attack, X the Frostbite value of the main quest.
  { id: "303086:forced:1", cardCode: "303086", lines: ["303086:A:2"], timing: "forced", trigger: "endOfRound", condition: { kind: "sourceIn", zone: "engaged" }, instructions: [{ verb: "ReturnToStaging", target: { kind: "self" } }] },
  { id: "303086:shadow:1", cardCode: "303086", lines: ["303086:A:3"], timing: "shadow", instructions: [ATTACKER_PLUS_FROSTBITE] },

  // 303087 Dunlending Rearguard. Forced: at the end of the encounter phase, in the staging area, it removes 1 time counter from Gálmód.
  {
    id: "303087:forced:1",
    cardCode: "303087",
    lines: ["303087:A:1"],
    timing: "forced",
    trigger: "endOfPhase",
    condition: { kind: "all", conditions: [PHASE("Encounter"), IN_STAGING] },
    instructions: [{ verb: "Pick", pick: { ...GALMOD_OBJECTIVE, timeCounter: true } }, { verb: "RemoveTimeCounters", target: "picked" }],
  },

  // 303088 Snowbank. A:1: the copies take the progress that would go on a quest card or the active location (the flag `progressToSnowbank`, read where progress is placed, eorl/gap/snowbank.ts). A:2 Quest Action: a ready hero exhausts to place X progress on this location, X its printed Attack.
  // A:3 Shadow: it is added to the staging area.
  { id: "303088:constant:1", cardCode: SNOWBANK, lines: ["303088:A:1"], timing: "constant", instructions: [stat("progressToSnowbank")] },
  {
    id: "303088:action:1",
    cardCode: SNOWBANK,
    lines: ["303088:A:2"],
    timing: "action",
    condition: { kind: "all", conditions: [PHASE("Quest"), CAN_PICK(MY_HERO_READY)] },
    instructions: [{ verb: "Pick", pick: MY_HERO_READY }, { verb: "Exhaust", target: { kind: "picked" } }, { verb: "PlaceProgressOn", amount: { stat: "attack", of: "picked", printed: true }, target: "self" }],
  },
  { id: "303088:shadow:1", cardCode: SNOWBANK, lines: ["303088:A:3"], timing: "shadow", instructions: [{ verb: "MoveEncounterCard", card: "self", to: "staging" }] },

  // 303089 Exposed Ridge. A:1: while in the staging area no progress is placed on it. A:2 Travel: 1 damage to each exhausted character the first player controls (a cost: with none the players cannot travel here, eorl/index.ts).
  { id: "303089:constant:1", cardCode: "303089", lines: ["303089:A:1"], timing: "constant", condition: IN_STAGING, instructions: [stat("noProgressPlaced")] },
  { id: "303089:travel:1", cardCode: "303089", lines: ["303089:A:2"], timing: "travel", instructions: [{ verb: "DamageEach", amount: 1, pick: { type: "character", control: "any", controlledBy: "firstPlayer", state: "exhausted" } }] },

  // 303090 Frozen Lake. A:1: while it is the active location the staged copies of Snowbank are blank. A:2 Forced: after it leaves play as an explored location the top card of the encounter deck is discarded; a treachery makes each player discard an ally they control.
  {
    id: "303090:constant:1",
    cardCode: "303090",
    lines: ["303090:A:1"],
    timing: "constant",
    condition: { kind: "sourceIn", zone: "activeLocation" },
    // The text box includes its Traits (rr.blank), as for 10168's burden.
    instructions: [{ verb: "ModifyStat", stat: "blankText", amount: 1, until: HOLD, holders: SNOWBANK_PICK }, { verb: "ModifyStat", stat: "blanksTraits", amount: 1, until: HOLD, holders: SNOWBANK_PICK }],
  },
  {
    id: "303090:forced:1",
    cardCode: "303090",
    lines: ["303090:A:2"],
    timing: "forced",
    trigger: "leftPlay",
    subject: SELF,
    condition: { kind: "subjectExplored" },
    instructions: [
      { verb: "DiscardEncounterTop", count: 1, reset: true },
      EACH_PLAYER([{ verb: "Pick", pick: MY_ALLY, when: DISCARDED_TREACHERY }, { verb: "Discard", target: { kind: "picked" }, when: { kind: "all", conditions: [DISCARDED_TREACHERY, CAN_PICK(MY_ALLY)] } }]),
    ],
  },

  // 303091 Slippery Hill. X, its quest points, is 1 more than the number of allies controlled by the player with the most allies.
  { id: "303091:constant:1", cardCode: "303091", lines: ["303091:A:1"], timing: "constant", instructions: [{ verb: "ModifyStat", stat: "questPoints", amount: { mostPerPlayer: MY_ALLY, plus: 1 }, until: HOLD, target: SELF }] },

  // 303092 Snow Squall. When Revealed: 2 copies of Snowbank from the encounter discard pile join the staging area (not revealed); with fewer than 2 copies there, it gains surge. Shadow: 1 copy from the discard pile joins the staging area.
  {
    id: "303092:whenRevealed:1",
    cardCode: "303092",
    lines: ["303092:A:1"],
    timing: "whenRevealed",
    instructions: [
      { verb: "GainSurge", when: { kind: "less", left: { count: SNOWBANK_IN_DISCARD }, right: 2 } },
      { verb: "SearchMove", type: "location", title: "Snowbank", to: "staging", discardOnly: true },
      { verb: "SearchMove", type: "location", title: "Snowbank", to: "staging", discardOnly: true },
    ],
  },
  { id: "303092:shadow:1", cardCode: "303092", lines: ["303092:A:2"], timing: "shadow", instructions: [{ verb: "SearchMove", type: "location", title: "Snowbank", to: "staging", discardOnly: true }] },

  // 303093 Frozen Solid. When Revealed: each attachment the players control is exhausted and attachments cannot ready until the end of the round; with no attachment exhausted this way (none ready) it gains surge.
  {
    id: "303093:whenRevealed:1",
    cardCode: "303093",
    lines: ["303093:A:1"],
    timing: "whenRevealed",
    instructions: [
      { verb: "GainSurge", when: { kind: "not", condition: { kind: "canPick", pick: { type: "attachment", control: "any", controlled: true, state: "ready" } } } },
      { verb: "ExhaustEach", pick: { type: "attachment", control: "any", controlled: true } },
      { verb: "ModifyStat", stat: "cannotReady", amount: 1, until: "endOfRound", target: "playerAttachments" },
    ],
  },

  // 303094 Stumble in the Snow. When Revealed: each player exhausts a character they control (a ready one when they have one) and deals X damage to it, X the Frostbite value of the main quest. Shadow: the defending character cannot ready until the end of the round.
  {
    id: "303094:whenRevealed:1",
    cardCode: "303094",
    lines: ["303094:A:1"],
    timing: "whenRevealed",
    instructions: [
      EACH_PLAYER([
        { verb: "Pick", pick: MY_READY_CHARACTER },
        { verb: "Pick", pick: MY_CHARACTER, when: { kind: "not", condition: { kind: "canPick", pick: MY_READY_CHARACTER } } },
        { verb: "Exhaust", target: { kind: "picked" } },
        { verb: "DamageCard", amount: { frostbite: true }, target: "picked" },
      ]),
    ],
  },
  { id: "303094:shadow:1", cardCode: "303094", lines: ["303094:A:2"], timing: "shadow", instructions: [{ verb: "ModifyStat", stat: "cannotReady", amount: 1, until: "endOfRound", target: "defender" }] },

  // 303095 Unnatural Cold. While attached to a quest it counts as a Condition attachment with the Forced effect: after an ally or enemy enters play, 1 damage is dealt to it; an ally's controller may exhaust it to cancel that damage. When Revealed: attach to the main quest
  // unless a copy is attached (then it is discarded as a treachery, with no surge).
  { id: "303095:constant:1", cardCode: UNNATURAL_COLD, lines: ["303095:A:1"], timing: "constant", instructions: [{ verb: "CountsAs", cardType: "attachment", trait: "Condition" }] },
  {
    id: "303095:forced:1",
    cardCode: UNNATURAL_COLD,
    lines: ["303095:A:1"],
    timing: "forced",
    trigger: "enteredPlay",
    subject: { type: "ally", control: "any" },
    condition: { kind: "sourceIn", zone: "attached" },
    instructions: [{ verb: "Choose", who: "actor", options: [{ id: "exhaust", requires: { kind: "matches", card: "subject", pick: { type: "ally", control: "any", state: "ready" } }, instructions: [{ verb: "Exhaust", target: { kind: "ref", ref: "subject" } }] }, { id: "damage", instructions: [COLD_DAMAGE] }] }],
  },
  { id: "303095:forced:2", cardCode: UNNATURAL_COLD, lines: ["303095:A:1"], timing: "forced", trigger: "addedToStaging", subject: { type: "enemy", control: "any", staging: true }, condition: { kind: "sourceIn", zone: "attached" }, instructions: [COLD_DAMAGE] },
  { id: "303095:whenRevealed:1", cardCode: UNNATURAL_COLD, lines: ["303095:A:2"], timing: "whenRevealed", instructions: [{ verb: "AttachToQuest", main: true, when: { kind: "not", condition: { kind: "count", pick: COLD_ATTACHED, min: 1 } } }] },

  // 303096 White Wall (Surge is the keyword; a side quest with no printed quest points). A:2: +4 quest points for each player. A:3 Forced: at the beginning of the quest phase a copy of Snowbank from the encounter discard pile is added to the staging area.
  { id: "303096:constant:1", cardCode: "303096", lines: ["303096:A:2"], timing: "constant", instructions: [{ verb: "ModifyStat", stat: "questPoints", amount: { players: true, times: 4 }, until: HOLD, target: SELF }] },
  {
    id: "303096:forced:1",
    cardCode: "303096",
    lines: ["303096:A:3"],
    timing: "forced",
    trigger: "beginningOfPhase",
    condition: { kind: "all", conditions: [PHASE("Quest"), IN_STAGING] },
    instructions: [{ verb: "SearchMove", type: "location", title: "Snowbank", to: "staging", discardOnly: true }],
  },

  ...STAGES,
];

export const AUTHORED_REPLACES: readonly string[] = [];
