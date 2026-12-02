import type { Condition, Effect, Instruction, PickSpec } from "../../../../catalog/boundary.ts";

// Celebrimbor's Secret Nightmare (deck 9035, data/printed/nightmare.json). The setup card caps the progress a placement puts on a staged location at 1 and has a Scour effect of its own: its zone counts as in play, so `TriggerScour` hears it with the cards of the encounter deck. Side B is the recipe the build
// applies (its lines are inert). `PlaceCardUnder` (ring-maker family) puts a card facedown underneath The Orcs' Search; the Travel lines that need a card to pay are checked by families/ring-maker/travel.ts. The readings are in docs/scenarios/the-ring-maker/celebrimbors-secret.md (Nightmare).
// Rules: rm.scour, rm.the-orcs-search, rm.time-x, rr.forced, rr.cannot, rr.damage, rr.travel, rr.then, rr.cost, rr.shadow-effects, rr.defending-player, rr.first-player, rr.in-play-and-out-of-play, faq.additional-attacks, faq.lasting-effects (data/rules/entries.json).
const ORCS_SEARCH = "08125";
const BODYGUARD = "903502";
const SNUFFLER = "903503";
const EACH_PLAYER = (instructions: Extract<Instruction, { verb: "ForEachPlayer" }>["instructions"]): Instruction => ({ verb: "ForEachPlayer", order: "firstFirst", instructions });
const BELLACH_ENEMY: PickSpec = { type: "enemy", control: "any", staging: true, names: ["Bellach"] };
const LOCATION_IN_PLAY: PickSpec = { type: "location", control: "any", staging: true };
const STAGING_LOCATION: PickSpec = { type: "location", control: "any", stagingOnly: true };
const OST_LOCATION: PickSpec = { ...LOCATION_IN_PLAY, trait: "Ost-in-Edhil" };
const FIRST_PLAYERS_CARD: PickSpec = { type: "card", control: "you", from: "hand", who: "firstPlayer" };
const NO_STAGING_LOCATION: Condition = { kind: "not", condition: { kind: "canPick", pick: STAGING_LOCATION } };
const UNDER_SEARCH = { facedownUnder: ORCS_SEARCH } as const;
// The Scour effect of a card: a record that the verb TriggerScour runs with the card as its source.
const scour = (id: string, code: string, line: string, instructions: Instruction[]): Effect => ({ id, cardCode: code, lines: [line], timing: "triggered", trigger: "scour", subject: "self", instructions });
// Little Snuffler's Scour effect: the first player discards a card at random and assigns X damage among the locations in the staging area, X the discarded card's printed cost. Its When Revealed runs the same steps (rm.scour).
const SNUFFLER_SCOUR: Instruction[] = [{ verb: "DiscardRandomFromHand", who: "firstPlayer", remember: true }, { verb: "AssignDamage", amount: { stat: "cost", of: "picked", printed: true }, pick: STAGING_LOCATION }];

export const AUTHORED_EFFECTS: readonly Effect[] = [
  // 903501 setup card. A:2: each placement of progress on a location in the staging area is at most 1. A:3 Scour: the first player deals 1 damage to a location in play (none: nothing).
  { id: "903501:constant:1", cardCode: "903501", lines: ["903501:A:2"], timing: "constant", instructions: [{ verb: "ModifyStat", stat: "progressPlacementCap", amount: 1, until: "whileSourceInPlay", holders: STAGING_LOCATION }] },
  scour("903501:triggered:1", "903501", "903501:A:3", [{ verb: "Pick", pick: LOCATION_IN_PLAY }, { verb: "DamageCard", amount: 1, target: "picked" }]),

  // 903502 Bellach's Bodyguard. A:1 (as printed on the card): Bellach cannot take damage while the Bodyguard is in play. A:2 Scour: heal all damage from the Bodyguard. Shadow: the attacking enemy cannot take damage until the end of the phase.
  { id: "903502:constant:1", cardCode: BODYGUARD, lines: ["903502:A:1"], timing: "constant", instructions: [{ verb: "ModifyStat", stat: "cannotTakeDamage", amount: 1, until: "whileSourceInPlay", holders: BELLACH_ENEMY }] },
  scour("903502:triggered:1", BODYGUARD, "903502:A:2", [{ verb: "Heal", all: true, target: "self" }]),
  { id: "903502:shadow:1", cardCode: BODYGUARD, lines: ["903502:A:3"], timing: "shadow", instructions: [{ verb: "ModifyStat", stat: "cannotTakeDamage", amount: 1, until: "endOfPhase", target: "attacker" }] },

  // 903503 Little Snuffler. When Revealed: its own Scour effect resolves. Scour: see SNUFFLER_SCOUR.
  { id: "903503:whenRevealed:1", cardCode: SNUFFLER, lines: ["903503:A:1"], timing: "whenRevealed", instructions: SNUFFLER_SCOUR },
  scour("903503:triggered:1", SNUFFLER, "903503:A:2", SNUFFLER_SCOUR),

  // 903504 Bones of Hollin. A:1: after damage is placed on it each player raises his threat by that amount. Travel: place 2 damage on an Ost-in-Edhil location in play (staged or active); with none the players cannot travel here.
  { id: "903504:forced:1", cardCode: "903504", lines: ["903504:A:1"], timing: "forced", trigger: "damaged", subject: "self", instructions: [{ verb: "RaiseThreat", amount: { dealt: true }, who: "eachSeat" }] },
  { id: "903504:travel:1", cardCode: "903504", lines: ["903504:A:2"], timing: "travel", instructions: [{ verb: "Pick", pick: OST_LOCATION }, { verb: "DamageCard", amount: 2, target: "picked" }] },

  // 903505 Dusty Labyrinth. A:1: +1 Threat for each damage on it. Scour: 2 damage on it. Travel: the first player places a card from his hand facedown underneath The Orcs' Search (an empty hand cannot pay it).
  { id: "903505:constant:1", cardCode: "903505", lines: ["903505:A:1"], timing: "constant", instructions: [{ verb: "ModifyStat", stat: "threat", amount: { stat: "damage", of: "self" }, until: "whileSourceInPlay", target: "self" }] },
  scour("903505:triggered:1", "903505", "903505:A:2", [{ verb: "DamageCard", amount: 2, target: "self" }]),
  { id: "903505:travel:1", cardCode: "903505", lines: ["903505:A:3"], timing: "travel", instructions: [{ verb: "Pick", pick: FIRST_PLAYERS_CARD }, { verb: "PlaceCardUnder", code: ORCS_SEARCH }] },

  // 903506 Hateful Search. A:1: with no location in the staging area it gains surge (tested before the damage); 1 damage on each location in the staging area; until the end of the phase each damaged location in the staging area gets +1 Threat (read live: a location damaged later has it, a healed one loses it). Shadow: the defending player discards a non-objective attachment he controls.
  {
    id: "903506:whenRevealed:1",
    cardCode: "903506",
    lines: ["903506:A:1"],
    timing: "whenRevealed",
    instructions: [{ verb: "GainSurge", when: NO_STAGING_LOCATION }, { verb: "DamageEach", amount: 1, pick: STAGING_LOCATION }, { verb: "ModifyStat", stat: "threat", amount: 1, until: "endOfPhase", target: "damagedStagingLocations" }],
  },
  { id: "903506:shadow:1", cardCode: "903506", lines: ["903506:A:2"], timing: "shadow", instructions: [{ verb: "Pick", pick: { type: "attachment", control: "you", nonObjective: true } }, { verb: "DiscardPicked" }] },

  // 903507 Sauron's Agent. A:1: Bellach attacks each player in turn order (from the staging area, dealt a shadow card); after all the attacks, 1 damage on the active location for each character they destroyed (once, and only if every attack was made). Shadow: 1 damage to the defending character.
  {
    id: "903507:whenRevealed:1",
    cardCode: "903507",
    lines: ["903507:A:1"],
    timing: "whenRevealed",
    instructions: [{ verb: "Pick", pick: BELLACH_ENEMY }, EACH_PLAYER([{ verb: "AttackFromStaging", orEngaged: true, tallyDestroyed: true }]), { verb: "DamageCard", amount: { x: true }, target: "activeLocation", when: { kind: "x", min: 1 } }],
  },
  { id: "903507:shadow:1", cardCode: "903507", lines: ["903507:A:2"], timing: "shadow", instructions: [{ verb: "DamageCard", amount: 1, target: "defender" }] },

  // 903508 Closing In (Surge is its keyword). A:2: it goes facedown underneath The Orcs' Search instead of the discard pile. Shadow: the attacking enemy gets +1 Attack for each card underneath The Orcs' Search.
  { id: "903508:whenRevealed:1", cardCode: "903508", lines: ["903508:A:2"], timing: "whenRevealed", instructions: [{ verb: "PlaceCardUnder", code: ORCS_SEARCH, card: "self" }] },
  { id: "903508:shadow:1", cardCode: "903508", lines: ["903508:A:3"], timing: "shadow", instructions: [{ verb: "ModifyStat", stat: "attack", amount: UNDER_SEARCH, until: "endOfAttack", target: "attacker" }] },
];

export const AUTHORED_REPLACES: readonly string[] = [];
