import type { Condition, Effect } from "../../../catalog/boundary.ts";

// Records for the TNaA (The Nine are Abroad, ALeP) player cards whose lines no template reads (data/cards/TNaA.json). An id here that a template also
// produces replaces the generated record; list it in REPLACES. The text is the printed ledger's (data/printed/player-cards.json).
const SIDE_A = { kind: "faceUp", side: "A" } as const;
const SIDE_B = { kind: "faceUp", side: "B" } as const;
// "Your starting heroes": the heroes the player chose before the game began (`startingHero`, marked at the Setup, src/rules/families/sidequests/starting.ts).
const STARTING = { type: "hero", control: "you", startingHero: true } as const;
// "You cannot trigger this effect during the first 3 rounds."
const AFTER_ROUND_3: Condition = { kind: "roundAtLeast", min: 4 };

// What both sides give the starting heroes: +4 threat cost, +1 Willpower, Attack, Defense and hit point, a resource icon matching the other starting hero's printed sphere, and no resources from attachment card effects.
const BOTH_SIDES = [
  { verb: "ThreatCost", less: 4, raise: true, holders: STARTING },
  ...(["willpower", "attack", "defense", "hitPoints"] as const).map((stat) => ({ verb: "ModifyStat" as const, stat, amount: 1, until: "whileSourceInPlay" as const, holders: STARTING })),
  ...(["leadership", "lore", "tactics", "spirit"] as const).map((sphere) => ({ verb: "ModifyStat" as const, stat: `${sphere}Icon` as const, amount: 1, until: "whileSourceInPlay" as const, holders: { ...STARTING, startingPartner: sphere } })),
  { verb: "ModifyStat", stat: "noAttachmentResources", amount: 1, until: "whileSourceInPlay", holders: STARTING },
] as const;

export const RECORDS: readonly Effect[] = [
  // 501053 At the End of All Things. Side A line 1 and side B line 1 share their words but for "and they cannot be healed", which only side A prints.
  { id: "501053:constant:1", cardCode: "501053", lines: ["501053:A:1"], timing: "constant", instructions: [{ verb: "DeckRule", rule: { kind: "heroes", max: 2 } }] },
  { id: "501053:constant:2", cardCode: "501053", lines: ["501053:A:1", "501053:B:1"], timing: "constant", instructions: [...BOTH_SIDES] },
  { id: "501053:constant:3", cardCode: "501053", lines: ["501053:A:1"], timing: "constant", condition: SIDE_A, instructions: [{ verb: "ModifyStat", stat: "cannotBeHealed", amount: 1, until: "whileSourceInPlay", holders: STARTING }] },
  // A:2: one starting hero takes 1 damage and the other readies. With one starting hero (a deck of one) the damaged hero is the only one and nothing else readies.
  {
    id: "501053:action:1",
    cardCode: "501053",
    lines: ["501053:A:2"],
    timing: "action",
    cost: { kind: "exhaustSelf" },
    condition: { kind: "all", conditions: [SIDE_A, { kind: "canPick", pick: STARTING }] },
    instructions: [
      { verb: "Pick", pick: STARTING },
      { verb: "DamageCard", amount: 1, target: "picked" },
      { verb: "Each", pick: { ...STARTING, different: true }, instructions: [{ verb: "Ready", target: "picked" }] },
    ],
  },
  { id: "501053:action:2", cardCode: "501053", lines: ["501053:A:3"], timing: "action", condition: { kind: "all", conditions: [SIDE_A, AFTER_ROUND_3] }, instructions: [{ verb: "FlipCard" }] },
  // B:2: when it turns to side B each starting hero gets 3 resources, and the player searches the deck for 2 cards (any) and adds them to the hand.
  {
    id: "501053:forced:1",
    cardCode: "501053",
    lines: ["501053:B:2"],
    timing: "forced",
    trigger: "flipped",
    subject: "self",
    condition: SIDE_B,
    instructions: [
      { verb: "Each", pick: { ...STARTING, poolReach: true }, instructions: [{ verb: "AddResources", amount: 3, to: "picked" }] },
      { verb: "Each", pick: { type: "card", control: "you", from: "deck" }, upTo: 2, rest: [], instructions: [{ verb: "MovePicked", to: "hand" }] },
      { verb: "ShuffleDeck" },
    ],
  },
];

export const REPLACES: readonly string[] = [];
