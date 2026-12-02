import type { Condition, Effect, Instruction, PickSpec } from "../../../../catalog/boundary.ts";

import { withCopies } from "../../reprint.ts";

// The Blood of Gondor Nightmare (deck 9026, data/printed/nightmare.json). The setup card gives each player a hidden card and bars the win until The Cross-roads and Black Númenorean lie in the victory display (the stage's advance is barred meanwhile, as Overseer Maurûl's
// card does); side B is the recipe the build applies (its lines are inert). Hidden cards are the scenario's own (families/pelargir/hidden.ts); the Nightmare cards add the triggers `hiddenTurned` and `hiddenCardsTurned`, the verbs TakeSourceAsHidden and TurnThenTakeHidden and the flags `own`
// and `markTreachery` of TurnHiddenCard (families/pelargir/nightmare/hidden.ts, hidden-turn.ts). The readings are in docs/scenarios/against-the-shadow/the-blood-of-gondor.md (Nightmare).
// Rules: ats.hidden-cards, ats.hidden-cards-turn-faceup, faq.blood-of-gondor-hidden-cards, faq.additional-attacks, rr.forced, rr.then, rr.doomed-x, rr.winning-the-game, rr.victory, rr.replacement-effects, rr.defending-player (data/rules/entries.json).
const CROSSROADS = "06123";
const NUMENOREAN = "902602";
const LAST_STAGE = "06118";
const EACH_PLAYER = (instructions: Extract<Instruction, { verb: "ForEachPlayer" }>["instructions"]): Instruction => ({ verb: "ForEachPlayer", order: "firstFirst", instructions });
const TAKE: Instruction = { verb: "TakeHiddenCard" };
const A_TREACHERY_TURNED: Condition = { kind: "x", min: 1 };
const HERO_QUESTING: PickSpec = { type: "hero", control: "you", committed: true };
const MY_HEROES_QUESTING = { count: HERO_QUESTING } as const;
const MY_HIDDEN = { hidden: "own" } as const;

export const AUTHORED_EFFECTS: readonly Effect[] = withCopies(
  [
    // 902601 setup card. A:2: each player takes 1 hidden card, the first player first, once the piles are dealt. A:3: while the last stage is current and The Cross-roads or Black Númenorean is not in the victory display, the stage cannot advance, so the players cannot win.
    { id: "902601:setup:1", cardCode: "902601", lines: ["902601:A:2"], timing: "setup", instructions: [EACH_PLAYER([TAKE])] },
    {
      id: "902601:constant:1",
      cardCode: "902601",
      lines: ["902601:A:3"],
      timing: "constant",
      condition: { kind: "all", conditions: [{ kind: "stageIsCurrent", code: LAST_STAGE }, { kind: "inVictory", code: CROSSROADS, is: false }] },
      instructions: [{ verb: "Restrict", what: "advance" }],
    },
    {
      id: "902601:constant:2",
      cardCode: "902601",
      lines: ["902601:A:3"],
      timing: "constant",
      condition: { kind: "all", conditions: [{ kind: "stageIsCurrent", code: LAST_STAGE }, { kind: "inVictory", code: NUMENOREAN, is: false }] },
      instructions: [{ verb: "Restrict", what: "advance" }],
    },

    // 902602 Black Númenorean. A:1: its Threat is the hidden cards in all play areas. A:2: when it engages a player, that player turns each hidden card of his own faceup. A:3: at the end of the round each player raises his threat by the hidden cards in his own play area.
    { id: "902602:constant:1", cardCode: "902602", lines: ["902602:A:1"], timing: "constant", instructions: [{ verb: "ModifyStat", stat: "threat", amount: { hidden: "all" }, until: "whileSourceInPlay" }] },
    { id: "902602:forced:1", cardCode: "902602", lines: ["902602:A:2"], timing: "forced", trigger: "engaged", subject: "self", instructions: [{ verb: "TurnHiddenCards", who: "actor" }] },
    { id: "902602:forced:2", cardCode: "902602", lines: ["902602:A:3"], timing: "forced", trigger: "endOfRound", instructions: [EACH_PLAYER([{ verb: "RaiseThreat", amount: MY_HIDDEN, who: "actor" }])] },

    // 902603 Orc Trickster. A:1: after it is turned faceup as a hidden card (it has engaged that player) it attacks him now. A:2: damage it would take is canceled and it goes facedown into the play area of a random player instead.
    { id: "902603:forced:1", cardCode: "902603", lines: ["902603:A:1"], timing: "forced", trigger: "hiddenTurned", subject: "self", instructions: [{ verb: "AttackActor" }] },
    { id: "902603:forced:2", cardCode: "902603", lines: ["902603:A:2"], timing: "forced", trigger: "damageDealt", subject: "self", instructions: [{ verb: "CancelDamage", all: true }, { verb: "TakeSourceAsHidden" }] },

    // 902604 Uruk Marksman. A:1: Archery 3 is the keyword. A:2: after it is turned faceup as a hidden card, 3 damage goes to a character the engaged player controls, which he chooses, and it returns to the staging area.
    {
      id: "902604:forced:1",
      cardCode: "902604",
      lines: ["902604:A:2"],
      timing: "forced",
      trigger: "hiddenTurned",
      subject: "self",
      instructions: [{ verb: "Pick", pick: { type: "character", control: "you" } }, { verb: "DamageCard", amount: 3, target: "picked" }, { verb: "ReturnToStaging", target: { kind: "self" } }],
    },

    // 902605 Edge of Ithilien. A:1 and A:2: Archery X, X the most hidden cards any one player's play area holds, read live. A:3 (Shadow): the defending player turns 1 of his hidden cards faceup (he cannot know which); a treachery turned gives the attacker an additional attack after this one.
    { id: "902605:constant:1", cardCode: "902605", lines: ["902605:A:1", "902605:A:2"], timing: "constant", instructions: [{ verb: "ModifyStat", stat: "archery", amount: { hidden: "max" }, until: "whileSourceInPlay", target: "self" }] },
    {
      id: "902605:shadow:1",
      cardCode: "902605",
      lines: ["902605:A:3"],
      timing: "shadow",
      instructions: [{ verb: "TurnHiddenCard", own: true, markTreachery: true }, { verb: "ImmediateAttack", afterThis: true, when: A_TREACHERY_TURNED }],
    },

    // 902606 Mountains of Shadow. A:1: while it is the active location, after a player turns 1 or more hidden cards faceup he takes 1 hidden card. A:2 (Shadow): the defending player takes 2 hidden cards or the attack is treated as undefended.
    { id: "902606:forced:1", cardCode: "902606", lines: ["902606:A:1"], timing: "forced", trigger: "hiddenCardsTurned", condition: { kind: "sourceIn", zone: "activeLocation" }, instructions: [TAKE] },
    {
      id: "902606:shadow:1",
      cardCode: "902606",
      lines: ["902606:A:2"],
      timing: "shadow",
      instructions: [{ verb: "Choose", who: "actor", options: [{ id: "take", requires: { kind: "encounterHas", piles: "deckAndDiscard" }, instructions: [{ verb: "TakeHiddenCard", amount: 2 }] }, { id: "undefended", requires: { kind: "undefended", is: false }, instructions: [{ verb: "ConsiderUndefended" }] }] }],
    },

    // 902607 Surrounded by Shadow (Doomed 2 is the keyword). A:2: each player in turn takes 1 hidden card for each hero he controls that is committed to the quest, or removes 1 of his heroes from the quest for each hidden card he holds; the numbers are read as he chooses.
    {
      id: "902607:whenRevealed:1",
      cardCode: "902607",
      lines: ["902607:A:2"],
      timing: "whenRevealed",
      instructions: [
        EACH_PLAYER([
          {
            verb: "Choose",
            who: "actor",
            options: [
              { id: "take", requires: { kind: "canPick", pick: HERO_QUESTING }, instructions: [{ verb: "TakeHiddenCountOf", amount: MY_HEROES_QUESTING }] },
              { id: "remove", requires: { kind: "less", left: 0, right: MY_HIDDEN }, instructions: [{ verb: "RemoveHeroesFromQuest", amount: MY_HIDDEN }] },
            ],
          },
        ]),
      ],
    },

    // 902608 Sudden Onslaught. A:1: each player turns each hidden card of his own faceup, then takes as many as he turned. A:2 (Shadow): the defending player takes 1 hidden card; then he turns 1 hidden card of his own faceup.
    { id: "902608:whenRevealed:1", cardCode: "902608", lines: ["902608:A:1"], timing: "whenRevealed", instructions: [{ verb: "TurnThenTakeHidden" }] },
    { id: "902608:shadow:1", cardCode: "902608", lines: ["902608:A:2"], timing: "shadow", instructions: [TAKE, { verb: "TurnHiddenCard", own: true, when: { kind: "thenResolves" } }] },
  ],
  {},
);

export const AUTHORED_REPLACES: readonly string[] = [];
