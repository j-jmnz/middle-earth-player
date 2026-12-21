import type { Condition, Effect, PickSpec } from "../../../catalog/boundary.ts";
import { ALWAYS } from "../conditions.ts";

// The Set 2 treacheries of The Mirror of Galadriel that need a rule of their own (docs/scenarios/alep-standalone-scenarios/the-mirror-of-galadriel.md, The Mirror of Galadriel).
// Rules: alep.the-mirror-of-galadriel-2-set-2, alep.the-mirror-of-galadriel-retreat (data/rules/entries.json).
const HERE = { type: "location" as const, control: "you" as const, active: true as const };
// An active location of the acting player with one of the direction traits (the Shire locations print them).
const directions = (...traits: string[]): Extract<Condition, { kind: "canPick" }> => ({ kind: "canPick", pick: { ...HERE, traits: traits as [string, string, ...string[]] } });
const NOTE = (when?: Condition) => ({ verb: "ModifyStat" as const, stat: "treacheryNote" as const, amount: 1, until: "endOfPhase" as const, target: "self" as const, ...(when ? { when } : {}) });
const NOTED = (is: boolean): Condition => ({ kind: "flag", stat: "treacheryNote", holder: "self", is });
const THREE_PLAYERS: Condition = { kind: "count", pick: { type: "player", control: "any" }, min: 3 };
const HIGHEST_DEFENSE: PickSpec = { type: "character", control: "any", state: "ready", highestDefense: true };
// Exhausts the ready character with the highest Defense; it cannot ready until the end of the combat phase.
// The exhaust and the "cannot ready" depend on the Pick's own result (a card was picked), not on the table after the exhaust (it holds no ready character when that was the last one).
const PICKED: Condition = { kind: "matches", card: "picked", pick: { type: "character", control: "any" } };
const EXHAUST_HIGHEST = [
  { verb: "Pick" as const, pick: HIGHEST_DEFENSE },
  { verb: "Exhaust" as const, target: { kind: "picked" as const }, when: PICKED },
  { verb: "ModifyStat" as const, stat: "cannotReady" as const, amount: 1, until: "endOfCombat" as const, target: "picked" as const, when: PICKED },
];

export const TREACHERY_RECORDS: readonly Effect[] = [
  // 506081 A:1 When Revealed: exhaust the ready character with the highest Defense (again with 3 or more players); those characters cannot ready until the end of the combat phase. A:2 Shadow: the defending character no longer defends; a different character may be declared (the player declares as in the combat phase, exhausting it).
  {
    id: "506081:whenRevealed:1",
    cardCode: "506081",
    lines: ["506081:A:1"],
    timing: "whenRevealed",
    instructions: [
      ...EXHAUST_HIGHEST.map((instruction) => (instruction.verb === "Pick" ? { ...instruction, when: { kind: "canPick", pick: HIGHEST_DEFENSE } as Condition } : instruction)),
      // The second round runs with 3 or more players only: its exhaust and mark read that count too, not the first round's pick.
      ...EXHAUST_HIGHEST.map((instruction) => ({ ...instruction, when: (instruction.verb === "Pick" ? { kind: "all", conditions: [THREE_PLAYERS, { kind: "canPick", pick: HIGHEST_DEFENSE }] } : { kind: "all", conditions: [THREE_PLAYERS, PICKED] }) as Condition })),
    ],
  },
  { id: "506081:shadow:1", cardCode: "506081", lines: ["506081:A:2"], timing: "shadow", instructions: [{ verb: "RemoveDefender" }] },
  // 506082 Shoddy Defenses. A:1 When Revealed: the player who controls the most attachments chooses, for each, to discard it or retreat 1; it gains surge when they controlled 3 or fewer (read first). A:2 Shadow: for each attachment on the defending character, discard it or retreat 2.
  { id: "506082:whenRevealed:1", cardCode: "506082", lines: ["506082:A:1"], timing: "whenRevealed", instructions: [{ verb: "GainSurge", when: { kind: "mirror", is: "fewAttachments" } }, { verb: "DiscardOrRetreat", of: "mostAttachments", amount: 1 }] },
  { id: "506082:shadow:1", cardCode: "506082", lines: ["506082:A:2"], timing: "shadow", instructions: [{ verb: "DiscardOrRetreat", of: "defender", amount: 2 }] },
  // 506083 Wraiths from the North. A:1 When Revealed: each player with a Northwest, North or Northeast active location places the top 2 cards of their deck facedown in their play area, engaged with them, as Undead enemies with 1 Threat, 1 Attack, 1 Defense and 1 hit point; with no such player the card gains surge. A:2 Shadow: +1 Attack.
  {
    id: "506083:whenRevealed:1",
    cardCode: "506083",
    lines: ["506083:A:1"],
    timing: "whenRevealed",
    instructions: [
      // The surge follows whether any card was placed: a player with such a location and an empty deck places none. Each card placed is the last picked card of the Reanimate.
      { verb: "ForEachPlayer", order: "firstFirst", instructions: [{ verb: "Reanimate", from: "deckTop", count: 2, weak: true, when: directions("Northwest", "North", "Northeast") }, NOTE({ kind: "matches", card: "picked", pick: { type: "enemy", control: "any" } })] },
      { verb: "GainSurge", when: NOTED(false) },
    ],
  },
  // 506085 Dunlendings from the South. A:1 When Revealed: each player with a Southwest, South or Southeast active location draws 1 card, then raises their threat by the cards in their hand; when none raised it by 3 or more, the card gains surge. A:2 Shadow: +1 Attack.
  {
    id: "506085:whenRevealed:1",
    cardCode: "506085",
    lines: ["506085:A:1"],
    timing: "whenRevealed",
    instructions: [
      {
        verb: "ForEachPlayer",
        order: "firstFirst",
        instructions: [
          { verb: "Draw", when: directions("Southwest", "South", "Southeast") },
          // "Then": the raise waits for the draw (rr.then); the `drew` condition reads the last Draw of the effect.
          { verb: "RaiseThreat", amount: { hand: true }, when: { kind: "all", conditions: [directions("Southwest", "South", "Southeast"), { kind: "drew" }] } },
          NOTE({ kind: "all", conditions: [directions("Southwest", "South", "Southeast"), { kind: "drew" }, { kind: "mirror", is: "handAtLeastThree" }] }),
        ],
      },
      { verb: "GainSurge", when: NOTED(false) },
    ],
  },
  // 506086 Corsairs from the West. A:1 When Revealed: each player with a Northwest, West or Southwest active location moves 1 resource from each hero they control to an enemy in play; until the end of the round enemies get +1 Attack for each resource on them; when none was moved the card gains surge. A:2 Shadow: +1 Attack.
  {
    id: "506086:whenRevealed:1",
    cardCode: "506086",
    lines: ["506086:A:1"],
    timing: "whenRevealed",
    instructions: [
      {
        verb: "ForEachPlayer",
        order: "firstFirst",
        instructions: [
          {
            verb: "Each",
            pick: { type: "hero", control: "you", hasResources: true },
            when: { kind: "all", conditions: [directions("Northwest", "West", "Southwest"), { kind: "canPick", pick: { type: "enemy", control: "any", staging: true } }] },
            instructions: [{ verb: "Pick", pick: { type: "enemy", control: "any", staging: true } }, { verb: "MoveResources", amount: 1 }, NOTE()],
          },
        ],
      },
      { verb: "ModifyStat", stat: "attack", amount: 1, eachResource: true, until: "endOfRound", target: "enemies" },
      { verb: "GainSurge", when: NOTED(false) },
    ],
  },
  // 506091 A:1 Cannot be canceled. A:2 When Revealed: the player who revealed it searches the encounter deck for the enemy with the highest Attack and reveals it, then the encounter deck is shuffled (the app plays one group, so the line for playing alongside other groups does not apply).
  {
    id: "506091:whenRevealed:1",
    cardCode: "506091",
    lines: ["506091:A:1", "506091:A:2"],
    timing: "whenRevealed",
    uncancelable: ALWAYS,
    instructions: [{ verb: "SearchReveal", type: "enemy", highestAttack: true, deckOnly: true, who: "actor" }, { verb: "ShuffleEncounterDeck" }],
  },
];
