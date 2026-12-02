import type { Condition, Effect, Instruction, PickSpec } from "../../../../catalog/boundary.ts";

import { withCopies } from "../../reprint.ts";

// The Morgul Vale Nightmare (deck 9027, data/printed/nightmare.json). The setup card puts 1 progress on To the Tower; side B is the recipe the build applies (its lines are inert). The cards read the Captain enemies (the stages' Captains hold the Captain trait) and the progress tokens on To the Tower, which are
// placed and read by title as the scenario's own cards do (families/pelargir/vale/tower.ts). The readings are in docs/scenarios/against-the-shadow/the-morgul-vale.md (Nightmare).
// Rules: rr.forced, rr.explored, rr.destroy, rr.damage, rr.defending-player, rr.staging-area, ats.captain-enemies (data/rules/entries.json).
const TOWER = "To the Tower";
const PLACE = (amount: number, when?: Condition): Extract<Instruction, { verb: "PlaceProgressOnNamed" }> => ({ verb: "PlaceProgressOnNamed", name: TOWER, amount, ...(when ? { when } : {}) });
const TOKENS = { stat: "progress", ofNamed: TOWER } as const;
// A Captain enemy in play: staged or engaged.
const CAPTAIN: PickSpec = { type: "enemy", control: "any", staging: true, trait: "Captain" };
const ATTACKER_IS_CAPTAIN: Condition = { kind: "matches", card: "attacker", pick: CAPTAIN };
const HEAL_CAPTAINS: Instruction = { verb: "Each", pick: CAPTAIN, instructions: [{ verb: "Heal", all: true, target: "picked" }] };
const READY_HERO: PickSpec = { type: "hero", control: "you", state: "ready" };

export const AUTHORED_EFFECTS: readonly Effect[] = withCopies(
  [
    // 902701 setup card. A:2: 1 progress goes on To the Tower.
    { id: "902701:setup:1", cardCode: "902701", lines: ["902701:A:2"], timing: "setup", instructions: [PLACE(1)] },

    // 902702 Warrior of Nurn. A:1: each Captain enemy in play gets +1 Defense. A:2: at the end of the round all damage is healed from each Captain enemy in play. A:3 (Shadow): the same, at once.
    { id: "902702:constant:1", cardCode: "902702", lines: ["902702:A:1"], timing: "constant", instructions: [{ verb: "ModifyStat", stat: "defense", amount: 1, until: "whileSourceInPlay", holders: CAPTAIN }] },
    { id: "902702:forced:1", cardCode: "902702", lines: ["902702:A:2"], timing: "forced", trigger: "endOfRound", instructions: [HEAL_CAPTAINS] },
    { id: "902702:shadow:1", cardCode: "902702", lines: ["902702:A:3"], timing: "shadow", instructions: [HEAL_CAPTAINS] },

    // 902703 Orc Captor. A:1: at the end of the round, while it is in the staging area, 1 progress goes on To the Tower. A:2 (Shadow): the attacker gets +3 Defense until the end of the phase (the combat phase).
    { id: "902703:forced:1", cardCode: "902703", lines: ["902703:A:1"], timing: "forced", trigger: "endOfRound", condition: { kind: "sourceIn", zone: "staging" }, instructions: [PLACE(1)] },
    { id: "902703:shadow:1", cardCode: "902703", lines: ["902703:A:2"], timing: "shadow", instructions: [{ verb: "ModifyStat", stat: "defense", amount: 3, until: "endOfPhase", target: "attacker" }] },

    // 902704 Sentry of the White Bridge. A:1: its Threat and Attack are the tokens on To the Tower, read live. A:2 (Shadow): +1 Attack; once the attack has dealt its damage, a character it destroyed puts 1 progress on To the Tower.
    {
      id: "902704:constant:1",
      cardCode: "902704",
      lines: ["902704:A:1"],
      timing: "constant",
      instructions: [
        { verb: "ModifyStat", stat: "threat", amount: TOKENS, until: "whileSourceInPlay", target: "self" },
        { verb: "ModifyStat", stat: "attack", amount: TOKENS, until: "whileSourceInPlay", target: "self" },
      ],
    },
    {
      id: "902704:shadow:1",
      cardCode: "902704",
      lines: ["902704:A:2"],
      timing: "shadow",
      instructions: [{ verb: "ModifyStat", stat: "attack", amount: 1, until: "endOfAttack", target: "attacker" }, { verb: "AfterAttack", instructions: [PLACE(1, { kind: "x", min: 1 })] }],
    },

    // 902705 Banks of Morgulduin. A:1: when it is explored the first player chooses a Captain enemy in play and it is dealt to that enemy facedown as a shadow card. A:2 (Shadow): an attacking Captain is dealt 3 more shadow cards for this attack.
    {
      id: "902705:forced:1",
      cardCode: "902705",
      lines: ["902705:A:1"],
      timing: "forced",
      trigger: "locationExplored",
      subject: "self",
      instructions: [{ verb: "Pick", pick: { ...CAPTAIN, who: "firstPlayer" } }, { verb: "DealSourceAsShadow" }],
    },
    {
      id: "902705:shadow:1",
      cardCode: "902705",
      lines: ["902705:A:2"],
      timing: "shadow",
      instructions: [
        { verb: "DealShadowTo", target: "attacker", when: ATTACKER_IS_CAPTAIN },
        { verb: "DealShadowTo", target: "attacker", when: ATTACKER_IS_CAPTAIN },
        { verb: "DealShadowTo", target: "attacker", when: ATTACKER_IS_CAPTAIN },
      ],
    },

    // 902706 Ephel Dúath. A:1: while it is in the staging area each Captain enemy in play gets +2 Attack. A:2 (Shadow): the defending player places 1 progress on To the Tower or treats the attack as undefended, as Morgul Sorcerer's shadow (an attack already undefended cannot change by treating it so: the defending player must place the progress, rr.effects).
    { id: "902706:constant:1", cardCode: "902706", lines: ["902706:A:1"], timing: "constant", condition: { kind: "sourceIn", zone: "staging" }, instructions: [{ verb: "ModifyStat", stat: "attack", amount: 2, until: "whileSourceInPlay", holders: CAPTAIN }] },
    {
      id: "902706:shadow:1",
      cardCode: "902706",
      lines: ["902706:A:2"],
      timing: "shadow",
      instructions: [{ verb: "Choose", who: "actor", options: [{ id: "place", requires: { kind: "count", pick: { type: "objective", control: "any", names: [TOWER], staging: true }, min: 1 }, instructions: [PLACE(1)] }, { id: "undefended", requires: { kind: "undefended", is: false }, instructions: [{ verb: "ConsiderUndefended" }] }] }],
    },

    // 902707 White-flowered Fields. A:1: at the end of the round each player, the first player first, either exhausts a hero he controls or places 1 progress on To the Tower; a player with no ready hero can only place it. A:2 (Shadow): the attacker returns to the staging area after the attack.
    {
      id: "902707:forced:1",
      cardCode: "902707",
      lines: ["902707:A:1"],
      timing: "forced",
      trigger: "endOfRound",
      instructions: [
        {
          verb: "ForEachPlayer",
          order: "firstFirst",
          instructions: [
            {
              verb: "Choose",
              who: "actor",
              options: [
                { id: "exhaust", requires: { kind: "canPick", pick: READY_HERO }, instructions: [{ verb: "Pick", pick: READY_HERO }, { verb: "Exhaust", target: { kind: "picked" } }] },
                { id: "token", instructions: [PLACE(1)] },
              ],
            },
          ],
        },
      ],
    },

    // 902708 The Tower Beckons. A:1: 1 progress goes on To the Tower, then until the end of the phase the total Threat in the staging area grows by the tokens there. A:2 (Shadow): 1 progress goes on To the Tower.
    { id: "902708:whenRevealed:1", cardCode: "902708", lines: ["902708:A:1"], timing: "whenRevealed", instructions: [PLACE(1), { verb: "RaiseStagingThreat", amount: TOKENS, until: "endOfPhase" }] },
    { id: "902708:shadow:1", cardCode: "902708", lines: ["902708:A:2"], timing: "shadow", instructions: [PLACE(1)] },

    // 902709 Noxious Fumes. A:1: 1 progress goes on To the Tower, then each player assigns damage among his heroes equal to the tokens there. A:2 (Shadow): once the attack has dealt its damage, a character it destroyed puts 1 progress on To the Tower.
    {
      id: "902709:whenRevealed:1",
      cardCode: "902709",
      lines: ["902709:A:1"],
      timing: "whenRevealed",
      instructions: [PLACE(1), { verb: "ForEachPlayer", order: "firstFirst", instructions: [{ verb: "AssignDamage", amount: TOKENS, pick: { type: "hero", control: "you" } }] }],
    },
    { id: "902709:shadow:1", cardCode: "902709", lines: ["902709:A:2"], timing: "shadow", instructions: [{ verb: "AfterAttack", instructions: [PLACE(1, { kind: "x", min: 1 })] }] },
  ],
  {},
);

export const AUTHORED_REPLACES: readonly string[] = [];
