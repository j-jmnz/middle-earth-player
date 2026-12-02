import type { Condition, Effect, Instruction, PickSpec } from "../../../../catalog/boundary.ts";

// The Drowned Ruins Nightmare (deck 9052, data/printed/nightmare.json). The setup card holds two lines of the game: encounter card effects cannot be canceled while an Underwater location is active, and Captain Sahír attacks each player when stage 2A flips him (a Forced effect that sets the table flag
// `attacksEachPlayer` as the stage is revealed, read by FlipEliteAndAttack); side B is the recipe the build applies (its lines are inert). Overgrown Passage and Sharp Precipice are Grotto locations with Underwater sides of their own (905204, 905205), dealt as copies of the Grotto deck. New to the box: the first
// treachery of a round gaining Doomed and Surge (a FirstTraitSurge with no Trait), the excess of Undersea Cave Troll's damage discarding resources (`excessDiscardsResources`), Sulfur Cloud's cap on progress on Underwater locations (`underwaterProgressLimit`), and a victory display card going to the bottom
// of the Grotto deck (PutOnGrottoBottom). The readings are in docs/scenarios/dream-chaser/the-drowned-ruins.md (Nightmare).
// Rules: dcce.grotto-deck, rr.cancel, rr.forced, rr.then, rr.travel, rr.first-player, rr.defending-player, rr.effects, rr.resources, rr.reveal, rr.shadow-effects, rr.step-6-4-2, rr.step-6-4-3, faq.lasting-effects, faq.victory-display (data/rules/entries.json).
const ACTIVE = { kind: "sourceIn", zone: "activeLocation" } as const satisfies Condition;
const IN_STAGING = { kind: "sourceIn", zone: "staging" } as const satisfies Condition;
const UNDERWATER_ACTIVE = { kind: "matches", card: "activeLocation", pick: { type: "location", control: "any", trait: "Underwater" } } as const satisfies Condition;
const NOT_UNDERWATER_ACTIVE = { kind: "not", condition: UNDERWATER_ACTIVE } as const satisfies Condition;
// "If X is the active location at the end of the quest phase": the Forced effect of an Underwater side.
const END_OF_QUEST_ACTIVE = { kind: "all", conditions: [{ kind: "phase", is: "Quest" }, ACTIVE] } as const satisfies Condition;
// "Then" resolves only when the search added an enemy (rr.then): the last card a search remembered is an enemy.
const ENEMY_ADDED = { kind: "matches", card: "picked", pick: { type: "enemy", control: "any" } } as const satisfies Condition;
const UNDERWATER_IN_VICTORY: PickSpec = { type: "card", control: "any", from: "victory", trait: "Underwater" };
const ANY_HERO: PickSpec = { type: "hero", control: "any" };
const GROTTO_ACTIVE: PickSpec = { type: "location", control: "any", active: true, trait: "Grotto" };
// "Then, you may flip it to its Grotto side": the first player decides.
const MAY_FLIP_BACK: Instruction = { verb: "Choose", who: "firstPlayer", options: [{ id: "flip", instructions: [{ verb: "FlipDoubleSided" }] }, { id: "stay", instructions: [] }] };

// 905205:A:2: the flip is offered only when the search added an enemy (the "stay" option alone changes nothing, rr.effects).
const MAY_FLIP_BACK_IF_ENEMY: Instruction = { verb: "Choose", who: "firstPlayer", options: [{ id: "flip", requires: ENEMY_ADDED, instructions: [{ verb: "FlipDoubleSided" }] }, { id: "stay", instructions: [] }] };

export const AUTHORED_EFFECTS: readonly Effect[] = [
  // 905201 The Drowned Ruins Nightmare (setup card). A:2: while an Underwater location is active no encounter card effect can be canceled. A:3: when stage 2A (Sahír's Betrayal) is revealed, before its When Revealed resolves (rr.forced, as the campaign card's Forced does), the table holds `attacksEachPlayer` for the phase: Captain Sahír makes an immediate attack against each player in turn order, not only the first player.
  { id: "905201:constant:1", cardCode: "905201", lines: ["905201:A:2"], timing: "constant", condition: UNDERWATER_ACTIVE, instructions: [{ verb: "ModifyStat", stat: "encounterUncancelable", amount: 1, until: "whileSourceInPlay", target: "table" }] },
  {
    id: "905201:forced:1",
    cardCode: "905201",
    lines: ["905201:A:3"],
    timing: "forced",
    trigger: "stageRevealed",
    condition: { kind: "matches", card: "subject", pick: { type: "card", control: "any", names: ["Sahír's Betrayal"] } },
    instructions: [{ verb: "ModifyStat", stat: "attacksEachPlayer", amount: 1, until: "endOfPhase", target: "table" }],
  },

  // 905202 Overgrown Passage (Grotto side). A:1: while it is the active location no hero collects resources in the resource phase and none gains them from a card effect. A:2: after the players travel to it they may flip it to its Underwater side.
  { id: "905202:constant:1", cardCode: "905202", lines: ["905202:A:1"], timing: "constant", condition: ACTIVE, instructions: [{ verb: "ModifyStat", stat: "noCollect", amount: 1, until: "whileSourceInPlay", target: "table" }] },
  { id: "905202:constant:2", cardCode: "905202", lines: ["905202:A:1"], timing: "constant", condition: ACTIVE, instructions: [{ verb: "ModifyStat", stat: "noCardResources", amount: 1, until: "whileSourceInPlay", holders: ANY_HERO }] },
  { id: "905202:response:1", cardCode: "905202", lines: ["905202:A:2"], timing: "response", trigger: "traveled", subject: "self", instructions: [{ verb: "FlipDoubleSided" }] },

  // 905203 Sharp Precipice (Grotto side). A:1: while it is in the staging area, when the players are faced with the option to travel they must travel to a location named Sharp Precipice or raise each player's threat by 3 (each copy resolves in turn). A:2: after the players travel to it it flips to its Underwater side.
  { id: "905203:constant:1", cardCode: "905203", lines: ["905203:A:1"], timing: "constant", condition: IN_STAGING, instructions: [{ verb: "TravelOrRaiseThreat", amount: 3, each: true }] },
  { id: "905203:forced:1", cardCode: "905203", lines: ["905203:A:2"], timing: "forced", trigger: "traveled", subject: "self", instructions: [{ verb: "FlipDoubleSided" }] },

  // 905204 Jagged Cavern (Underwater side of Overgrown Passage). A:1: while it is the active location the first treachery card revealed each round, whoever reveals it, gains Doomed 1 and Surge. A:2: at the end of the quest phase while it is active each player discards their hand; then the first player may flip it to its Grotto side.
  { id: "905204:constant:1", cardCode: "905204", lines: ["905204:A:1"], timing: "constant", condition: ACTIVE, instructions: [{ verb: "FirstTraitSurge", doomed: 1 }] },
  {
    id: "905204:forced:1",
    cardCode: "905204",
    lines: ["905204:A:2"],
    timing: "forced",
    trigger: "endOfPhase",
    condition: END_OF_QUEST_ACTIVE,
    instructions: [{ verb: "ForEachPlayer", order: "firstFirst", instructions: [{ verb: "DiscardEach", pick: { type: "card", control: "you", from: "hand" } }] }, MAY_FLIP_BACK],
  },

  // 905205 Submerged Crawlway (Underwater side of Sharp Precipice). A:1: at the beginning of the combat phase while it is the active location each engaged enemy is dealt 1 additional shadow card. A:2: at the end of the quest phase while it is active each player searches the encounter deck and discard pile
  // for an enemy and adds it to the staging area (the deck is shuffled); then the first player may flip it to its Grotto side.
  {
    id: "905205:forced:1",
    cardCode: "905205",
    lines: ["905205:A:1"],
    timing: "forced",
    trigger: "beginningOfPhase",
    condition: { kind: "all", conditions: [{ kind: "phase", is: "Combat" }, ACTIVE] },
    instructions: [{ verb: "Each", pick: { type: "enemy", control: "any" }, instructions: [{ verb: "DealShadowTo", target: "picked", inPlay: true }] }],
  },
  {
    id: "905205:forced:2",
    cardCode: "905205",
    lines: ["905205:A:2"],
    timing: "forced",
    trigger: "endOfPhase",
    condition: END_OF_QUEST_ACTIVE,
    instructions: [{ verb: "ForEachPlayer", order: "firstFirst", instructions: [{ verb: "SearchMove", type: "enemy", to: "staging", remember: true }] }, { verb: "ShuffleEncounterDeck" }, MAY_FLIP_BACK_IF_ENEMY],
  },

  // 905206 Submerged Dead. A:1 When Revealed: with an Underwater active location each other Submerged Dead in the encounter discard pile is added to the staging area (not revealed). A:2 (Shadow): with an Underwater active location it goes into play in the staging area and stays there.
  { id: "905206:whenRevealed:1", cardCode: "905206", lines: ["905206:A:1"], timing: "whenRevealed", instructions: [{ verb: "SearchMove", code: "905206", type: "enemy", to: "staging", each: true, discardOnly: true, when: UNDERWATER_ACTIVE }] },
  { id: "905206:shadow:1", cardCode: "905206", lines: ["905206:A:2"], timing: "shadow", instructions: [{ verb: "ReturnToStaging", target: { kind: "self" }, when: UNDERWATER_ACTIVE }] },

  // 905207 Great Shark. A:1: +1 Threat, +1 Attack and +1 Defense for each Underwater location in the victory display. A:2: unless the active location is Underwater it cannot be engaged or damaged. A:3: at the beginning of the encounter phase an engaged Great Shark returns to the staging area unless the active location is Underwater.
  {
    id: "905207:constant:1",
    cardCode: "905207",
    lines: ["905207:A:1"],
    timing: "constant",
    instructions: (["threat", "attack", "defense"] as const).map((stat): Instruction => ({ verb: "ModifyStat", stat, amount: { count: UNDERWATER_IN_VICTORY }, until: "whileSourceInPlay" })),
  },
  {
    id: "905207:constant:2",
    cardCode: "905207",
    lines: ["905207:A:2"],
    timing: "constant",
    condition: NOT_UNDERWATER_ACTIVE,
    instructions: [{ verb: "ModifyStat", stat: "cannotBeEngaged", amount: 1, until: "whileSourceInPlay" }, { verb: "ModifyStat", stat: "cannotTakeDamage", amount: 1, until: "whileSourceInPlay" }],
  },
  {
    id: "905207:forced:1",
    cardCode: "905207",
    lines: ["905207:A:3"],
    timing: "forced",
    trigger: "beginningOfPhase",
    condition: { kind: "all", conditions: [{ kind: "phase", is: "Encounter" }, { kind: "sourceIn", zone: "engaged" }] },
    instructions: [{ verb: "ReturnToStaging", target: { kind: "self" }, when: NOT_UNDERWATER_ACTIVE }],
  },

  // 905208 Undersea Cave Troll. A:1: for each point of its excess damage the defending player discards 1 resource from one of their objective-allies or from one of their heroes' pools.
  { id: "905208:constant:1", cardCode: "905208", lines: ["905208:A:1"], timing: "constant", instructions: [{ verb: "ModifyStat", stat: "excessDiscardsResources", amount: 1, until: "whileSourceInPlay", target: "self" }] },

  // 905209 Flooded Caverns. A:1: in the staging area, with an Underwater active location it adds that location's Threat to its own. A:2: at the end of the quest phase while it is the active location the first player returns an Underwater location from the victory display to the bottom of the Grotto deck, Grotto side up; then it returns to the staging area.
  { id: "905209:constant:1", cardCode: "905209", lines: ["905209:A:1"], timing: "constant", condition: { kind: "all", conditions: [IN_STAGING, UNDERWATER_ACTIVE] }, instructions: [{ verb: "ModifyStat", stat: "threat", amount: { stat: "threat", of: "activeLocation" }, until: "whileSourceInPlay", target: "self" }] },
  {
    id: "905209:forced:1",
    cardCode: "905209",
    lines: ["905209:A:2"],
    timing: "forced",
    trigger: "endOfPhase",
    condition: END_OF_QUEST_ACTIVE,
    instructions: [
      { verb: "Pick", pick: { ...UNDERWATER_IN_VICTORY, who: "firstPlayer" } },
      { verb: "PutOnGrottoBottom" },
      { verb: "ReturnToStaging", target: { kind: "self" }, when: { kind: "thenResolves" } },
    ],
  },

  // 905210 Pit Into the Depths. A:1 When Revealed: until the end of the quest phase each ally gets -1 Willpower, read live (an ally that enters play later gets it too); an active Grotto location loses all its progress and flips to its Underwater side. A:2 (Shadow): with an Underwater active location the attack is treated as undefended.
  {
    id: "905210:whenRevealed:1",
    cardCode: "905210",
    lines: ["905210:A:1"],
    timing: "whenRevealed",
    instructions: [
      { verb: "ModifyStat", stat: "willpower", amount: -1, until: "endOfQuestPhase", target: "allies" },
      { verb: "RemoveAllProgress", target: "activeLocation", when: { kind: "canPick", pick: GROTTO_ACTIVE } },
      { verb: "Pick", pick: GROTTO_ACTIVE, when: { kind: "canPick", pick: GROTTO_ACTIVE } },
      { verb: "FlipDoubleSided", target: "picked", when: { kind: "canPick", pick: GROTTO_ACTIVE } },
    ],
  },
  { id: "905210:shadow:1", cardCode: "905210", lines: ["905210:A:2"], timing: "shadow", instructions: [{ verb: "ConsiderUndefended", when: UNDERWATER_ACTIVE }] },

  // 905211 Sulfur Cloud. When Revealed: with an Underwater active location the first player chooses a number, each player raises their threat by it, and until the end of the phase no more than twice that many progress in all may be placed on Underwater locations; otherwise it gains surge.
  {
    id: "905211:whenRevealed:1",
    cardCode: "905211",
    lines: ["905211:A:1"],
    timing: "whenRevealed",
    instructions: [
      { verb: "ActAs", who: "firstPlayer", when: UNDERWATER_ACTIVE },
      { verb: "ChooseX", min: 0, max: [10], when: UNDERWATER_ACTIVE },
      { verb: "RaiseThreat", amount: { x: true }, who: "eachSeat", when: UNDERWATER_ACTIVE },
      { verb: "ModifyStat", stat: "underwaterProgressLimit", amount: { x: true, times: 2, plus: 1 }, until: "endOfPhase", target: "table", when: UNDERWATER_ACTIVE },
      { verb: "GainSurge", when: NOT_UNDERWATER_ACTIVE },
    ],
  },
];

export const AUTHORED_REPLACES: readonly string[] = [];
