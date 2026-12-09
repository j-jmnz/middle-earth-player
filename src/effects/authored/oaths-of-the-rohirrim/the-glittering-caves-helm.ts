import type { Effect, Instruction } from "../../../catalog/boundary.ts";

// Helm Hammerhand 304112 and Helm's Horn 304111 (docs/scenarios/oaths-of-the-rohirrim/the-glittering-caves.md, Helm Hammerhand and Helm's Horn). Rules: alep.caves-movement, alep.search-this-cave, rr.engaged, rr.first-player, rr.shadow-effects, rr.step-6-11
// (data/rules/entries.json). Helm is an enemy in the staging area with a token on the Caves Map (eorl/caves/helm.ts); on side B he is only considered engaged with each player, so he adds no Threat to the staging area (docs/scenarios/ered-mithrin/fire-in-the-night.md, ruling 2).
export const HELM = "304112";
export const HORN = "304111";
const HOLD = "whileSourceInPlay";
type Stat = Extract<Instruction, { verb: "ModifyStat" }>["stat"];
const stat = (name: Stat, target: "self" | "table" = "self"): Instruction => ({ verb: "ModifyStat", stat: name, amount: 1, until: HOLD, target });

export const HELM_RECORDS: readonly Effect[] = [
  // Side A (Stalking). A:1: immune to player card effects and cannot be engaged. The shadow cards dealt to him (a Radiant Caverns) stay on him until an attack of his uses them: the end of the combat phase keeps them (`keepShadowCards`, rr.step-6-11).
  { id: `${HELM}:constant:1`, cardCode: HELM, lines: [`${HELM}:A:1`], timing: "constant", instructions: [stat("immuneToPlayerCards"), stat("cannotBeEngaged"), stat("keepShadowCards")] },
  // A:2 Forced, at the end of the combat phase (before the shadow cards of the phase are discarded, rr.step-6-11): Helm moves 1 cave toward the nearest player, if able, then makes an immediate attack against each player at his cave, in player order, each dealt a shadow card of its own.
  {
    id: `${HELM}:forced:1`,
    cardCode: HELM,
    lines: [`${HELM}:A:2`],
    timing: "forced",
    trigger: "endOfPhase",
    condition: { kind: "phase", is: "Combat" },
    instructions: [{ verb: "MoveHelm", to: "nearest" }, { verb: "ModifyStat", stat: "sentinelBarOtherCaves", amount: 1, until: "endOfRound", target: "self" }, { verb: "ForEachPlayer", order: "firstFirst", instructions: [{ verb: "AttackFromStaging", target: "self", when: { kind: "cave", where: "helmHere" } }] }],
  },

  // Side B (Summoned). B:1: immune, cannot leave the staging area (except by being destroyed), considered engaged with each player (no Threat in the staging area, every player may attack him); he is dealt an additional shadow card when he attacks.
  { id: `${HELM}:constant:3`, cardCode: HELM, lines: [`${HELM}:B:1`], timing: "constant", instructions: [stat("immuneToPlayerCards"), stat("cannotLeaveStaging"), stat("engagedWithAll"), stat("noThreatContribution"), stat("attackableByAny"), stat("keepShadowCards"), stat("leavesStagingWhenDefeated")] },
  { id: `${HELM}:forced:2`, cardCode: HELM, lines: [`${HELM}:B:1`], timing: "forced", trigger: "attacks", instructions: [{ verb: "DealShadow", additional: true }] },
  // B:2 Forced: when he is dealt a Dunland enemy as a shadow card, its shadow effect is canceled (it stays on him as a shadow card) and he is dealt another shadow card.
  {
    id: `${HELM}:forced:3`,
    cardCode: HELM,
    lines: [`${HELM}:B:2`],
    timing: "forced",
    trigger: "shadowDealtTo",
    subject: "self",
    condition: { kind: "matches", card: "other", pick: { type: "enemy", trait: "Dunland", control: "any" } },
    instructions: [{ verb: "ModifyStat", stat: "shadowCanceled", amount: 1, until: "whileSourceInPlay", target: "other" }, { verb: "DealShadow", additional: true }],
  },
];

export const HORN_RECORDS: readonly Effect[] = [
  // A:1: player tokens cannot move (every move of a player's token is barred, the flag `playerTokensCannotMove`).
  { id: `${HORN}:constant:1`, cardCode: HORN, lines: [`${HORN}:A:1`], timing: "constant", instructions: [stat("playerTokensCannotMove", "table")] },
  // A:2 When Revealed: the encounter discard pile is shuffled into the encounter deck; Helm's token goes to the undamaged cave if he is not there; then Helm is flipped over.
  { id: `${HORN}:whenRevealed:1`, cardCode: HORN, lines: [`${HORN}:A:2`], timing: "whenRevealed", instructions: [{ verb: "ShuffleEncounterDiscard" }, { verb: "MoveHelm", to: "undamagedCave" }, { verb: "FlipHelm", code: HELM }] },
];
