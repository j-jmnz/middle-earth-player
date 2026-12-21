import type { Condition, Effect, Instruction } from "../../../catalog/boundary.ts";

// The Minas Tirith locations and the treacheries of Gondor that need a rule of their own in The Mirror of Galadriel (docs/scenarios/alep-standalone-scenarios/the-mirror-of-galadriel.md, The Mirror of Galadriel).
// Rules: alep.the-mirror-of-galadriel-active-location, alep.the-mirror-of-galadriel-retreat (data/rules/entries.json).
const WHILE = { until: "whileSourceInPlay" } as const;
const RING_READY = { type: "objective" as const, control: "any" as const, names: ["The One Ring"], state: "ready" as const };
const MINE = { type: "character", control: "you" } as const;
const ENGAGED = { type: "enemy", control: "any", engaged: "you" } as const;
const retreat = (amount: Extract<Instruction, { verb: "Retreat" }>["amount"]) => ({ verb: "Retreat" as const, amount });
const STAYS = { verb: "ModifyStat" as const, stat: "staysInStaging" as const, amount: 1, ...WHILE, target: "self" as const };
const SELF_DISCARD = { verb: "Discard" as const, target: { kind: "self" as const } };
const NOT_TOWER = { kind: "matches" as const, card: "subject" as const, pick: { type: "location" as const, control: "any" as const, exceptNames: ["Tower of Ecthelion"] } };
// One copy of Fall Back! for each explored location: the first marks the location, the others see the mark.
const FALL_BACK_FREE = { kind: "mirror" as const, is: "subjectUnmarked" as const };

// Fall Back!: the explored location's Level, and the Levels above it (Level 0 to 7 print on the Minas Tirith locations).
const levelsAbove = (level: number): string[] => Array.from({ length: 7 - level }, (_, index) => `Level ${level + 1 + index}`);
const searchHigher = (level: number): Instruction => {
  const above = levelsAbove(level);
  const when: Condition = { kind: "all", conditions: [{ kind: "matches", card: "subject", pick: { type: "location", control: "any", trait: `Level ${level}` } }, FALL_BACK_FREE] };
  return above.length > 1 ? { verb: "SearchReveal", type: "location", traits: above, who: "actor", when } : { verb: "SearchReveal", type: "location", trait: above[0] ?? "Level 7", who: "actor", when };
};

export const MINAS_RECORDS: readonly Effect[] = [
  // 505045 Walls of Rammas. A:1 While it is your active location, you must choose to optionally engage enemies you reveal through Siege of Middle-earth's Forced effect, if able (mirror/waves.ts reads the flag).
  { id: "505045:constant:1", cardCode: "505045", lines: ["505045:A:1"], timing: "constant", condition: { kind: "sourceIn", zone: "activeLocation" }, instructions: [{ verb: "ModifyStat", stat: "mustEngageWave", amount: 1, ...WHILE, target: "self" }] },
  // Response: When Walls of Rammas is explored (in the staging area too: `locationExplored`, as the Forced effect of The Ring Comes to Gondor hears it), the Ring-lord player may exhaust The One Ring to ignore the Forced effect on The Ring Comes to Gondor for this location (its Threat tokens go; the Forced effect has resolved when the Response is offered).
  {
    id: "505045:response:1",
    cardCode: "505045",
    lines: ["505045:A:1"],
    timing: "response",
    trigger: "locationExplored",
    subject: "self",
    instructions: [
      {
        verb: "Choose",
        who: "ringLord",
        options: [
          { id: "exhaust", requires: { kind: "canPick", pick: RING_READY }, instructions: [{ verb: "Pick", pick: RING_READY }, { verb: "Exhaust", target: { kind: "picked" } }, { verb: "UndoThreatTokens", code: "505020", amount: { stat: "threat", of: "self", printed: true } }] },
          { id: "decline", instructions: [] },
        ],
      },
    ],
  },
  // 505046 The Great Gate. A:1 While it is your active location, enemies engaged with you get -1 Attack. While it is in the victory display, players cannot travel to Level 0 locations.
  { id: "505046:constant:1", cardCode: "505046", lines: ["505046:A:1"], timing: "constant", condition: { kind: "sourceIn", zone: "activeLocation" }, instructions: [{ verb: "ModifyStat", stat: "attack", amount: -1, ...WHILE, holders: ENGAGED }] },
  { id: "505046:constant:2", cardCode: "505046", lines: ["505046:A:1"], timing: "constant", condition: { kind: "sourceIn", zone: "victory" }, instructions: [{ verb: "Restrict", what: "travel", trait: "Level 0" }] },
  // 505050 Guard Tower. A:1 Gets +X quest points, X the Defense of the attached ally. Travel: Raise your threat by 2 and attach an ally from your hand to it, out of play. When explored, discard the attached ally.
  {
    id: "505050:travel:1",
    cardCode: "505050",
    lines: ["505050:A:1"],
    timing: "travel",
    instructions: [{ verb: "RaiseThreat", amount: 2 }, { verb: "Pick", pick: { type: "card", control: "you", from: "hand", cardType: "ally" } }, { verb: "AttachAllyUnder" }],
  },
  { id: "505050:forced:1", cardCode: "505050", lines: ["505050:A:1"], timing: "forced", trigger: "locationExplored", subject: "self", instructions: [{ verb: "DiscardAllyUnder" }] },
  // 505052 Tower of Ecthelion. A:1 From round 5 the next player with an opportunity to travel must travel here, if able.
  { id: "505052:constant:1", cardCode: "505052", lines: ["505052:A:1"], timing: "constant", condition: { kind: "any", conditions: [{ kind: "round", is: 5 }, { kind: "round", is: 6 }] }, instructions: [{ verb: "Restrict", what: "travelOnly" }] },
  // Forced: After it is explored, the player who traveled to it discards a hero they control. Explored in the staging area, the first player discards a hero. The copies of Fall Back! in play are not resolved (their own Forced effect says so).
  { id: "505052:forced:1", cardCode: "505052", lines: ["505052:A:1"], timing: "forced", trigger: "activeExplored", subject: "self", instructions: [{ verb: "Pick", pick: { type: "hero", control: "you" } }, { verb: "DiscardPicked" }] },
  { id: "505052:forced:2", cardCode: "505052", lines: ["505052:A:1"], timing: "forced", trigger: "exploredInStaging", subject: "self", instructions: [{ verb: "ForEachPlayer", order: "firstFirst", limit: 1, instructions: [{ verb: "Pick", pick: { type: "hero", control: "you" } }, { verb: "DiscardPicked" }] }] },
  // 505054 Fall Back!. A:2 When Revealed: add it to the staging area. The next time a location is explored, discard it and search the encounter deck and discard pile for a location with a higher Level than the explored one and reveal it; shuffle the encounter deck. Only 1 copy triggers per explored location.
  { id: "505054:whenRevealed:1", cardCode: "505054", lines: ["505054:A:2"], timing: "whenRevealed", instructions: [STAYS] },
  {
    id: "505054:forced:1",
    cardCode: "505054",
    lines: ["505054:A:2"],
    timing: "forced",
    trigger: "locationExplored",
    condition: { kind: "all", conditions: [NOT_TOWER, FALL_BACK_FREE] },
    instructions: [
      // Every copy hears the event before the first one resolves, so each step asks again whether a copy has resolved for this location; the mark is set last.
      { ...SELF_DISCARD, when: FALL_BACK_FREE },
      ...Array.from({ length: 7 }, (_, level) => searchHigher(level)),
      { verb: "ShuffleEncounterDeck", when: FALL_BACK_FREE },
      { verb: "MarkSubject" },
    ],
  },
  // 505055 Man Every Wall!. A:2 When Revealed: add it to the staging area. At the end of the travel phase, discard it and place 1 progress on each location in play; with a player that has no active location, 1 more on each location in the staging area. A:3 Shadow: Either retreat 2, or the attacking enemy makes an additional attack against you after this one.
  { id: "505055:whenRevealed:1", cardCode: "505055", lines: ["505055:A:2"], timing: "whenRevealed", instructions: [STAYS, { verb: "Delay", until: "endOfPhase", phase: "Travel", instructions: [{ verb: "PlaceProgressOnLocations", amount: 1, stagingExtra: 1 }, SELF_DISCARD] }] },
  {
    id: "505055:shadow:1",
    cardCode: "505055",
    lines: ["505055:A:3"],
    timing: "shadow",
    instructions: [{ verb: "Choose", who: "actor", options: [{ id: "retreat", instructions: [retreat(2)] }, { id: "attack", instructions: [{ verb: "ImmediateAttack", afterThis: true }] }] }],
  },
  // 505056 Weak Spot. A:1 When Revealed: the last player retreats 5; they may raise their threat by X and distribute X damage among characters they control to reduce that retreat value by X. A:2 Shadow: Attacking enemy gets +3 Attack; you may retreat by X to reduce this value by X.
  {
    id: "505056:whenRevealed:1",
    cardCode: "505056",
    lines: ["505056:A:1"],
    timing: "whenRevealed",
    instructions: [
      {
        verb: "ForEachPlayer",
        order: "lastFirst",
        limit: 1,
        instructions: [{ verb: "ChooseX", min: 0, max: [5] }, { verb: "RaiseThreat", amount: { x: true } }, { verb: "AssignDamage", amount: { x: true }, pick: MINE }, retreat({ x: true, times: -1, plus: 5 })],
      },
    ],
  },
  {
    id: "505056:shadow:1",
    cardCode: "505056",
    lines: ["505056:A:2"],
    timing: "shadow",
    instructions: [{ verb: "ChooseX", min: 0, max: [3] }, retreat({ x: true }), { verb: "ModifyStat", stat: "attack", amount: { x: true, times: -1, plus: 3 }, until: "endOfAttack", target: "attacker" }],
  },
  // 505061 A:2 When Revealed: the player who revealed this card chooses the most common printed Trait among characters they control and discards half (rounded up) of the characters they control with it; deserters first.
  { id: "505061:whenRevealed:1", cardCode: "505061", lines: ["505061:A:2"], timing: "whenRevealed", instructions: [{ verb: "DiscardCommonTrait" }] },
];
