import type { Condition, Effect, PickSpec } from "../../../../catalog/boundary.ts";

// Peril in Pelargir Nightmare (deck 9019, data/printed/nightmare.json). The setup card moves Alcaron's Scroll on: at the end of the combat phase it leaves the staging area for the enemy with the highest Defense, and at the start of the refresh phase it puts progress on
// the enemy that holds it; three progress tokens on one enemy lose the game. The cards make the Scroll heavier to keep (Cunning Informant, Pelargir Alley, Dockside Street) or pass it to enemies (Harbor Brute, The Thieves' Ploy, They're Getting Away!). The readings are in
// docs/scenarios/against-the-shadow/peril-in-pelargir.md (Nightmare). Alcaron's Scroll and its flags are the scenario's own (src/effects/authored/against-the-shadow/peril-in-pelargir.ts, families/pelargir/scroll.ts).
// Rules: rr.attachment-cards, rr.objective-cards, rr.forced, rr.engagement-check, rr.engaged, rr.optional-engagement, rr.travel, rr.then, rr.attacks-outside-the-combat-phase, rr.lasting-effects, rr.step-6-4-3 (data/rules/entries.json).
const SCROLL = "05019";
const SCROLL_NAME = "Alcaron's Scroll";
const SCROLL_ON_A_HERO: Condition = { kind: "attachedToHero", code: SCROLL, is: true };
const SCROLL_NOT_ON_A_HERO: Condition = { kind: "attachedToHero", code: SCROLL, is: false };
const IN_STAGING: Condition = { kind: "canPick", pick: { type: "objective", control: "any", names: [SCROLL_NAME], stagingOnly: true } };
const ENEMY_WITH_SCROLL: PickSpec = { type: "enemy", control: "any", staging: true, hasAttachment: { names: [SCROLL_NAME] } };
const SCROLL_ON_AN_ENEMY: Condition = { kind: "canPick", pick: ENEMY_WITH_SCROLL };
const ANY_ENEMY: Condition = { kind: "canPick", pick: { type: "enemy", control: "any", staging: true } };
const OWN_SCROLL_HERO: PickSpec = { type: "hero", control: "you", hasAttachment: { names: [SCROLL_NAME] } };
const OWN_COMMITTED_HERO: PickSpec = { type: "hero", control: "you", committed: true };
const STAGED_ENEMY: PickSpec = { type: "enemy", control: "any", stagingOnly: true };

export const AUTHORED_EFFECTS: readonly Effect[] = [
  // 901901 Peril in Pelargir Nightmare (setup card). A:2: at the end of the combat phase a Scroll in the staging area is attached to the enemy in play with the highest Defense, the staging area included (the first player chooses among those tied; it stays where it is with no
  // enemy in play). A:3: at the beginning of the refresh phase 1 progress goes on the enemy that holds the Scroll (the progress sits on the enemy card, as the quest's own Forced effects place it). A:4: 3 or more progress tokens on one enemy, in play or in the staging area, lose the game.
  {
    id: "901901:forced:1",
    cardCode: "901901",
    lines: ["901901:A:2"],
    timing: "forced",
    trigger: "endOfPhase",
    condition: { kind: "all", conditions: [{ kind: "phase", is: "Combat" }, IN_STAGING, ANY_ENEMY] },
    instructions: [{ verb: "PickHighestDefense" }, { verb: "AttachObjectiveTo", code: SCROLL, card: "picked" }],
  },
  {
    id: "901901:forced:2",
    cardCode: "901901",
    lines: ["901901:A:3"],
    timing: "forced",
    trigger: "beginningOfPhase",
    condition: { kind: "all", conditions: [{ kind: "phase", is: "Refresh" }, SCROLL_ON_AN_ENEMY] },
    instructions: [{ verb: "Pick", pick: ENEMY_WITH_SCROLL }, { verb: "PlaceProgressOn", amount: 1, target: "picked" }],
  },
  {
    id: "901901:constant:1",
    cardCode: "901901",
    lines: ["901901:A:4"],
    timing: "constant",
    condition: { kind: "canPick", pick: { type: "enemy", control: "any", staging: true, minProgress: 3 } },
    instructions: [{ verb: "LoseGame", reason: "an enemy has escaped with Alcaron's Scroll" }],
  },

  // 901902 Cunning Informant. A:1: +3 Attack while the Scroll is attached to a hero. A:2: during the encounter phase, while the Scroll is attached to a hero, that hero's controller counts 10 more Threat in every engagement check (not for optional engagement).
  { id: "901902:constant:1", cardCode: "901902", lines: ["901902:A:1"], timing: "constant", condition: SCROLL_ON_A_HERO, instructions: [{ verb: "ModifyStat", stat: "attack", amount: 3, until: "whileSourceInPlay", target: "self" }] },
  {
    id: "901902:constant:2",
    cardCode: "901902",
    lines: ["901902:A:2"],
    timing: "constant",
    condition: { kind: "all", conditions: [{ kind: "phase", is: "Encounter" }, SCROLL_ON_A_HERO] },
    instructions: [{ verb: "ModifyStat", stat: "engagementThreat", amount: 10, until: "whileSourceInPlay", holders: { type: "player", control: "any", hasAttachment: { names: [SCROLL_NAME] } } }],
  },

  // 901903 Harbor Brute. A:1: with the Scroll on an enemy, the Scroll leaves it for the Brute, and all the progress on that enemy moves to the Brute too.
  {
    id: "901903:whenRevealed:1",
    cardCode: "901903",
    lines: ["901903:A:1"],
    timing: "whenRevealed",
    condition: SCROLL_ON_AN_ENEMY,
    instructions: [{ verb: "Pick", pick: ENEMY_WITH_SCROLL }, { verb: "MoveProgressToSelf" }, { verb: "AttachObjectiveTo", code: SCROLL, card: "self" }],
  },

  // 901904 Pelargir Ringleader. A:1: when it engages a player, the topmost Brigand enemy in the encounter discard pile returns to play engaged with that player. A:2 (Shadow): +2 Attack is a generated record.
  { id: "901904:forced:1", cardCode: "901904", lines: ["901904:A:1"], timing: "forced", trigger: "engaged", subject: "self", instructions: [{ verb: "ReturnFromDiscardEngaged", trait: "Brigand" }] },

  // 901905 Dockside Street. A:1: while it is in the staging area the enemies there take no damage and cannot be engaged by a player's choice. A:2: the Travel cost is the exhaustion of the hero that has the Scroll (a ready hero of any player, who must be able to pay it).
  {
    id: "901905:constant:1",
    cardCode: "901905",
    lines: ["901905:A:1"],
    timing: "constant",
    condition: { kind: "sourceIn", zone: "staging" },
    instructions: [
      { verb: "ModifyStat", stat: "cannotTakeDamage", amount: 1, until: "whileSourceInPlay", holders: STAGED_ENEMY },
      { verb: "ModifyStat", stat: "cannotBeOptionallyEngaged", amount: 1, until: "whileSourceInPlay", holders: STAGED_ENEMY },
    ],
  },
  {
    id: "901905:travel:1",
    cardCode: "901905",
    lines: ["901905:A:2"],
    timing: "travel",
    instructions: [{ verb: "Pick", pick: { type: "hero", control: "any", state: "ready", hasAttachment: { names: [SCROLL_NAME] } } }, { verb: "Exhaust", target: { kind: "picked" } }],
  },

  // 901906 Pelargir Alley. A:1: +3 Threat while the Scroll is not on a hero. A:2 (Shadow): if the defending player's hero has the Scroll, it goes to the attacking enemy.
  { id: "901906:constant:1", cardCode: "901906", lines: ["901906:A:1"], timing: "constant", condition: SCROLL_NOT_ON_A_HERO, instructions: [{ verb: "ModifyStat", stat: "threat", amount: 3, until: "whileSourceInPlay", target: "self" }] },
  {
    id: "901906:shadow:1",
    cardCode: "901906",
    lines: ["901906:A:2"],
    timing: "shadow",
    instructions: [{ verb: "AttachObjectiveTo", code: SCROLL, card: "attacker", when: { kind: "canPick", pick: OWN_SCROLL_HERO } }],
  },

  // 901907 Bedlam in the Streets. A:1: each player in turn removes a hero he controls from the quest or engages an enemy in the staging area (a player who can do neither does nothing); each enemy so engaged makes an immediate attack against that player at once.
  {
    id: "901907:whenRevealed:1",
    cardCode: "901907",
    lines: ["901907:A:1"],
    timing: "whenRevealed",
    instructions: [
      {
        verb: "ForEachPlayer",
        order: "firstFirst",
        instructions: [
          {
            verb: "Choose",
            who: "actor",
            options: [
              { id: "remove", requires: { kind: "canPick", pick: OWN_COMMITTED_HERO }, instructions: [{ verb: "Pick", pick: OWN_COMMITTED_HERO }, { verb: "RemoveFromQuest" }] },
              { id: "engage", requires: { kind: "canPick", pick: STAGED_ENEMY }, instructions: [{ verb: "Pick", pick: STAGED_ENEMY }, { verb: "Engage", target: "picked" }, { verb: "ImmediateAttackBy", target: "picked" }] },
            ],
          },
        ],
      },
    ],
  },

  // 901908 The Thieves' Ploy (Surge is a keyword). A:2: with the Scroll on a hero, the first player chooses an enemy engaged with that hero's controller, if able; the Scroll is attached to it, then it takes 1 progress. The progress step reads that the Scroll now sits on an enemy engaged with that player, so it is not attempted when the attach did not happen (rr.then).
  {
    id: "901908:whenRevealed:1",
    cardCode: "901908",
    lines: ["901908:A:2"],
    timing: "whenRevealed",
    condition: { kind: "canPick", pick: { type: "hero", control: "any", hasAttachment: { names: [SCROLL_NAME] } } },
    instructions: [
      {
        verb: "ForEachPlayer",
        order: "firstFirst",
        instructions: [
          { verb: "Pick", pick: { type: "enemy", control: "any", engaged: "you", who: "firstPlayer" }, when: { kind: "canPick", pick: OWN_SCROLL_HERO } },
          { verb: "AttachObjectiveTo", code: SCROLL, card: "picked", when: { kind: "all", conditions: [{ kind: "canPick", pick: OWN_SCROLL_HERO }, { kind: "canPick", pick: { type: "enemy", control: "any", engaged: "you" } }] } },
          { verb: "PlaceProgressOn", amount: 1, target: "picked", when: { kind: "canPick", pick: { type: "enemy", control: "any", engaged: "you", hasAttachment: { names: [SCROLL_NAME] } } } },
        ],
      },
    ],
  },

  // 901909 They're Getting Away! (Surge is a keyword). A:2: with the Scroll on an enemy, the first player chooses one: 1 progress on that enemy, or each enemy and location in the staging area gets +2 Threat until the end of the phase (a lasting effect: cards that enter the staging area later in the phase get it too).
  {
    id: "901909:whenRevealed:1",
    cardCode: "901909",
    lines: ["901909:A:2"],
    timing: "whenRevealed",
    condition: SCROLL_ON_AN_ENEMY,
    instructions: [
      {
        verb: "Choose",
        who: "firstPlayer",
        options: [
          { id: "progress", instructions: [{ verb: "Pick", pick: ENEMY_WITH_SCROLL }, { verb: "PlaceProgressOn", amount: 1, target: "picked" }] },
          { id: "threat", instructions: [{ verb: "ModifyStat", stat: "threat", amount: 2, until: "endOfPhase", target: "stagingCards" }] },
        ],
      },
    ],
  },
];

export const AUTHORED_REPLACES: readonly string[] = [];
