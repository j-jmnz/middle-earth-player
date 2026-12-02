import type { Condition, Effect, PickSpec } from "../../../../catalog/boundary.ts";

// A Storm on Cobas Haven Nightmare (deck 9053, data/printed/nightmare.json). The setup card's three lines are table flags and a stage cap: the Dol Amroth objective of the Setup is picked at random (`setupSearchRandom`), Raider Flagship cannot guard (`cannotGuard`) and no more than 5 progress
// go on the current quest each round while a player is engaged with it (`stageProgressCap`); side B is the recipe the build applies (its lines are inert). The two new objectives are Guarded towers with an Action of their own, Ramming Ship is the Dreadnaught's copy, and Broken Rudder
// and Grappled! attach to Ship objectives as Conditions as Taking on Water does. New to the box: the archery bound to Ship objectives (`archeryToShips`), the shift of a Sailing test's success symbol costing a Ship damage (the trigger `sailingShifted`) and the starred Forced effect that
// attaches Broken Rudder after the test (`discardedInSailingTest`, `AttachSelf` to a ship `committed` to the test). The readings are in docs/scenarios/dream-chaser/a-storm-on-cobas-haven.md (Nightmare).
// Rules: rr.guarded, rr.objective-cards, rr.action, rr.travel, rr.cost, rr.first-player, rr.defending-player, rr.engaged, rr.step-6-4-2, rr.shadow-effects, rr.attachment-cards, dcce.corsair-deck, dcce.boarding, dcce.archery, dcce.ship-objectives, dcce.sailing-tests,
// faq.enemy-attacks-outside-combat (data/rules/entries.json).
const IN_STAGING = { kind: "sourceIn", zone: "staging" } as const satisfies Condition;
// An objective in the staging area that no encounter card guards, and one that does.
const UNGUARDED_OBJECTIVE: PickSpec = { type: "objective", control: "any", stagingOnly: true, hasGuard: false };
const GUARDED_OBJECTIVE: PickSpec = { type: "objective", control: "any", stagingOnly: true, hasGuard: true };
const CAN_GUARD: Condition = { kind: "canPick", pick: UNGUARDED_OBJECTIVE };
// A Ship objective a player controls, and any Ship objective in play.
const YOUR_SHIP: PickSpec = { type: "character", control: "you", trait: "Ship" };
const ANY_SHIP: PickSpec = { type: "character", control: "any", trait: "Ship" };
const READY_CHARACTER: PickSpec = { type: "character", control: "you", state: "ready" };
const FLAGSHIP: PickSpec = { type: "enemy", control: "any", staging: true, names: ["Raider Flagship"] };
const ENGAGED_FLAGSHIP: Condition = { kind: "count", pick: { type: "enemy", control: "any", names: ["Raider Flagship"] }, min: 1 };
const CONTROLLED: Condition = { kind: "controlledByPlayers" };

// "Guarded." and "If X is free of encounters, add it to the staging area, controlled by the players." of a new tower (12134:A:1, A:2 do the same on the base towers).
const guardedTower = (code: string): Effect[] => [
  { id: `${code}:whenRevealed:1`, cardCode: code, lines: [`${code}:A:1`], timing: "whenRevealed", instructions: [{ verb: "GuardObjective" }] },
  { id: `${code}:constant:1`, cardCode: code, lines: [`${code}:A:2`], timing: "constant", instructions: [{ verb: "ControlWhenFree" }] },
];

// "Counts as a Condition attachment ... Action: Exhaust 3 characters you control to discard X": a treachery that attaches to a Ship objective when revealed (12132:A:1 and Taking on Water's Action, the ship's controller may use it).
const conditionOnShip = (code: string, line: string): Effect[] => [
  { id: `${code}:whenRevealed:1`, cardCode: code, lines: [line], timing: "whenRevealed", instructions: [{ verb: "AttachSelf", to: { kind: "ship" } }] },
  { id: `${code}:constant:1`, cardCode: code, lines: [line], timing: "constant", instructions: [{ verb: "CountsAs", cardType: "attachment", trait: "Condition" }] },
  {
    id: `${code}:action:1`,
    cardCode: code,
    lines: [line],
    timing: "action",
    condition: { kind: "count", pick: READY_CHARACTER, min: 3 },
    instructions: [{ verb: "Repeat", times: 3, instructions: [{ verb: "Pick", pick: READY_CHARACTER }, { verb: "Exhaust", target: { kind: "picked" } }] }, { verb: "Discard", target: { kind: "self" } }],
  },
];

export const AUTHORED_EFFECTS: readonly Effect[] = [
  // 905301 A Storm on Cobas Haven Nightmare (setup card). A:2: the Dol Amroth objective the Setup puts into play is found at random among the six, nobody chooses. A:3: Raider Flagship cannot guard an objective. A:4: while a player is engaged with it no more than 5 progress is
  // placed on the current quest each round (from any source).
  { id: "905301:constant:1", cardCode: "905301", lines: ["905301:A:2"], timing: "constant", instructions: [{ verb: "ModifyStat", stat: "setupSearchRandom", amount: 1, until: "whileSourceInPlay", target: "table" }] },
  { id: "905301:constant:2", cardCode: "905301", lines: ["905301:A:3"], timing: "constant", instructions: [{ verb: "ModifyStat", stat: "cannotGuard", amount: 1, until: "whileSourceInPlay", holders: FLAGSHIP }] },
  { id: "905301:constant:3", cardCode: "905301", lines: ["905301:A:4"], timing: "constant", condition: ENGAGED_FLAGSHIP, instructions: [{ verb: "ModifyStat", stat: "stageProgressCap", amount: 5, until: "whileSourceInPlay", target: "areaStage" }] },

  // 905302 Aearlang. Guarded; free of encounters it is controlled by the players; Action: exhaust it to ready a hero (any player may trigger it).
  ...guardedTower("905302"),
  {
    id: "905302:action:1",
    cardCode: "905302",
    lines: ["905302:A:3"],
    timing: "action",
    condition: { kind: "all", conditions: [CONTROLLED, { kind: "canPick", pick: { type: "hero", control: "any", state: "exhausted" } }] },
    cost: { kind: "exhaustSelf" },
    instructions: [{ verb: "Pick", pick: { type: "hero", control: "any", state: "exhausted" } }, { verb: "Ready", target: "picked" }],
  },

  // 905303 Docks of Dol Amroth. As Aearlang; Action: exhaust it to heal 2 damage from a Ship objective (any player's).
  ...guardedTower("905303"),
  {
    id: "905303:action:1",
    cardCode: "905303",
    lines: ["905303:A:3"],
    timing: "action",
    condition: { kind: "all", conditions: [CONTROLLED, { kind: "canPick", pick: { ...ANY_SHIP, damaged: true } }] },
    cost: { kind: "exhaustSelf" },
    instructions: [{ verb: "Pick", pick: { ...ANY_SHIP, damaged: true } }, { verb: "Heal", amount: 2, target: "picked" }],
  },

  // 905304 Ramming Ship. A:1: it cannot have attachments. A:2: after it engages you it gets +4 Attack until the end of the round. A:3 (Shadow): the top card of the Corsair deck enters play engaged with you, dealt a shadow card.
  { id: "905304:constant:1", cardCode: "905304", lines: ["905304:A:1"], timing: "constant", instructions: [{ verb: "ModifyStat", stat: "cannotHaveAttachments", amount: 1, until: "whileSourceInPlay", target: "self" }] },
  { id: "905304:forced:1", cardCode: "905304", lines: ["905304:A:2"], timing: "forced", trigger: "engaged", subject: "self", eventSeat: "you", instructions: [{ verb: "ModifyStat", stat: "attack", amount: 4, until: "endOfRound", target: "self" }] },
  { id: "905304:shadow:1", cardCode: "905304", lines: ["905304:A:3"], timing: "shadow", instructions: [{ verb: "RevealCorsair", shadow: 1 }] },

  // 905305 Fang of Sahír. Forced: when it engages you, you either deal 3 damage to a Ship objective you control or it makes an immediate attack; an option that changes nothing is not offered.
  {
    id: "905305:forced:1",
    cardCode: "905305",
    lines: ["905305:A:1"],
    timing: "forced",
    trigger: "engaged",
    subject: "self",
    eventSeat: "you",
    instructions: [
      {
        verb: "Choose",
        who: "actor",
        options: [
          { id: "damage", requires: { kind: "canPick", pick: YOUR_SHIP }, instructions: [{ verb: "Pick", pick: YOUR_SHIP }, { verb: "DamageShip", amount: 3 }] },
          { id: "attack", instructions: [{ verb: "ImmediateAttack" }] },
        ],
      },
    ],
  },

  // 905306 City Under Siege. A:1: in the staging area it gains archery 2 and the damage of the archery keyword must be applied to Ship objectives. A:2 (Shadow): an attacking enemy that guards an objective returns to the staging area once the attack ends.
  {
    id: "905306:constant:1",
    cardCode: "905306",
    lines: ["905306:A:1"],
    timing: "constant",
    condition: IN_STAGING,
    instructions: [{ verb: "ModifyStat", stat: "archery", amount: 2, until: "whileSourceInPlay", target: "self" }, { verb: "ModifyStat", stat: "archeryToShips", amount: 1, until: "whileSourceInPlay", target: "table" }],
  },
  {
    id: "905306:shadow:1",
    cardCode: "905306",
    lines: ["905306:A:2"],
    timing: "shadow",
    instructions: [{ verb: "AfterAttack", instructions: [{ verb: "ReturnToStaging", target: { kind: "self" }, when: { kind: "matches", card: "self", pick: { type: "enemy", control: "any", staging: true, isGuard: true } } }] }],
  },

  // 905307 Sea-wall. A:1: +2 Threat and +2 quest points for each objective guarded by an encounter card, read live. A:2 (Shadow): the attacking enemy gets +1 Attack for each such objective until the end of the attack.
  {
    id: "905307:constant:1",
    cardCode: "905307",
    lines: ["905307:A:1"],
    timing: "constant",
    instructions: [
      { verb: "ModifyStat", stat: "threat", amount: { count: GUARDED_OBJECTIVE, times: 2 }, until: "whileSourceInPlay", target: "self" },
      { verb: "ModifyStat", stat: "questPoints", amount: { count: GUARDED_OBJECTIVE, times: 2 }, until: "whileSourceInPlay", target: "self" },
    ],
  },
  { id: "905307:shadow:1", cardCode: "905307", lines: ["905307:A:2"], timing: "shadow", instructions: [{ verb: "ModifyStat", stat: "attack", amount: { count: GUARDED_OBJECTIVE }, until: "endOfAttack", target: "attacker" }] },

  // 905308 War-torn Waters. A:1: in the staging area it gains Siege Ship's Forced effect: at the end of the quest phase, when it guards no objective and an unguarded objective is in the staging area, it attaches to that objective, guarding it. A:2 (Travel): 2 damage to each Ship objective.
  {
    id: "905308:forced:1",
    cardCode: "905308",
    lines: ["905308:A:1"],
    timing: "forced",
    trigger: "endOfPhase",
    condition: { kind: "all", conditions: [{ kind: "phase", is: "Quest" }, IN_STAGING, { kind: "matches", card: "self", pick: { type: "location", control: "any", isGuard: false } }, CAN_GUARD] },
    instructions: [{ verb: "Pick", pick: UNGUARDED_OBJECTIVE }, { verb: "AttachGuard", to: "picked" }],
  },
  { id: "905308:travel:1", cardCode: "905308", lines: ["905308:A:2"], timing: "travel", instructions: [{ verb: "Each", pick: ANY_SHIP, instructions: [{ verb: "DamageCard", amount: 2, target: "picked" }] }] },

  // 905309 Broken Rudder. A:1 When Revealed: it attaches to a Ship objective the first player chooses and counts as a Condition attachment; for each Sailing success symbol the first player shifts on-course the attached objective takes 1 damage (the symbol is canceled unless the damage is dealt);
  // Action: exhaust 3 characters you control to discard it. A:2 (starred Forced): after the Sailing test that discarded it ends it attaches to a Ship objective committed to the test.
  ...conditionOnShip("905309", "905309:A:1"),
  { id: "905309:forced:1", cardCode: "905309", lines: ["905309:A:1"], timing: "forced", trigger: "sailingShifted", instructions: [{ verb: "DamageCard", amount: 1, target: "host" }] },
  { id: "905309:forced:2", cardCode: "905309", lines: ["905309:A:2"], timing: "forced", trigger: "discardedInSailingTest", subject: "self", instructions: [{ verb: "AttachSelf", to: { kind: "ship", committed: true } }] },

  // 905310 Grappled!. A:1 When Revealed: it attaches to a Ship objective the first player chooses and counts as a Condition attachment: the attached objective cannot ready; Action: exhaust 3 characters you control to discard it. A:2 (Shadow): it attaches to a defending Ship.
  ...conditionOnShip("905310", "905310:A:1"),
  { id: "905310:constant:2", cardCode: "905310", lines: ["905310:A:1"], timing: "constant", instructions: [{ verb: "ModifyStat", stat: "cannotReady", amount: 1, until: "whileSourceInPlay", target: "host" }] },
  { id: "905310:shadow:1", cardCode: "905310", lines: ["905310:A:2"], timing: "shadow", instructions: [{ verb: "AttachSelf", to: { kind: "ship", defender: true } }] },
];

export const AUTHORED_REPLACES: readonly string[] = [];
