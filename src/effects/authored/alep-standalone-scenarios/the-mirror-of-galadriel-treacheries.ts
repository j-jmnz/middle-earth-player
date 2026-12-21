import type { Condition, Effect, PickSpec } from "../../../catalog/boundary.ts";

// The Set 2 treacheries of The Mirror of Galadriel that need a rule of their own (docs/scenarios/alep-standalone-scenarios/the-mirror-of-galadriel.md, The Mirror of Galadriel).
// Rules: alep.the-mirror-of-galadriel-2-set-2, alep.the-mirror-of-galadriel-retreat (data/rules/entries.json).
const THREE_PLAYERS: Condition = { kind: "count", pick: { type: "player", control: "any" }, min: 3 };
const HIGHEST_DEFENSE: PickSpec = { type: "character", control: "any", state: "ready", highestDefense: true };
// Exhausts the ready character with the highest Defense; it cannot ready until the end of the combat phase.
const EXHAUST_HIGHEST = [
  { verb: "Pick" as const, pick: HIGHEST_DEFENSE },
  { verb: "Exhaust" as const, target: { kind: "picked" as const } },
  { verb: "ModifyStat" as const, stat: "cannotReady" as const, amount: 1, until: "endOfCombat" as const, target: "picked" as const },
];

export const TREACHERY_RECORDS: readonly Effect[] = [
  // 506081 A:1 When Revealed: exhaust the ready character with the highest Defense (again with 3 or more players); those characters cannot ready until the end of the combat phase. A:2 Shadow: the defending character no longer defends; a different character may be declared (the player declares as in the combat phase, exhausting it).
  {
    id: "506081:whenRevealed:1",
    cardCode: "506081",
    lines: ["506081:A:1"],
    timing: "whenRevealed",
    instructions: [...EXHAUST_HIGHEST.map((instruction) => ({ ...instruction, when: { kind: "canPick", pick: HIGHEST_DEFENSE } as Condition })), ...EXHAUST_HIGHEST.map((instruction) => ({ ...instruction, when: { kind: "all", conditions: [THREE_PLAYERS, { kind: "canPick", pick: HIGHEST_DEFENSE }] } as Condition }))],
  },
  { id: "506081:shadow:1", cardCode: "506081", lines: ["506081:A:2"], timing: "shadow", instructions: [{ verb: "RemoveDefender" }] },
  // 506082 Shoddy Defenses. A:1 When Revealed: the player who controls the most attachments chooses, for each, to discard it or retreat 1; it gains surge when they controlled 3 or fewer (read first). A:2 Shadow: for each attachment on the defending character, discard it or retreat 2.
  { id: "506082:whenRevealed:1", cardCode: "506082", lines: ["506082:A:1"], timing: "whenRevealed", instructions: [{ verb: "GainSurge", when: { kind: "mirror", is: "fewAttachments" } }, { verb: "DiscardOrRetreat", of: "mostAttachments", amount: 1 }] },
  { id: "506082:shadow:1", cardCode: "506082", lines: ["506082:A:2"], timing: "shadow", instructions: [{ verb: "DiscardOrRetreat", of: "defender", amount: 2 }] },
];
