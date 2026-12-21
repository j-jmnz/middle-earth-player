import type { Effect, Instruction } from "../../../catalog/boundary.ts";

// The Minas Tirith locations and Clouds Over Pelennor of The Mirror of Galadriel (docs/scenarios/alep-standalone-scenarios/the-mirror-of-galadriel.md, The Mirror of Galadriel).
// Rules: alep.the-mirror-of-galadriel-active-location, alep.the-mirror-of-galadriel-retreat, alep.faq-the-mirror-of-galadriel-the-one-ring (data/rules/entries.json).
const RING_READY = { type: "objective" as const, control: "any" as const, names: ["The One Ring"], state: "ready" as const };
type Step = Extract<Instruction, { verb: "Choose" }>["options"][number]["instructions"][number];
const STAGED_LOCATION = { type: "location" as const, control: "any" as const, stagingOnly: true as const };
const HERE = { type: "location", control: "you", active: true } as const;

// "The Ring-lord player may exhaust The One Ring to <steps>": the Ring-lord player answers, the steps resolve for the player the line says (the player that traveled).
const RING_MAY = (steps: readonly Step[]): Instruction => ({
  verb: "Choose",
  who: "ringLord",
  options: [
    { id: "exhaust", requires: { kind: "canPick", pick: RING_READY }, instructions: [{ verb: "Pick", pick: RING_READY }, { verb: "Exhaust", target: { kind: "picked" } }, ...steps] },
    { id: "decline", instructions: [] },
  ],
});
const THREAT_2: Instruction = { verb: "RaiseThreat", amount: 2 };
const SEARCH = (pick: Record<string, unknown>): readonly Step[] => [{ verb: "Pick", pick: { type: "card", control: "you", from: "deck", ...pick } } as Step, { verb: "PutIntoPlay", card: "picked", who: "actor", host: { type: "character", control: "you" } }, { verb: "ShuffleDeck" }];
const ENGAGED = { type: "enemy", control: "any", engaged: "you" } as const;

export const LOCATION_RECORDS: readonly Effect[] = [
  // 505047 Old Guesthouse. A:1 Travel: Raise your threat by 2. The Ring-lord player may exhaust The One Ring to have you search your deck for an ally with 0 Attack or 0 Defense, put it into play under your control, and shuffle your deck.
  { id: "505047:travel:1", cardCode: "505047", lines: ["505047:A:1"], timing: "travel", instructions: [THREAT_2, RING_MAY([{ verb: "Pick", pick: { type: "card", control: "you", from: "deck", cardType: "ally", zeroAttackOrDefense: true } }, { verb: "PutIntoPlay", card: "picked", who: "actor" }, { verb: "ShuffleDeck" }])] },
  // 505048 Contested Courtyard. A:1 While it is your active location, it gains "Forced: After an enemy engages you, retreat 1." Travel: Raise your threat by 2 and deal 1 damage to an enemy engaged with you. The Ring-lord player may exhaust The One Ring to deal 3 damage to that enemy instead.
  { id: "505048:forced:1", cardCode: "505048", lines: ["505048:A:1"], timing: "forced", trigger: "engaged", condition: { kind: "canPick", pick: { ...HERE, names: ["Contested Courtyard"] } }, instructions: [{ verb: "Retreat", amount: 1 }] },
  {
    id: "505048:travel:1",
    cardCode: "505048",
    lines: ["505048:A:1"],
    timing: "travel",
    instructions: [
      THREAT_2,
      {
        verb: "Choose",
        who: "ringLord",
        options: [
          { id: "exhaust", requires: { kind: "canPick", pick: RING_READY }, instructions: [{ verb: "Pick", pick: RING_READY }, { verb: "Exhaust", target: { kind: "picked" } }, { verb: "Pick", pick: ENGAGED }, { verb: "DamageCard", amount: 3, target: "picked" }] },
          { id: "decline", instructions: [{ verb: "Pick", pick: ENGAGED }, { verb: "DamageCard", amount: 1, target: "picked" }] },
        ],
      },
    ],
  },
  // 505049 Barracks. A:1 Travel: Raise your threat by 2. The Ring-lord player may exhaust The One Ring to have you search your deck for a non-unique Weapon or Armor attachment, attach it to an eligible character you control, and shuffle your deck.
  { id: "505049:travel:1", cardCode: "505049", lines: ["505049:A:1"], timing: "travel", instructions: [THREAT_2, RING_MAY(SEARCH({ cardType: "attachment", nonUnique: true, traits: ["Weapon", "Armor"] }))] },
  // 505051 City Stable. A:1 Travel: Raise your threat by 2. The Ring-lord player may exhaust The One Ring to have you search your deck for a Mount attachment, attach it to an eligible character you control, and shuffle your deck. A:2 Shadow: Either discard a Mount attachment you control, or attacking enemy gets +2 Attack.
  { id: "505051:travel:1", cardCode: "505051", lines: ["505051:A:1"], timing: "travel", instructions: [THREAT_2, RING_MAY(SEARCH({ cardType: "attachment", trait: "Mount" }))] },
  {
    id: "505051:shadow:1",
    cardCode: "505051",
    lines: ["505051:A:2"],
    timing: "shadow",
    instructions: [
      {
        verb: "Choose",
        who: "actor",
        options: [
          { id: "discard", requires: { kind: "canPick", pick: { type: "attachment", control: "you", trait: "Mount" } }, instructions: [{ verb: "Pick", pick: { type: "attachment", control: "you", trait: "Mount" } }, { verb: "DiscardPicked" }] },
          { id: "attack", instructions: [{ verb: "ModifyStat", stat: "attack", amount: 2, until: "endOfAttack", target: "attacker" }] },
        ],
      },
    ],
  },
  // 505053 Clouds Over Pelennor. A:2 When Revealed: The players as a group must discard X resources, X the number of locations in the staging area. If no resources were discarded this way, Clouds Over Pelennor gains surge.
  // The group discards X resources "or as many as they can" (the Prowl discard, ats.prowl): fewer in all discards them all. No resources are discarded only when X is 0 or no hero holds one, which the surge reads before the discard.
  {
    id: "505053:whenRevealed:1",
    cardCode: "505053",
    lines: ["505053:A:2"],
    timing: "whenRevealed",
    instructions: [
      { verb: "GainSurge", when: { kind: "any", conditions: [{ kind: "count", pick: STAGED_LOCATION, max: 0 }, { kind: "count", pick: { type: "hero", control: "any", hasResources: true }, max: 0 }] } },
      { verb: "GroupDiscardResources", amount: { count: STAGED_LOCATION } },
    ],
  },
];
