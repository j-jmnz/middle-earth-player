import type { Condition, Effect, PickSpec } from "../../../catalog/boundary.ts";

// The Three Trials Nightmare (deck 9032, data/printed/nightmare.json). The setup card's A:2 and A:3 are constants (the Guardians add their Threat while engaged; while the Trial of Intuition is the current trial the Guardians cannot be damaged and the Barrows cannot be traveled to and are
// immune to player card effects); side B is the recipe the build applies. The three Spirits read the Guardian of their animal and send themselves to the player who holds its Key or fights it (`EngageSeatOfKeyOrGuardian`), Sacred Forest has the Guardians heal as time counters come off them
// (`enemyTimeCounterRemoved`) and takes every counter off the enemies to travel, Cursed Burden and Trial of Ancestors bar attacks and defenses by the animal of a Key (`keyTraitBar`, `trialKeyBar`), all in families/ring-maker. The readings are in docs/scenarios/the-ring-maker/the-three-trials.md (Nightmare).
// Rules: rm.current-trial, rm.time-x, rm.immune-to-player-card-effects, rr.in-play-and-out-of-play, rr.engaged, rr.forced, rr.cannot, rr.travel, rr.cost, rr.attachment-cards, rr.surge, rr.effects, faq.simultaneous-effects (data/rules/entries.json).
const INTUITION = "08038";
const IN_STAGING: Condition = { kind: "sourceIn", zone: "staging" };
const ATTACHED: Condition = { kind: "sourceIn", zone: "attached" };
const GUARDIAN: PickSpec = { type: "enemy", control: "any", staging: true, trait: "Guardian" };
const BARROW_STAGED: PickSpec = { type: "location", control: "any", staging: true, trait: "Barrow" };
const BARROW_ACTIVE: PickSpec = { type: "location", control: "any", active: true, trait: "Barrow" };
const ACTIVE_LOCATION: PickSpec = { type: "location", control: "any", active: true };
// "In play or in the victory display": a named enemy in the staging area or engaged, or the card with its code in the victory display.
const guardianIsAround = (name: string, code: string): Condition => ({ kind: "any", conditions: [{ kind: "inVictory", code, is: true }, { kind: "count", pick: { type: "enemy", control: "any", staging: true, names: [name] }, min: 1 }] });

// A Spirit (903202 to 903204): A:1 gives the enemies of its animal a bonus while the animal's Guardian is around; A:2 engages it with the player who controls the animal's Key or is engaged with its Guardian at the beginning of the encounter phase.
const spirit = (code: string, animal: "Boar" | "Wolf" | "Raven", guardian: [name: string, code: string], bonus: "attack" | "defense" | "threat"): Effect[] => [
  {
    id: `${code}:constant:1`,
    cardCode: code,
    lines: [`${code}:A:1`],
    timing: "constant",
    condition: guardianIsAround(guardian[0], guardian[1]),
    instructions: [{ verb: "ModifyStat", stat: bonus, amount: 1, until: "whileSourceInPlay", holders: { type: "enemy", control: "any", staging: true, trait: animal } }],
  },
  { id: `${code}:forced:1`, cardCode: code, lines: [`${code}:A:2`], timing: "forced", trigger: "beginningOfPhase", condition: { kind: "phase", is: "Encounter" }, instructions: [{ verb: "EngageSeatOfKeyOrGuardian", animal }] },
];

// The Keys the Burden and the Trial name by animal: the pick of a hero that carries a Key and no Cursed Burden yet (Limit 1 per hero).
const KEY_HERO: PickSpec = { type: "hero", control: "any", hasAttachment: { trait: "Key" }, attachable: "903207", who: "firstPlayer" };

export const AUTHORED_EFFECTS: readonly Effect[] = [
  // 903201 The Three Trials Nightmare. A:2: each Guardian enemy engaged with a player adds its Threat to the staging area's total. A:3: while the Trial of Intuition is the current trial the Guardians cannot be damaged and the Barrows cannot be the active location (the players cannot travel to one; one that is active when the trial becomes current returns to the staging area on stageRevealed) and are immune to player card effects, in the staging area or active.
  { id: "903201:constant:1", cardCode: "903201", lines: ["903201:A:2"], timing: "constant", instructions: [{ verb: "ModifyStat", stat: "engagedThreat", amount: 1, until: "whileSourceInPlay", holders: GUARDIAN }] },
  { id: "903201:constant:2", cardCode: "903201", lines: ["903201:A:3"], timing: "constant", condition: { kind: "stageIsCurrent", code: INTUITION }, instructions: [{ verb: "ModifyStat", stat: "cannotTakeDamage", amount: 1, until: "whileSourceInPlay", holders: GUARDIAN }] },
  { id: "903201:constant:3", cardCode: "903201", lines: ["903201:A:3"], timing: "constant", condition: { kind: "stageIsCurrent", code: INTUITION }, instructions: [{ verb: "Restrict", what: "travel", trait: "Barrow" }] },
  { id: "903201:constant:4", cardCode: "903201", lines: ["903201:A:3"], timing: "constant", condition: { kind: "stageIsCurrent", code: INTUITION }, instructions: [{ verb: "ModifyStat", stat: "immuneToPlayerCards", amount: 1, until: "whileSourceInPlay", holders: BARROW_STAGED }, { verb: "ModifyStat", stat: "immuneToPlayerCards", amount: 1, until: "whileSourceInPlay", holders: BARROW_ACTIVE }] },
  // A Barrow that is the active location when the Trial of Intuition becomes the current trial goes back to the staging area (rr.cannot; `recommended`, docs/scenarios/the-ring-maker/the-three-trials.md, Nightmare).
  {
    id: "903201:forced:1",
    cardCode: "903201",
    lines: ["903201:A:3"],
    timing: "forced",
    trigger: "stageRevealed",
    condition: { kind: "stageIsCurrent", code: INTUITION },
    instructions: [{ verb: "Each", pick: BARROW_ACTIVE, instructions: [{ verb: "ReturnToStaging", target: { kind: "picked" } }] }],
  },

  // 903202 Wolf Spirit (Wolf enemies +1 Attack), 903203 Boar Spirit (Boar enemies +1 Defense), 903204 Raven Spirit (Raven enemies +1 Threat); the Guardians are 08041, 08040 and 08042.
  ...spirit("903202", "Wolf", ["Wolf's Guardian", "08041"], "attack"),
  ...spirit("903203", "Boar", ["Boar's Guardian", "08040"], "defense"),
  ...spirit("903204", "Raven", ["Raven's Guardian", "08042"], "threat"),

  // 903205 Sacred Forest. A:1: while it is in the staging area each Guardian in play gains a Forced effect: after a time counter comes off it the Guardian heals 2 damage (the heal is read for each counter, so 2 for each counter removed). A:2 (Travel): the first player chooses an enemy in play with a time counter and every counter comes off it (the players cannot travel with none).
  { id: "903205:forced:1", cardCode: "903205", lines: ["903205:A:1"], timing: "forced", trigger: "enemyTimeCounterRemoved", subject: GUARDIAN, condition: IN_STAGING, instructions: [{ verb: "Heal", amount: 2, target: "subject" }] },
  { id: "903205:travel:1", cardCode: "903205", lines: ["903205:A:2"], timing: "travel", instructions: [{ verb: "Pick", pick: { type: "enemy", control: "any", staging: true, timeCounter: true, who: "firstPlayer" } }, { verb: "RemoveAllEnemyTime" }] },

  // 903206 Haunted Pillars. A:1: with no active location the players must travel here, if able. A:2: the first player returns the active location to the staging area or Haunted Pillars gains surge (the return is offered only with an active location). A:3 (Shadow): the attacker gets +3 Defense until the end of the phase.
  { id: "903206:constant:1", cardCode: "903206", lines: ["903206:A:1"], timing: "constant", instructions: [{ verb: "Restrict", what: "travelOnly" }] },
  {
    id: "903206:whenRevealed:1",
    cardCode: "903206",
    lines: ["903206:A:2"],
    timing: "whenRevealed",
    instructions: [
      {
        verb: "Choose",
        who: "firstPlayer",
        options: [
          { id: "return", requires: { kind: "canPick", pick: ACTIVE_LOCATION }, instructions: [{ verb: "Each", pick: ACTIVE_LOCATION, instructions: [{ verb: "ReturnToStaging", target: { kind: "picked" } }] }] },
          { id: "surge", instructions: [{ verb: "GainSurge" }] },
        ],
      },
    ],
  },
  { id: "903206:shadow:1", cardCode: "903206", lines: ["903206:A:3"], timing: "shadow", instructions: [{ verb: "ModifyStat", stat: "defense", amount: 3, until: "endOfPhase", target: "attacker" }] },

  // 903207 Cursed Burden (Surge is the keyword). A:2: the first player attaches it to a hero that carries a Key (Limit 1 per hero; with none it is discarded). The hero cannot commit to the quest and cannot attack or defend against an enemy that shares a Trait with any Key attached to it, Traits read as they are now (keyTraitBar).
  { id: "903207:whenRevealed:1", cardCode: "903207", lines: ["903207:A:2"], timing: "whenRevealed", instructions: [{ verb: "Pick", pick: KEY_HERO }, { verb: "AttachSelfToPicked", when: { kind: "canPick", pick: KEY_HERO } }] },
  { id: "903207:constant:1", cardCode: "903207", lines: ["903207:A:2"], timing: "constant", instructions: [{ verb: "CountsAs", cardType: "attachment", trait: "Condition" }, { verb: "AttachesTo", hosts: [{ type: "hero", control: "any" }], limitPerHost: true }] },
  { id: "903207:constant:2", cardCode: "903207", lines: ["903207:A:2"], timing: "constant", condition: ATTACHED, instructions: [{ verb: "ModifyStat", stat: "cannotQuest", amount: 1, until: "whileSourceInPlay", target: "host" }, { verb: "ModifyStat", stat: "keyTraitBar", amount: 1, until: "whileSourceInPlay", target: "host" }] },

  // 903208 Trial of Ancestors. A:1: it attaches to the current quest as a Condition: each non-unique character gets -1 Willpower and cannot attack an enemy that shares a Trait with the current trial's Key, Traits read as they are now (trialKeyBar). A:2 (Shadow): the attacker gets +10 Attack when the defending character is not unique.
  { id: "903208:whenRevealed:1", cardCode: "903208", lines: ["903208:A:1"], timing: "whenRevealed", instructions: [{ verb: "AttachToQuest" }] },
  { id: "903208:constant:1", cardCode: "903208", lines: ["903208:A:1"], timing: "constant", instructions: [{ verb: "CountsAs", cardType: "attachment", trait: "Condition" }] },
  {
    id: "903208:constant:2",
    cardCode: "903208",
    lines: ["903208:A:1"],
    timing: "constant",
    instructions: [{ verb: "ModifyStat", stat: "willpower", amount: -1, until: "whileSourceInPlay", holders: { type: "character", control: "any", nonUnique: true } }, { verb: "ModifyStat", stat: "trialKeyBar", amount: 1, until: "whileSourceInPlay", target: "table" }],
  },
  { id: "903208:shadow:1", cardCode: "903208", lines: ["903208:A:2"], timing: "shadow", instructions: [{ verb: "ModifyStat", stat: "attack", amount: 10, until: "endOfAttack", target: "attacker", when: { kind: "matches", card: "defender", pick: { type: "character", control: "any", nonUnique: true } } }] },
];

export const AUTHORED_REPLACES: readonly string[] = [];
