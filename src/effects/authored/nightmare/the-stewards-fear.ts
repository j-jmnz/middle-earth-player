import type { Condition, Effect, PickSpec } from "../../../catalog/boundary.ts";

// The Steward's Fear Nightmare (deck 9022, data/printed/nightmare.json). The setup card sets its three new encounter cards that belong to the Underworld deck and the hidden Plot (False Accusations, Rise to Power, Assassination) aside before the quest's own Setup builds the deck and
// hides the Plot (06011:A:1 holds their codes), shuffles each destroyed enemy and each staged Clue back into the deck, and the stage 3 bar is a condition. The new Plots are objectives the hidden-Plot roll may reveal; Assassination attaches to a hero and holds the damage of undefended attacks
// and A Knife in the Back (the pelargir family's undefended hook and the Pick filter `assassinated`). Underworld locations stack cards as the base cards do (families/pelargir/underworld.ts).
// Rules: ats.underworld, ats.setup-the-stewards-fear, ats.setup-the-stewards-fear-underworld-deck, rr.forced, rr.destroy, rr.attachment-cards, rr.reveal, rr.engagement-check, rr.refresh-phase, rr.staging (data/rules/entries.json); the readings are in docs/scenarios/against-the-shadow/the-stewards-fear.md (Nightmare).
const FALSE_ACCUSATIONS = "902209";
const RISE_TO_POWER = "902202";
const ASSASSINATION = "902203";
// "If you are not at stage 3": the quest has three stages, so it is stage 1 or stage 2 (an `all` holds atoms only).
const NOT_STAGE_3: Condition = { kind: "any", conditions: [{ kind: "onStage", stage: 1 }, { kind: "onStage", stage: 2 }] };
const CLUE_IN_STAGING: PickSpec = { type: "objective", control: "any", trait: "Clue", stagingOnly: true };
const VILLAIN: PickSpec = { type: "enemy", control: "any", staging: true, trait: "Villain" };
const ACTIVE_STACKED: PickSpec = { type: "location", control: "any", active: true, stacked: true };
const READY_CHARACTER: PickSpec = { type: "character", control: "you", state: "ready" };
const IN_STAGING: Condition = { kind: "sourceIn", zone: "staging" };
const ATTACHED: Condition = { kind: "sourceIn", zone: "attached" };
const AT_FOUR_RESOURCES: Condition = { kind: "not", condition: { kind: "less", left: { stat: "resources", of: "self" }, right: 4 } };

// "Underworld 1" (ats.underworld) as the base cards write it: the card takes the top card of the deck when it enters play, revealed or found by a search.
const UNDERWORLD_ONE = (code: string, line: string): Effect[] => [
  { id: `${code}:forced:1`, cardCode: code, lines: [line], timing: "forced", trigger: "encounterEnteredPlay", subject: "self", instructions: [{ verb: "TakeUnderworld", amount: 1, host: "self" }] },
  { id: `${code}:forced:2`, cardCode: code, lines: [line], timing: "forced", trigger: "searchedIntoPlay", subject: "self", instructions: [{ verb: "TakeUnderworld", amount: 1, host: "self" }] },
];

export const AUTHORED_EFFECTS: readonly Effect[] = [
  // 902201 The Steward's Fear Nightmare (setup card). A:2: every copy of False Accusations, and the two new Plots, are set aside before the quest's Setup, which shuffles False Accusations into the underworld deck and rolls the hidden Plot among five. A:3: after an enemy is destroyed it joins
  // the underworld deck, unless the players are at stage 3. A:4: a Clue in the staging area goes back into the deck at the beginning of the refresh phase.
  {
    id: "902201:setup:1",
    cardCode: "902201",
    lines: ["902201:A:2"],
    timing: "setup",
    instructions: [{ verb: "SetAsideFromDeck", code: FALSE_ACCUSATIONS }, { verb: "SetAsideFromDeck", code: RISE_TO_POWER }, { verb: "SetAsideFromDeck", code: ASSASSINATION }],
  },
  {
    id: "902201:forced:1",
    cardCode: "902201",
    lines: ["902201:A:3"],
    timing: "forced",
    trigger: "enemyDestroyed",
    subject: { type: "enemy", control: "any" },
    condition: NOT_STAGE_3,
    instructions: [{ verb: "ShuffleIntoUnderworld", card: "subject" }],
  },
  // A:4 holds in stages 1 and 2 only: from stage 3 on the underworld deck is part of the encounter deck and the Clue stays where it is.
  ...([1, 2] as const).map(
    (stage): Effect => ({
      id: `902201:forced:${stage + 1}`,
      cardCode: "902201",
      lines: ["902201:A:4"],
      timing: "forced",
      trigger: "beginningOfPhase",
      condition: { kind: "all", conditions: [{ kind: "phase", is: "Refresh" }, { kind: "onStage", stage }, { kind: "canPick", pick: CLUE_IN_STAGING }] },
      instructions: [{ verb: "ShuffleIntoUnderworld", pick: CLUE_IN_STAGING }],
    }),
  ),

  // 902202 Rise to Power (Plot objective). A:1: it adds its resource tokens to the Threat of the staging area. A:2: 2 resource tokens at the end of the round.
  { id: "902202:constant:1", cardCode: RISE_TO_POWER, lines: ["902202:A:1"], timing: "constant", condition: IN_STAGING, instructions: [{ verb: "ModifyStat", stat: "threat", amount: { stat: "resources", of: "self" }, until: "whileSourceInPlay", target: "self" }] },
  { id: "902202:forced:1", cardCode: RISE_TO_POWER, lines: ["902202:A:2"], timing: "forced", trigger: "endOfRound", instructions: [{ verb: "PlaceResourceTokens", amount: 2, on: "self" }] },

  // 902203 Assassination (Plot objective). When revealed it attaches to the hero with the highest threat cost and counts as a Plot attachment: each enemy gets +1 Attack, the hero cannot be healed, the damage of undefended attacks and A Knife in the Back goes to it (the pelargir family's
  // undefended hook, the Pick filter `assassinated` of 06024:A:1), and the players lose if it leaves play.
  { id: "902203:whenRevealed:1", cardCode: ASSASSINATION, lines: ["902203:A:1"], timing: "whenRevealed", instructions: [{ verb: "AttachSelf", to: { kind: "hero", control: "highestThreatCost" } }] },
  {
    id: "902203:constant:1",
    cardCode: ASSASSINATION,
    lines: ["902203:A:1"],
    timing: "constant",
    condition: ATTACHED,
    instructions: [{ verb: "ModifyStat", stat: "attack", amount: 1, until: "whileSourceInPlay", holders: { type: "enemy", control: "any", staging: true } }, { verb: "ModifyStat", stat: "cannotBeHealed", amount: 1, until: "whileSourceInPlay", target: "host" }],
  },
  { id: "902203:triggered:1", cardCode: ASSASSINATION, lines: ["902203:A:1"], timing: "triggered", trigger: "hostLeftPlay", subject: "host", instructions: [{ verb: "LoseGame", reason: "Assassination: the attached hero left play" }] },

  // 902204 Murderous Turncoat. A:1: it attacks the first player when revealed. A:2: at the end of the combat phase it goes facedown under the active location, unless the players are at stage 3.
  { id: "902204:whenRevealed:1", cardCode: "902204", lines: ["902204:A:1"], timing: "whenRevealed", instructions: [{ verb: "AttackFirstPlayer" }] },
  ...([1, 2] as const).map(
    (stage): Effect => ({
      id: `902204:forced:${stage}`,
      cardCode: "902204",
      lines: ["902204:A:2"],
      timing: "forced",
      trigger: "endOfPhase",
      condition: { kind: "all", conditions: [{ kind: "phase", is: "Combat" }, { kind: "onStage", stage }] },
      instructions: [{ verb: "StackUnderActive" }],
    }),
  ),

  // 902205 Faithless Conspirator. A:1: no damage while the active location has a facedown card under it. A:2 (Shadow): the attacker returns to the staging area after the attack (a template writes it).
  { id: "902205:constant:1", cardCode: "902205", lines: ["902205:A:1"], timing: "constant", condition: { kind: "canPick", pick: ACTIVE_STACKED }, instructions: [{ verb: "ModifyStat", stat: "cannotTakeDamage", amount: 1, until: "whileSourceInPlay", target: "self" }] },

  // 902206 Traitors' Den. A:1: Underworld 1. A:2: at the end of the round a resource token; with 4 or more the Plot removed during setup that comes up at random is revealed and staged, and every token leaves the Den.
  ...UNDERWORLD_ONE("902206", "902206:A:1"),
  {
    id: "902206:forced:3",
    cardCode: "902206",
    lines: ["902206:A:2"],
    timing: "forced",
    trigger: "endOfRound",
    instructions: [
      { verb: "PlaceResourceTokens", amount: 1, on: "self" },
      { verb: "RevealRemoved", trait: "Plot", when: AT_FOUR_RESOURCES },
      { verb: "RemoveAllProgress", target: "self", when: AT_FOUR_RESOURCES },
      { verb: "RemoveResourceTokens", on: "self", amount: { stat: "resources", of: "self" }, when: AT_FOUR_RESOURCES },
    ],
  },

  // 902207 Rath Celerdain. A:1: in the staging area it reveals the top card of the underworld deck at the beginning of the encounter phase; an objective is discarded.
  { id: "902207:forced:1", cardCode: "902207", lines: ["902207:A:1"], timing: "forced", trigger: "beginningOfPhase", condition: { kind: "all", conditions: [{ kind: "phase", is: "Encounter" }, IN_STAGING] }, instructions: [{ verb: "RevealUnderworld", discardType: "objective" }] },

  // 902208 Arched Tunnel. A:1: Underworld 1. A:2 (Travel): the cards under it are revealed one at a time, then the top card of the deck goes facedown under it.
  ...UNDERWORLD_ONE("902208", "902208:A:1"),
  { id: "902208:travel:1", cardCode: "902208", lines: ["902208:A:2"], timing: "travel", instructions: [{ verb: "RevealStackUnder" }, { verb: "TakeUnderworld", amount: 1, host: "self" }] },

  // 902209 False Accusations. A:1: each player raises his threat by 5 or exhausts each ready character he controls. A:2 (Shadow): after the attack the attacker returns to the staging area and checks for engagement against each player.
  {
    id: "902209:whenRevealed:1",
    cardCode: FALSE_ACCUSATIONS,
    lines: ["902209:A:1"],
    timing: "whenRevealed",
    instructions: [{ verb: "ForEachPlayer", order: "firstFirst", instructions: [{ verb: "Choose", who: "actor", options: [{ id: "raise", instructions: [{ verb: "RaiseThreat", amount: 5, who: "actor" }] }, { id: "exhaust", instructions: [{ verb: "ExhaustEach", pick: READY_CHARACTER }] }] }] }],
  },
  { id: "902209:shadow:1", cardCode: FALSE_ACCUSATIONS, lines: ["902209:A:2"], timing: "shadow", instructions: [{ verb: "AfterAttack", instructions: [{ verb: "ReturnToStaging", target: { kind: "self" } }, { verb: "MakeEngagementChecks", only: "source" }] }] },

  // 902210 The Cabal's Champion (Title objective; Surge and Doomed are its keywords). A:2: unattached in the staging area it attaches to a Villain enemy when it is revealed and whenever a Villain is added to the staging area; the enemy gets +1 Threat, Attack and Defense and +2 hit points.
  { id: "902210:forced:1", cardCode: "902210", lines: ["902210:A:2"], timing: "forced", trigger: "revealed", subject: "self", condition: IN_STAGING, instructions: [{ verb: "AttachSelf", to: { kind: "enemy", trait: "Villain" } }] },
  { id: "902210:forced:2", cardCode: "902210", lines: ["902210:A:2"], timing: "forced", trigger: "addedToStaging", subject: VILLAIN, condition: IN_STAGING, instructions: [{ verb: "AttachSelf", to: { kind: "enemy", trait: "Villain" } }] },
  {
    id: "902210:constant:1",
    cardCode: "902210",
    lines: ["902210:A:2"],
    timing: "constant",
    condition: ATTACHED,
    instructions: [
      { verb: "ModifyStat", stat: "threat", amount: 1, until: "whileSourceInPlay", target: "host" },
      { verb: "ModifyStat", stat: "attack", amount: 1, until: "whileSourceInPlay", target: "host" },
      { verb: "ModifyStat", stat: "defense", amount: 1, until: "whileSourceInPlay", target: "host" },
      { verb: "ModifyStat", stat: "hitPoints", amount: 2, until: "whileSourceInPlay", target: "host" },
    ],
  },
];

export const AUTHORED_REPLACES: readonly string[] = [];
