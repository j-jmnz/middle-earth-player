import type { Condition, Effect, PickSpec } from "../../../../catalog/boundary.ts";

// The Lonely Mountain Nightmare (deck 9059, data/printed/nightmare.json). The setup card's A:1 and its side B are the deck-building text (inert). A:2: while a treasure lies under The Lonely Mountain the players cannot advance from stage 2 to stage 3. A:3: Smaug the Magnificent takes no damage
// without A Bare Patch. The cards use the burgle family (src/rules/families/burgle) and the vocabulary of the box's records (../../the-hobbit/the-lonely-mountain.ts). The readings are in docs/scenarios/the-hobbit/the-lonely-mountain.md (Nightmare).
// Rules: hob.burgle, hob.burgle-example, hob.bilbo-baggins-otd, rr.cannot, rr.travel, rr.step-4-2, rr.first-player, rr.then, rr.forced, rr.shadow-effects, rr.defending-player, rr.step-6-2, rr.step-6-3, rr.step-6-4-3, rr.destroy, rr.in-player-order,
// rr.attacks-outside-the-combat-phase, rr.play-and-put-into-play, rr.ownership-and-control, rr.modifiers, faq.enemy-attacks-outside-combat (data/rules/entries.json).
const MOUNTAIN = "132043";
const MAGNIFICENT: PickSpec = { type: "enemy", control: "any", staging: true, names: ["Smaug the Magnificent"] };
const DRAGON_IN_STAGING: PickSpec = { type: "enemy", control: "any", stagingOnly: true, traits: ["Dragon"] };
const DRAGON: PickSpec = { type: "enemy", control: "any", staging: true, traits: ["Dragon"] };
const EXPLORED: Condition = { kind: "subjectExplored" };
// "If this attack destroys a character" (the X of an AfterAttack is the characters it destroyed).
const DESTROYED_A_CHARACTER: Condition = { kind: "x", min: 1 };
const EACH_PLAYER = (instructions: Extract<Effect["instructions"][number], { verb: "ForEachPlayer" }>["instructions"]) => ({ verb: "ForEachPlayer" as const, order: "firstFirst" as const, instructions });

// A Burgle line (hob.burgle): the number of cards the first player may discard and what they share with the revealed card.
const burgleLine = (code: string, line: string, discard: number, match: ("sphere" | "type" | "cost")[]): Effect => ({ id: `${code}:constant:1`, cardCode: code, lines: [`${code}:${line}`], timing: "constant", instructions: [{ verb: "BurgleEffect", discard, match }] });

export const AUTHORED_EFFECTS: readonly Effect[] = [
  // 905901 setup card. A:2: while a card lies under The Lonely Mountain at stage 2B the "may advance to stage 3" choice is not offered (the stage never advances by itself when the lock ends; the advance to stage 4A is no advance to stage 3). The table flag is read by the choice of 132072:forced:1.
  {
    id: "905901:constant:1",
    cardCode: "905901",
    lines: ["905901:A:2"],
    timing: "constant",
    condition: { kind: "all", conditions: [{ kind: "onStage", stage: 2 }, { kind: "facedownUnder", code: MOUNTAIN, min: 1 }] },
    instructions: [{ verb: "ModifyStat", stat: "cannotAdvanceToStage3", amount: 1, until: "whileSourceInPlay", target: "table" }],
  },
  // A:3: Smaug the Magnificent cannot take damage unless A Bare Patch is attached to him (the attack and its shadow card still resolve).
  {
    id: "905901:constant:2",
    cardCode: "905901",
    lines: ["905901:A:3"],
    timing: "constant",
    instructions: [{ verb: "ModifyStat", stat: "cannotTakeDamage", amount: 1, until: "whileSourceInPlay", holders: { ...MAGNIFICENT, hasAttachment: { names: ["A Bare Patch"], none: true } } }],
  },

  // 905902 Erebor Bats. A:1: when it attacks, the defending player discards 1 card at random from his hand. A:2 Burgle: 2 cards that match the revealed card's cost and type.
  { id: "905902:forced:1", cardCode: "905902", lines: ["905902:A:1"], timing: "forced", trigger: "attacks", subject: "self", instructions: [{ verb: "DiscardRandomFromHand" }] },
  burgleLine("905902", "A:2", 2, ["type", "cost"]),

  // 905903 Secret Tunnel. A:1: after a burgle attempt fails each player raises his threat by 2. A:2 (Travel): Bilbo, the first player's hero, exhausts and a Baggins resource is spent.
  { id: "905903:forced:1", cardCode: "905903", lines: ["905903:A:1"], timing: "forced", trigger: "burgleFailed", instructions: [{ verb: "RaiseThreat", amount: 2, who: "eachSeat" }] },
  {
    id: "905903:travel:1",
    cardCode: "905903",
    lines: ["905903:A:2"],
    timing: "travel",
    instructions: [{ verb: "Exhaust", target: { kind: "byName", name: "Bilbo Baggins" }, who: "firstPlayer" }, { verb: "SpendResources", amount: 1, sphere: "baggins", group: true }],
  },

  // 905904 Southern Spur. A:1: at the end of the planning phase each player who played an ally raises his threat by 1. A:2 (Shadow): +2 Attack; when the attack destroys a character each player raises his threat by 3.
  {
    id: "905904:forced:1",
    cardCode: "905904",
    lines: ["905904:A:1"],
    timing: "forced",
    trigger: "endOfPhase",
    condition: { kind: "phase", is: "Planning" },
    instructions: [EACH_PLAYER([{ verb: "RaiseThreat", amount: 1, who: "actor", when: { kind: "playedAllyThisPhase" } }])],
  },
  {
    id: "905904:shadow:1",
    cardCode: "905904",
    lines: ["905904:A:2"],
    timing: "shadow",
    instructions: [{ verb: "ModifyStat", stat: "attack", amount: 2, until: "endOfAttack", target: "attacker" }, { verb: "AfterAttack", instructions: [{ verb: "RaiseThreat", amount: 3, who: "eachSeat", when: DESTROYED_A_CHARACTER }] }],
  },

  // 905905 The Front Gate. A:1: when it is explored each Dragon enemy in play makes an attack against the first player, with a shadow card. A:2 Burgle: 3 cards that match the revealed card's cost.
  {
    id: "905905:forced:1",
    cardCode: "905905",
    lines: ["905905:A:1"],
    timing: "forced",
    trigger: "leftPlay",
    subject: "self",
    condition: EXPLORED,
    instructions: [{ verb: "Each", pick: DRAGON_IN_STAGING, instructions: [{ verb: "AttackFromStaging", who: "firstPlayer" }] }],
  },
  burgleLine("905905", "A:2", 3, ["cost"]),

  // 905906 The Dragon's Ire (Doomed is a keyword). A:2: the Dragon in play (the Golden or the Magnificent, never both) makes an immediate attack against each player in turn, with no shadow card; for each character these attacks destroy 1 progress goes on each Dragon in play.
  {
    id: "905906:whenRevealed:1",
    cardCode: "905906",
    lines: ["905906:A:2"],
    timing: "whenRevealed",
    instructions: [
      { verb: "Pick", pick: { ...DRAGON_IN_STAGING, who: "firstPlayer" } },
      EACH_PLAYER([{ verb: "AttackFromStaging", noShadow: true, tallyDestroyed: true }]),
      { verb: "Each", pick: DRAGON, instructions: [{ verb: "PlaceProgressOn", amount: { x: true }, target: "picked" }], when: DESTROYED_A_CHARACTER },
    ],
  },

  // 905907 Lust for Treasure (Doomed is a keyword). A:2: each player raises his threat by 1 for each attachment attached to a character he controls. A:3 Burgle: 1 card that matches the revealed card's sphere, type and cost.
  {
    id: "905907:whenRevealed:1",
    cardCode: "905907",
    lines: ["905907:A:2"],
    timing: "whenRevealed",
    instructions: [EACH_PLAYER([{ verb: "RaiseThreat", amount: { totalOf: { type: "character", control: "you" }, stat: "attachments" }, who: "actor" }])],
  },
  burgleLine("905907", "A:3", 1, ["sphere", "type", "cost"]),
];

export const AUTHORED_REPLACES: readonly string[] = [];
