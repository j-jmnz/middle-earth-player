// The stages of The Siege of Erebor (src/catalog/families/alep-standalone/siege.ts; the engine is src/rules/families/alep-standalone/siege/): templates for its verbs, the words of its condition, and the samples read-fields.test.ts checks them with.
import { amt, type ConditionTemplates, type Samples, type Templates } from "./family-kit.ts";
import { isObj, str, type Obj } from "./kit.ts";

// Which main quest a verb names: that of the stage of the card whose effect it is, the eastmost, each in turn from the west, the one with a code, or the one the acting player chooses.
function questWords(quest: unknown): string {
  if (isObj(quest) && typeof quest.code === "string") return `the main quest ${quest.code}`;
  if (quest === "eastmost") return "the eastmost main quest";
  if (quest === "each") return "each main quest, from the west";
  if (quest === "chosen") return "a main quest the acting player chooses";
  if (quest === "actor") return "the main quest at the stage the acting player is at";
  if (quest === "subject") return "the main quest the answered event is about";
  if (quest === "this") return "the main quest at the stage of this card";
  return "no main quest";
}

export const ALEP_SIEGE_TEMPLATES: Templates = {
  BuildStages: () => ({ text: "Setup: four stages are built in a line from west to east, the main quest cards 5A (Erebor), 4A, 3A and 2A in that order; the when revealed effects of 2A, 3A, 4A and 5A resolve in that order and each card turns to its side B; the players choose their stages at the start of each round", read: [] }),
  PutOutsideStages: (i, ctx) => ({ text: `the set-aside card ${ctx.nameOf?.(str(i.code)) ?? str(i.code)} (${str(i.code)}) is put into play faceup in the area outside the stages, where it hears the whole table${i.flipOnEasy === true ? "; in a game on Easy it shows its side B" : ""}`, read: ["code", "flipOnEasy"] }),
  AddToStage: (i) => ({ text: `${i.card === "picked" ? "the picked card" : i.card === "self" ? "this card" : "no card"} is added to the staging area of the stage of ${questWords(i.quest)} (not revealed)`, read: ["card", "quest"] }),
  DamageMainQuest: (i, ctx) => ({ text: `${amt(i.amount, ctx)} damage is dealt to ${questWords(i.quest)} (damage like any other: it can be canceled, and a main quest that cannot take damage takes none)`, read: ["amount", "quest"] }),
  HealMainQuest: (i, ctx) => ({ text: `${amt(i.amount, ctx)} damage is healed from ${questWords(i.quest)}`, read: ["amount", "quest"] }),
  SpreadMainQuestDamage: (i) => ({ text: i.anywhere === true ? `${str(i.amount)} damage is dealt among the main quests in play: the acting player chooses the main quest for each point, one main quest may take them all (no even share)` : `${str(i.amount)} damage is dealt among the main quests in play, as evenly as possible${typeof i.eastmostAtLeast === "number" ? `, at least ${i.eastmostAtLeast} to the eastmost one` : ""}; the acting player chooses where what is left goes${Array.isArray(i.taken) ? ` (engine use: the stages ${i.taken.join(", ")} are already done)` : ""}`, read: ["amount", "eastmostAtLeast", "taken", "anywhere"] }),
  DamageByEnemies: () => ({ text: "from the west, each main quest takes damage equal to the number of enemies in the staging area of its stage (a stage with no enemy deals 0 and still resolves; a main quest that should take damage and takes none, barred or canceled, leaves the step short for the \"Then\" steps after it)", read: [] }),
  AbandonMainQuest: (i) => ({ text: `${questWords(i.quest)} is abandoned (alep.abandoning-a-main-quest): its enemies move west, its locations are discarded and the players' threat rises, its players move west, its objectives and attachments leave, and the quest goes to the victory display and the stage is gone`, read: ["quest"] }),
  MoveWestOrEast: (i) => ({ text: `${i.card === "attacker" ? "the attacking enemy" : i.card === "picked" ? "the picked card" : "this card"} moves ${str(i.direction)}: it is added to the nearest staging area in play on that side of its stage (at the end of the line nothing happens)`, read: ["direction", "card"] }),
  MoveLowestWest: (i) => ({ text: `${typeof i.from === "number" ? `(engine use: from the stage ${i.from} of the line) ` : ""}from the westmost stage, the enemy in each staging area with the lowest engagement cost moves west (the first player chooses among a tie)`, read: ["from"] }),
  BarMainQuestDamage: (i) => ({ text: `${questWords(i.quest)} takes no damage until the players choose their stages in the next round`, read: ["quest"] }),
  ShieldMainQuest: (i) => ({ text: `1 resource token is placed on ${questWords(i.quest)}; the next time it would take damage, the token is removed and the damage is 1 less`, read: ["quest"] }),
  AttachToMainQuest: (i) => ({ text: `this card attaches to ${i.withoutCopy === true ? `${questWords(i.quest)} that holds no copy of this card (none: it stays where it is)` : questWords(i.quest)}`, read: ["quest", "withoutCopy"] }),
  SetStage: (i) => ({ text: `the acting player is at the stage ${str(i.stage)} of the line, from the west (engine use at the start of a round)`, read: ["stage"] }),
};

export const ALEP_SIEGE_SAMPLES: Samples = {
  BuildStages: [{ verb: "BuildStages" }],
  PutOutsideStages: [{ verb: "PutOutsideStages", code: "502006" }, { verb: "PutOutsideStages", code: "502007", flipOnEasy: true }],
  AddToStage: [{ verb: "AddToStage", card: "self", quest: "eastmost" }, { verb: "AddToStage", card: "picked", quest: { code: "502005" } }],
  DamageMainQuest: [{ verb: "DamageMainQuest", amount: 1, quest: "this" }, { verb: "DamageMainQuest", amount: 2, quest: "eastmost" }, { verb: "DamageMainQuest", amount: 1, quest: { code: "502005" } }, { verb: "DamageMainQuest", amount: 1, quest: "chosen" }],
  HealMainQuest: [{ verb: "HealMainQuest", amount: 1, quest: "this" }, { verb: "HealMainQuest", amount: 1, quest: "each" }],
  SpreadMainQuestDamage: [{ verb: "SpreadMainQuestDamage", amount: 2, anywhere: true }, { verb: "SpreadMainQuestDamage", amount: 3, eastmostAtLeast: 1, taken: [0] }, { verb: "SpreadMainQuestDamage", amount: 3 }],
  DamageByEnemies: [{ verb: "DamageByEnemies" }],
  AbandonMainQuest: [{ verb: "AbandonMainQuest", quest: "subject" }, { verb: "AbandonMainQuest", quest: "this" }],
  MoveWestOrEast: [{ verb: "MoveWestOrEast", direction: "west" }, { verb: "MoveWestOrEast", direction: "east", card: "attacker" }, { verb: "MoveWestOrEast", direction: "east", card: "picked" }],
  MoveLowestWest: [{ verb: "MoveLowestWest" }, { verb: "MoveLowestWest", from: 1 }],
  BarMainQuestDamage: [{ verb: "BarMainQuestDamage", quest: "this" }],
  ShieldMainQuest: [{ verb: "ShieldMainQuest", quest: "this" }],
  AttachToMainQuest: [{ verb: "AttachToMainQuest", quest: { code: "502005" } }, { verb: "AttachToMainQuest", quest: "eastmost", withoutCopy: true }],
  SetStage: [{ verb: "SetStage", stage: 1 }],
};

const SIEGE_CONDITION: Readonly<Record<string, string>> = {
  easy: "the game plays on Easy (Eastern Assault shows its side B)",
  onlyErebor: "Erebor is the only main quest in play",
  fewerEnemiesThanStages: "fewer enemies are in play than there are stages",
  questedHere: "the players at the stage of this card quested successfully (heard once for each stage)",
  subjectHere: "the card the event is about lies at the stage of this card",
  damageToHere: "the damage the event announces is to the main quest at the stage of this card",
  westOfHere: "a stage is in play west of the stage of this card (of the attacking enemy when the record names it)",
  eastOfHere: "a stage is in play east of the stage of this card",
  damagedHere: "the main quest at the stage of this card holds damage",
  actorHere: "the player who triggers it is at the stage of this card (only such a player is offered it)",
  stageInPlay: "the main quest with the code is in play",
  noEnemiesEastmost: "no enemy is in the staging area of the eastmost stage",
};

export const ALEP_SIEGE_CONDITIONS: ConditionTemplates = {
  siege: (c) => {
    if (c.is === "damageAtLeast") return { text: `the main quest the event is about holds at least ${str(c.base ?? 0)} damage${typeof c.perPlayer === "number" ? ` plus ${c.perPlayer} for each player in the game` : ""}`, read: ["is", "base", "perPlayer"] };
    if (c.is === "stageInPlay") return { text: `the main quest ${str(c.code)} is in play`, read: ["is", "code"] };
    if (c.is === "westOfHere" && c.card === "attacker") return { text: "a stage is in play west of the stage of the attacking enemy", read: ["is", "card"] };
    if (c.is === "selfDamageAtLeast") return { text: `this card holds at least ${str(c.base ?? 0)} damage`, read: ["is", "base"] };
    return { text: SIEGE_CONDITION[str(c.is)] ?? str(c.is), read: ["is"] };
  },
};

export const ALEP_SIEGE_CONDITION_SAMPLES: Samples = {
  siege: ["easy", "onlyErebor", "fewerEnemiesThanStages", "questedHere", "subjectHere", "damageToHere", "noEnemiesEastmost", "westOfHere", "eastOfHere", "damagedHere", "actorHere"].map((is): Obj => ({ kind: "siege", is })).concat([{ kind: "siege", is: "westOfHere", card: "attacker" }, { kind: "siege", is: "stageInPlay", code: "502004" }, { kind: "siege", is: "selfDamageAtLeast", base: 3 }, { kind: "siege", is: "damageAtLeast", base: 8 }, { kind: "siege", is: "damageAtLeast", base: 8, perPlayer: 1 }]),
};
