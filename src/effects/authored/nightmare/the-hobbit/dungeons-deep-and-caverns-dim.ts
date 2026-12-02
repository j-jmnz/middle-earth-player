import type { Condition, Effect, Instruction, PickSpec } from "../../../../catalog/boundary.ts";

// Dungeons Deep and Caverns Dim Nightmare (deck 9057, data/printed/nightmare.json). The setup card's A:1 (reminder) and its side B (the recipe) are inert; A:2 to A:4 are Gollum's immunity to damage, the search that sets The Lower Gate aside and the Forced effect that adds it when stage 3B is revealed.
// The riddles of the new cards are the base scenario's (../../the-hobbit/dungeons-deep-and-caverns-dim.ts): a constant `Riddle` record naming what the first player names (a card title and a Trait are new names, families/riddles) and a When Revealed offer to answer it. The new verbs (`AttachToGollum`,
// Bilbo's spent and discarded resources are heard through `heroResourcesSpent` and `resourcesDiscarded`) are in families/nightmare/hobbit.ts. The readings are in docs/scenarios/the-hobbit/dungeons-deep-and-caverns-dim.md (Dungeons Deep and Caverns Dim Nightmare).
// Rules: rr.cannot, rr.forced, rr.modifiers, rr.damage, rr.cost, rr.travel, rr.shadow-effects, rr.step-6-2, rr.step-7-2, rr.exhausted, rr.attachment-cards, hob.riddles, hob.riddles-steps-2-and-3, hob.riddle-area, faq.lasting-effects, faq.enemy-attacks-outside-combat (data/rules/entries.json).
const LOWER_GATE = "905702";
const RING = "131079";
const BILBO = "Bilbo Baggins";
const OFFERED: Condition = { kind: "riddle", is: "offered" };
const SHADOW_RIDDLE: Condition = { kind: "riddle", is: "shadow" };
const IN_PLAY: Condition = { kind: "any", conditions: [{ kind: "sourceIn", zone: "staging" }, { kind: "sourceIn", zone: "activeLocation" }] };
const BILBO_PICK: PickSpec = { type: "hero", control: "any", names: [BILBO] };
const BILBO_WITH_RESOURCES: PickSpec = { type: "hero", control: "any", names: [BILBO], hasResources: true };
const MY_READY_CHARACTER: PickSpec = { type: "character", control: "you", state: "ready" };

const ANSWER_OR_RESOLVE: Instruction = {
  verb: "Choose",
  who: "firstPlayer",
  options: [
    { id: "answer", instructions: [{ verb: "AnswerRiddle" }] },
    { id: "resolve", instructions: [{ verb: "ResolveNormally" }] },
  ],
};
/** The offer a revealed riddle card makes (as the base scenario's, hob.riddles): a When Revealed record that only holds while the card is revealed from the encounter deck. */
const offer = (id: string, code: string, line: string): Effect => ({ id, cardCode: code, lines: [line], timing: "whenRevealed", condition: OFFERED, instructions: [ANSWER_OR_RESOLVE] });
const riddle = (code: string, line: string, names: readonly ("type" | "sphere" | "cost" | "title" | "trait")[], discard: number): Effect => ({ id: `${code}:constant:1`, cardCode: code, lines: [line], timing: "constant", instructions: [{ verb: "Riddle", names: [...names], discard }] });

export const AUTHORED_EFFECTS: readonly Effect[] = [
  // 905701 Dungeons Deep and Caverns Dim Nightmare (setup card). A:2: Gollum cannot take damage, in the riddle area and out of it. A:3: The Lower Gate is searched for in the encounter deck and set aside, out of play (the deck is shuffled). A:4: when stage 3B is revealed it is added to the staging area (not revealed).
  {
    id: "905701:constant:1",
    cardCode: "905701",
    lines: ["905701:A:2"],
    timing: "constant",
    instructions: [
      { verb: "ModifyStat", stat: "cannotTakeDamage", amount: 1, until: "whileSourceInPlay", holders: { type: "enemy", control: "any", names: ["Gollum"], staging: true } },
      { verb: "ModifyStat", stat: "cannotTakeDamage", amount: 1, until: "whileSourceInPlay", holders: { type: "card", control: "any", riddleArea: true, names: ["Gollum"] } },
    ],
  },
  { id: "905701:setup:1", cardCode: "905701", lines: ["905701:A:3"], timing: "setup", instructions: [{ verb: "SetAsideFromDeck", code: LOWER_GATE }, { verb: "ShuffleEncounterDeck" }] },
  {
    id: "905701:forced:1",
    cardCode: "905701",
    lines: ["905701:A:4"],
    timing: "forced",
    trigger: "stageRevealed",
    condition: { kind: "matches", card: "subject", pick: { type: "card", control: "any", names: ["Into the Fire"] } },
    instructions: [{ verb: "AddSetAsideToStaging", code: LOWER_GATE }],
  },

  // 905702 The Lower Gate. A:1: no more than 4 progress can be placed on the current quest each round (as 22158:A:2). A:2: Creature enemies get +1 Attack. A:3: Goblin enemies get +1 Defense. In play (staging area or active location) in all three.
  { id: "905702:constant:1", cardCode: LOWER_GATE, lines: ["905702:A:1"], timing: "constant", instructions: [{ verb: "ModifyStat", stat: "questProgressCap", amount: 4, until: "whileSourceInPlay", target: "table" }] },
  { id: "905702:constant:2", cardCode: LOWER_GATE, lines: ["905702:A:2"], timing: "constant", instructions: [{ verb: "ModifyStat", stat: "attack", amount: 1, until: "whileSourceInPlay", holders: { type: "enemy", control: "any", staging: true, trait: "Creature" } }] },
  { id: "905702:constant:3", cardCode: LOWER_GATE, lines: ["905702:A:3"], timing: "constant", instructions: [{ verb: "ModifyStat", stat: "defense", amount: 1, until: "whileSourceInPlay", holders: { type: "enemy", control: "any", staging: true, trait: "Goblin" } }] },

  // 905703 Wicked Wolf. A:1: dealt a shadow card with a riddle, the defending player exhausts a ready character he controls (before the attack). A:2 (Shadow) is a template line.
  {
    id: "905703:forced:1",
    cardCode: "905703",
    lines: ["905703:A:1"],
    timing: "forced",
    trigger: "shadowDealtTo",
    subject: "self",
    condition: SHADOW_RIDDLE,
    instructions: [{ verb: "ActAs", who: "sourceEngaged" }, { verb: "Pick", pick: MY_READY_CHARACTER, when: { kind: "canPick", pick: MY_READY_CHARACTER } }, { verb: "Exhaust", target: { kind: "picked" }, when: { kind: "canPick", pick: MY_READY_CHARACTER } }],
  },

  // 905704 Lower Gate Sentries. A:1: while it is in play Bilbo's Magic Ring does not ready in the refresh phase (any other readying works). A:2 (Shadow): +1 Attack, and +3 instead of +1 while the Ring is exhausted, read live for the whole attack (a lasting effect of an encounter card, faq.lasting-effects: `codeExhausted`).
  { id: "905704:constant:1", cardCode: "905704", lines: ["905704:A:1"], timing: "constant", instructions: [{ verb: "ModifyStat", stat: "doesNotReady", amount: 1, until: "whileSourceInPlay", holders: { type: "objective", control: "any", onCharacter: true, names: ["Bilbo's Magic Ring"] } }] },
  {
    id: "905704:shadow:1",
    cardCode: "905704",
    lines: ["905704:A:2"],
    timing: "shadow",
    instructions: [
      { verb: "ModifyStat", stat: "attack", amount: 1, until: "endOfAttack", target: "attacker", when: { kind: "codeExhausted", code: RING, is: false } },
      { verb: "ModifyStat", stat: "attack", amount: 3, until: "endOfAttack", target: "attacker", when: { kind: "codeExhausted", code: RING, is: true } },
    ],
  },

  // 905705 Pine Slopes. A:1: each time a Baggins resource is spent or discarded the threat of each player rises by 1, while it is in play. A:2 (Shadow): the attacking enemy is dealt 2 additional shadow cards.
  // Each resource spent from Bilbo's pool (heroResourcesSpent, with the number as the effect's X) or discarded from it (resourcesDiscarded) raises each player's threat by 1: X in all. A move to another pool is neither.
  { id: "905705:forced:1", cardCode: "905705", lines: ["905705:A:1"], timing: "forced", trigger: "heroResourcesSpent", subject: BILBO_PICK, condition: IN_PLAY, instructions: [{ verb: "RaiseThreat", amount: { x: true }, who: "eachSeat" }] },
  { id: "905705:forced:2", cardCode: "905705", lines: ["905705:A:1"], timing: "forced", trigger: "resourcesDiscarded", subject: BILBO_PICK, condition: IN_PLAY, instructions: [{ verb: "RaiseThreat", amount: { x: true }, who: "eachSeat" }] },
  { id: "905705:shadow:1", cardCode: "905705", lines: ["905705:A:2"], timing: "shadow", instructions: [{ verb: "DealShadowTo", target: "attacker", times: 2 }] },

  // 905706 Fallen Stones. A:1 (Travel): the first player chooses 0 to 3 Baggins resources to spend from Bilbo's pool (as many as it holds), and each ready character takes 3 damage less 1 for each resource spent. A:2: the riddle names a card title, 5 cards are discarded.
  {
    id: "905706:travel:1",
    cardCode: "905706",
    lines: ["905706:A:1"],
    timing: "travel",
    instructions: [
      { verb: "ActAs", who: "firstPlayer" },
      { verb: "SetX", value: 0 },
      { verb: "ChooseX", min: 0, max: [3, { stat: "resources", ofNamed: BILBO }] },
      { verb: "Pick", pick: BILBO_PICK, when: { kind: "x", min: 1 } },
      { verb: "SpendResources", amount: { x: true }, target: "picked", when: { kind: "x", min: 1 } },
      { verb: "DamageEach", amount: { x: true, times: -1, plus: 3 }, pick: { type: "character", control: "any", state: "ready" } },
    ],
  },
  riddle("905706", "905706:A:2", ["title"], 5),
  offer("905706:whenRevealed:1", "905706", "905706:A:2"),

  // 905707 Where Isss It? A:1: the first player discards 2 resources from Bilbo's pool, or Gollum makes an attack against Bilbo (dealt a shadow card). A:2: the riddle names a sphere, a cost and a card type, 3 cards are discarded.
  {
    id: "905707:whenRevealed:1",
    cardCode: "905707",
    lines: ["905707:A:1"],
    timing: "whenRevealed",
    instructions: [
      {
        verb: "Choose",
        who: "firstPlayer",
        options: [
          { id: "discard", requires: { kind: "canPick", pick: BILBO_WITH_RESOURCES }, instructions: [{ verb: "Pick", pick: BILBO_WITH_RESOURCES }, { verb: "DiscardResources", amount: 2, target: "picked" }] },
          { id: "attack", instructions: [{ verb: "GollumAttacksBilbo", shadow: true }] },
        ],
      },
    ],
  },
  riddle("905707", "905707:A:2", ["sphere", "cost", "type"], 3),
  offer("905707:whenRevealed:2", "905707", "905707:A:2"),

  // 905708 We Hates It! A:1: it attaches to Gollum, wherever he is, as a Condition attachment: on stage 3 Gollum gets +2 Attack (each copy). A:2: the riddle names a Trait, 1 card is discarded.
  { id: "905708:whenRevealed:1", cardCode: "905708", lines: ["905708:A:1"], timing: "whenRevealed", instructions: [{ verb: "AttachToGollum" }] },
  {
    id: "905708:constant:2",
    cardCode: "905708",
    lines: ["905708:A:1"],
    timing: "constant",
    instructions: [{ verb: "CountsAs", cardType: "attachment", trait: "Condition" }],
  },
  { id: "905708:constant:3", cardCode: "905708", lines: ["905708:A:1"], timing: "constant", condition: { kind: "onStage", stage: 3 }, instructions: [{ verb: "ModifyStat", stat: "attack", amount: 2, until: "whileSourceInPlay", target: "host" }] },
  riddle("905708", "905708:A:2", ["trait"], 1),
  offer("905708:whenRevealed:2", "905708", "905708:A:2"),
];

export const AUTHORED_REPLACES: readonly string[] = [];
