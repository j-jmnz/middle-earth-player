import type { Condition, Effect, Instruction, PickSpec } from "../../../../catalog/boundary.ts";

// The Fords of Isen Nightmare (deck 9028, data/printed/nightmare.json). The deck turns the hand into a weapon against the players: the setup card refills hands at each new stage, so the Dunland enemies that count or react to cards in hand (Dunland Assassin, Vengeful Hillman,
// Savage Hillman, Brutal Assault) bite harder; Western Shore, Eastern Shore and Isen River bar what a full hand would do (engagement costs fall, events are rationed, no card is discarded from a hand). The base scenario's records are in src/effects/authored/the-ring-maker/the-fords-of-isen.ts.
// Rules: rr.printed, rr.forced, rr.drawing-cards, rr.cannot, rr.modifiers, rr.optional-engagement, rr.engagement-check, rr.step-6-4-3, rr.damage, rr.effects, rr.attacks-outside-the-combat-phase, rm.time-x, faq.enemy-attacks-outside-combat, faq.legolas-active-location (data/rules/entries.json);
// the readings are in docs/scenarios/the-ring-maker/the-fords-of-isen.md (The Fords of Isen Nightmare).
const IN_STAGING: Condition = { kind: "sourceIn", zone: "staging" };
const ENGAGED: Condition = { kind: "sourceIn", zone: "engaged" };
const EACH_PLAYER = (instructions: Extract<Instruction, { verb: "ForEachPlayer" }>["instructions"]): Instruction => ({ verb: "ForEachPlayer", order: "firstFirst", instructions });
// The cards in the actor's hand: the defending player in a Shadow effect, the player an enemy is engaged with in its constant, the player the effect runs for in a ForEachPlayer.
const HAND = { hand: true } as const;
const OWN_CHARACTER: PickSpec = { type: "character", control: "you" };
const HAND_AT_LEAST = (min: number) => ({ kind: "count", pick: { type: "card", control: "you", from: "hand" }, min }) as const satisfies Condition;

export const AUTHORED_EFFECTS: readonly Effect[] = [
  // 902801 The Fords of Isen Nightmare (setup card). Forced: after the players advance to a new quest stage (not at Setup), each player with fewer than 3 cards in hand draws 3 (exactly 3, not up to 3). The draws resolve after the whole effect.
  {
    id: "902801:forced:1",
    cardCode: "902801",
    lines: ["902801:A:2"],
    timing: "forced",
    trigger: "afterStageRevealed",
    holdsEvents: true,
    instructions: [EACH_PLAYER([{ verb: "Draw", amount: 3, when: { kind: "handSize", max: 2, actor: true } }])],
  },

  // 902802 Dunland Assassin. A player with 3 or more cards in hand cannot optionally engage it (an engagement check still engages it). In the staging area it has: Forced: after the first player draws any number of cards (1 or more, one draw event), it makes an immediate attack against
  // him, dealt a shadow card, and stays in the staging area.
  { id: "902802:constant:1", cardCode: "902802", lines: ["902802:A:1"], timing: "constant", instructions: [{ verb: "ModifyStat", stat: "optionalEngageHand", amount: 3, until: "whileSourceInPlay", target: "self" }] },
  {
    id: "902802:forced:1",
    cardCode: "902802",
    lines: ["902802:A:2"],
    timing: "forced",
    trigger: "cardsDrawn",
    condition: { kind: "all", conditions: [IN_STAGING, { kind: "firstPlayer" }] },
    instructions: [{ verb: "AttackFromStaging", target: "self", who: "firstPlayer" }],
  },

  // 902803 Vengeful Hillman (Shadow: +2 Attack is a template line). Forced: after it attacks and destroys a character, 1 progress comes off the current quest for each card in the defending player's hand then (the quest card only, never the active location).
  {
    id: "902803:forced:1",
    cardCode: "902803",
    lines: ["902803:A:1"],
    timing: "forced",
    trigger: "attackResolved",
    subject: "self",
    condition: { kind: "attackDestroyed" },
    instructions: [{ verb: "RemoveProgressFromQuest", amount: HAND }],
  },

  // 902804 Savage Hillman (Surge is a keyword). While the engaged player holds 3 or more cards it cannot take damage; at 5 or more it gets +2 Attack.
  { id: "902804:constant:1", cardCode: "902804", lines: ["902804:A:2"], timing: "constant", condition: { kind: "all", conditions: [ENGAGED, HAND_AT_LEAST(3)] }, instructions: [{ verb: "ModifyStat", stat: "cannotTakeDamage", amount: 1, until: "whileSourceInPlay", target: "self" }] },
  { id: "902804:constant:2", cardCode: "902804", lines: ["902804:A:3"], timing: "constant", condition: { kind: "all", conditions: [ENGAGED, HAND_AT_LEAST(5)] }, instructions: [{ verb: "ModifyStat", stat: "attack", amount: 2, until: "whileSourceInPlay", target: "self" }] },

  // 902805 Western Shore. X, its Threat, is the number of cards in the first player's hand (read live). In the staging area each enemy in play, staged or engaged, gets -X engagement cost. Shadow: with 5 or more cards in the defending player's hand the attack is considered undefended.
  { id: "902805:constant:1", cardCode: "902805", lines: ["902805:A:1", "902805:A:2"], timing: "constant", condition: IN_STAGING, instructions: [{ verb: "ModifyStat", stat: "engagementCost", amount: HAND, subtract: true, until: "whileSourceInPlay", target: "enemies" }] },
  { id: "902805:constant:2", cardCode: "902805", lines: ["902805:A:1"], timing: "constant", instructions: [{ verb: "ModifyStat", stat: "threat", amount: HAND, until: "whileSourceInPlay", target: "self" }] },
  { id: "902805:shadow:1", cardCode: "902805", lines: ["902805:A:3"], timing: "shadow", instructions: [{ verb: "ConsiderUndefended", when: HAND_AT_LEAST(5) }] },

  // 902806 Eastern Shore. In the staging area each player cannot play a second event in a round (the events played earlier that round count). Shadow: +1 Attack; if the attack destroys a character, 1 time counter comes off the current quest.
  { id: "902806:constant:1", cardCode: "902806", lines: ["902806:A:1"], timing: "constant", condition: IN_STAGING, instructions: [{ verb: "LimitPlaysPerRound", max: 1, cardType: "event" }] },
  {
    id: "902806:shadow:1",
    cardCode: "902806",
    lines: ["902806:A:2"],
    timing: "shadow",
    instructions: [{ verb: "ModifyStat", stat: "attack", amount: 1, until: "endOfAttack", target: "attacker" }, { verb: "AfterAttack", instructions: [{ verb: "RemoveTimeFromQuest", amount: 1, when: { kind: "x", min: 1 } }] }],
  },

  // 902807 Isen River. In the staging area no card is discarded from a hand (no effect, cost or random discard; a played event is no discard). Forced: after it becomes the active location each player draws 1 card.
  { id: "902807:constant:1", cardCode: "902807", lines: ["902807:A:1"], timing: "constant", condition: IN_STAGING, instructions: [{ verb: "ModifyStat", stat: "noHandDiscard", amount: 1, until: "whileSourceInPlay", target: "table" }] },
  { id: "902807:forced:1", cardCode: "902807", lines: ["902807:A:2"], timing: "forced", holdsEvents: true, trigger: "becameActive", subject: "self", instructions: [EACH_PLAYER([{ verb: "Draw", amount: 1 }])] },

  // 902808 Brutal Assault. When Revealed: each player counts his hand once and assigns that much damage among the characters he controls. Shadow: the defending player does the same.
  { id: "902808:whenRevealed:1", cardCode: "902808", lines: ["902808:A:1"], timing: "whenRevealed", instructions: [EACH_PLAYER([{ verb: "AssignDamage", amount: HAND, pick: OWN_CHARACTER }])] },
  { id: "902808:shadow:1", cardCode: "902808", lines: ["902808:A:2"], timing: "shadow", instructions: [{ verb: "AssignDamage", amount: HAND, pick: OWN_CHARACTER }] },
];

export const AUTHORED_REPLACES: readonly string[] = [];
