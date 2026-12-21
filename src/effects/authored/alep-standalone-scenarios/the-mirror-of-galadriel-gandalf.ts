import type { Effect } from "../../../catalog/boundary.ts";
import { ALWAYS } from "../conditions.ts";

// Set 2's Villain, Take It Gandalf!, Gandalf and his treacheries (docs/scenarios/alep-standalone-scenarios/the-mirror-of-galadriel.md, The Mirror of Galadriel).
// Rules: alep.the-mirror-of-galadriel-2-villain-gandalf, alep.the-mirror-of-galadriel-turncoat (data/rules/entries.json).
const WHILE = { until: "whileSourceInPlay" } as const;
const GANDALF = { type: "enemy" as const, control: "any" as const, names: ["Gandalf"], staging: true as const };
const ENGAGED = { type: "enemy" as const, control: "any" as const, engaged: "you" as const };
const MINE = { type: "character" as const, control: "you" as const };

export const GANDALF_RECORDS: readonly Effect[] = [
  // 506072 Take It Gandalf!. A:1 Setup (after the Scenario's): The One Ring moves to Gandalf, objective-hero side up, who is put into play under the first player's control; the rest of the Gandalf set is the Villain deck; the objective flips into the staging area.
  {
    id: "506072:setup:1",
    cardCode: "506072",
    lines: ["506072:A:1"],
    timing: "setup",
    instructions: [
      { verb: "ReturnSetAsideHero", code: "506087" },
      { verb: "Pick", pick: { type: "hero", control: "any", names: ["Gandalf"] } },
      { verb: "AttachObjectiveTo", code: "505044", card: "picked" },
      { verb: "TriggerRingAttached" },
      { verb: "BuildVillainDeck", set: "The Mirror of Galadriel - Gandalf", except: "506087" },
      { verb: "FlipIntoStaging" },
    ],
  },
  // B:1 Forced: when stage 4A instructs the players to reveal the set-aside Villain, instead flip The One Ring over, remove all tokens from Gandalf, flip him over and add him to the staging area; each player chooses 1 character for every 5 they control (rounded up) and those characters gain turncoat.
  { id: "506072:forced:1", cardCode: "506072", lines: ["506072:B:1"], timing: "forced", trigger: "gandalfFlip", instructions: [{ verb: "FlipGandalf" }, { verb: "ForEachPlayer", order: "firstFirst", instructions: [{ verb: "TurnEveryFifth" }] }] },
  // 506087 Gandalf. A:1 The first player gains control of Gandalf; he is considered to have the printed Leadership, Lore, Spirit and Tactics icons.
  {
    id: "506087:constant:1",
    cardCode: "506087",
    lines: ["506087:A:1"],
    timing: "constant",
    instructions: [
      { verb: "ModifyStat", stat: "leadershipIcon", amount: 1, ...WHILE, target: "self" },
      { verb: "ModifyStat", stat: "loreIcon", amount: 1, ...WHILE, target: "self" },
      { verb: "ModifyStat", stat: "spiritIcon", amount: 1, ...WHILE, target: "self" },
      { verb: "ModifyStat", stat: "tacticsIcon", amount: 1, ...WHILE, target: "self" },
    ],
  },
  // Gandalf is an objective hero: "functions the same as a regular hero" (hrd.objective-heroes), so he stays among his controller's heroes while he shows his hero side.
  { id: "506087:constant:5", cardCode: "506087", lines: ["506087:A:1"], timing: "constant", condition: { kind: "sourceIn", zone: "play" }, instructions: [{ verb: "ModifyStat", stat: "heroType", amount: 1, ...WHILE, target: "self" }] },
  // A:2 Action: Exhaust The One Ring to (choose 1): reduce your threat by 1, deal 1 damage to an enemy in play, or draw 1 card.
  {
    id: "506087:action:1",
    cardCode: "506087",
    lines: ["506087:A:2"],
    timing: "action",
    // "Exhaust The One Ring to ..." is a cost (rr.cost): a cost is no effect, so the Ring's immunity to player card effects does not stop it. Gandalf is a hero under the first player's control: only his controller triggers his Action.
    cost: { kind: "exhaustCode", code: "505044" },
    condition: { kind: "canPick", pick: { type: "hero", control: "you", isSource: true } },
    instructions: [
      {
        verb: "Choose",
        who: "actor",
        options: [
          { id: "threat", instructions: [{ verb: "LowerThreat", amount: 1, who: "actor" }] },
          { id: "damage", requires: { kind: "canPick", pick: { type: "enemy", control: "any", staging: true } }, instructions: [{ verb: "Pick", pick: { type: "enemy", control: "any", staging: true } }, { verb: "DamageCard", amount: 1, target: "picked" }] },
          { id: "draw", instructions: [{ verb: "Draw" }] },
        ],
      },
    ],
  },
  // B:1 X is 8 plus 4 Per Player. B:4 When Gandalf is destroyed, the players win the game.
  { id: "506087:constant:2", cardCode: "506087", lines: ["506087:B:1"], timing: "constant", instructions: [{ verb: "ModifyStat", stat: "hitPoints", amount: { players: true, times: 4, plus: 8 }, ...WHILE, target: "self" }] },
  // B:2 Each player plays with the top card of their deck faceup and must play or discard it in some cases; allies played this way gain turncoat. The rule is the settle sweep of mirror/deck-top.ts; the constant marks the line.
  { id: "506087:constant:4", cardCode: "506087", lines: ["506087:B:2"], timing: "constant", instructions: [{ verb: "DeckTopsPlay" }] },
  // B:3 While there are any printed allies with turncoat in play, Gandalf gains indestructible.
  { id: "506087:constant:3", cardCode: "506087", lines: ["506087:B:3"], timing: "constant", condition: { kind: "count", pick: { type: "enemy", control: "any", staging: true, turnedAlly: true }, min: 1 }, instructions: [{ verb: "ModifyStat", stat: "indestructible", amount: 1, ...WHILE, target: "self" }] },
  { id: "506087:forced:1", cardCode: "506087", lines: ["506087:B:4"], timing: "forced", trigger: "enemyDestroyed", subject: "self", instructions: [{ verb: "WinGame" }] },
  // 506088 Flame of Anor. A:2 When Revealed: the player who revealed it discards the top card of their deck; Gandalf makes an immediate attack against that player and gets +X Attack for it, X the printed cost of the discarded card.
  {
    id: "506088:whenRevealed:1",
    cardCode: "506088",
    lines: ["506088:A:1", "506088:A:2"],
    timing: "whenRevealed",
    uncancelable: ALWAYS,
    instructions: [{ verb: "DiscardTopOfDeck" }, { verb: "Pick", pick: GANDALF }, { verb: "ModifyStat", stat: "attack", amount: { x: true }, until: "endOfAttack", target: "picked" }, { verb: "ImmediateAttackBy", target: "picked" }],
  },
  // 506089 Narya, Under the One. A:2 When Revealed: the player who revealed it chooses 2 enemies engaged with them; they get +3 Attack until the end of the phase and each makes an immediate attack. With no attack made, that player chooses 2 characters they control; they gain turncoat.
  {
    id: "506089:whenRevealed:1",
    cardCode: "506089",
    lines: ["506089:A:1", "506089:A:2"],
    timing: "whenRevealed",
    uncancelable: ALWAYS,
    instructions: [
      { verb: "Each", pick: ENGAGED, upTo: 2, rest: [], instructions: [{ verb: "ModifyStat", stat: "attack", amount: 3, until: "endOfPhase", target: "picked" }, { verb: "ImmediateAttackBy", target: "picked" }] },
      { verb: "Each", pick: MINE, upTo: 2, rest: [], when: { kind: "not", condition: { kind: "x", min: 1 } }, instructions: [{ verb: "TurnCharacter", target: "picked" }] },
    ],
  },
];
