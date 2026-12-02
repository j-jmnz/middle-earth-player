import type { Condition, Effect, Instruction, PickSpec } from "../../../../catalog/boundary.ts";

// The Passage of the Marshes Nightmare (deck 9070, data/printed/nightmare.json). The setup card adds a Forced effect: a location explored in the staging area raises each player's threat by its Mire X. The deck's four marsh locations carry the Mire keyword
// of the scenario (the flag `mire`, as in the-passage-of-the-marshes.ts; mec112.mire), the Undead enemies bar the engaged player's threat reduction as the scenario's Undead do, and the treacheries place mire tokens on the active location or deal themselves to Gollum.
// Rules: mec112.mire, mec112.gollum-smeagol, rr.forced, rr.travel, rr.cannot, rr.explored, rr.shadow-effects, rr.first-player, rr.effects, rr.search (data/rules/entries.json); the readings are in docs/scenarios/the-two-towers/the-passage-of-the-marshes.md, Nightmare, for each reading.
const GOLLUM = "144075";
const SMEAGOL = "144076";
// "Mire X": the keyword is the flag `mire` holding X (the printed keyword is not read), set by a constant record of the location.
const MIRE = (code: string, amount: number): Effect => ({
  id: `${code}:constant:1`,
  cardCode: code,
  lines: [`${code}:A:1`],
  timing: "constant",
  instructions: [{ verb: "ModifyStat", stat: "mire", amount, until: "whileSourceInPlay", target: "self" }],
});
const WHEN_MIRED = { trigger: "discardedByMire", subject: "self" } as const;
const A_CHARACTER: PickSpec = { type: "character", control: "any" };
const THIS_ENEMY: PickSpec = { type: "enemy", control: "any", isSource: true };
// "After ~ attacks and destroys a character": the character's destruction by the attack names the attacking enemy as the other card; `isSource` keeps it to the copy that attacked.
const DESTROYS_A_CHARACTER = { trigger: "characterDestroyedByAttack", subject: A_CHARACTER, condition: { kind: "matches", card: "other", pick: THIS_ENEMY } } as const satisfies Partial<Effect>;
const GOLLUM_IN_PLAY: PickSpec = { type: "enemy", control: "any", staging: true, names: ["Gollum"] };
const ATTACKER_IS_GOLLUM: Condition = { kind: "matches", card: "attacker", pick: { type: "enemy", control: "any", names: ["Gollum"] } };
const COMMITTED_OF_YOURS: PickSpec = { type: "character", control: "you", committed: true };
const YOUR_CHARACTERS: PickSpec = { type: "character", control: "you" };
const EACH_PLAYER = (instructions: Extract<Instruction, { verb: "ForEachPlayer" }>["instructions"]): Instruction => ({ verb: "ForEachPlayer", order: "firstFirst", instructions });
// "The engaged player cannot reduce his threat": while the enemy is engaged with a player, that player's threat cannot be reduced by any effect (a copy of 144016:A:1).
const BARS_THREAT_REDUCTION = (code: string, line: string, n: number): Effect => ({
  id: `${code}:constant:${n}`,
  cardCode: code,
  lines: [line],
  timing: "constant",
  condition: { kind: "sourceIn", zone: "engaged" },
  instructions: [{ verb: "ModifyStat", stat: "threatReductionBarred", amount: 1, until: "whileSourceInPlay", target: "engagedSeat" }],
});

export const AUTHORED_EFFECTS: readonly Effect[] = [
  // 907001 The Passage of the Marshes Nightmare (setup card). A:1 is the reminder. A:2: after a location in the staging area is explored (the exploring of the active location is not heard) each player raises their threat by that location's Mire X, 0 for a location with no Mire keyword.
  { id: "907001:forced:1", cardCode: "907001", lines: ["907001:A:2"], timing: "forced", trigger: "exploredInStaging", subject: { type: "location", control: "any" }, instructions: [{ verb: "RaiseThreat", amount: { mire: "subject" }, who: "eachSeat" }] },

  // 907002 Festering Mire (Mire 2). Discarded by Mire each player discards their hand. Travel: each player discards 1 random card from their hand (a hand of none cannot pay it, as 41011:A:2).
  MIRE("907002", 2),
  { id: "907002:forced:1", cardCode: "907002", lines: ["907002:A:2"], timing: "forced", ...WHEN_MIRED, instructions: [EACH_PLAYER([{ verb: "DiscardHand" }])] },
  { id: "907002:travel:1", cardCode: "907002", lines: ["907002:A:3"], timing: "travel", instructions: [EACH_PLAYER([{ verb: "DiscardRandomFromHand", amount: 1 }])] },

  // 907003 Candle-lit Pool (Mire 3). Discarded by Mire each player in order searches the encounter deck and discard pile for an Undead enemy and puts it into play engaged with them (a seat that finds none gets none). Travel: the players spend 2 Fellowship resources, from any heroes.
  MIRE("907003", 3),
  { id: "907003:forced:1", cardCode: "907003", lines: ["907003:A:2"], timing: "forced", ...WHEN_MIRED, instructions: [EACH_PLAYER([{ verb: "SearchMove", trait: "Undead", type: "enemy", to: "engaged" }])] },
  { id: "907003:travel:1", cardCode: "907003", lines: ["907003:A:3"], timing: "travel", instructions: [{ verb: "SpendResources", amount: 2, sphere: "fellowship", group: true }] },

  // 907004 Great Reed Thicket (Mire 2). Discarded by Mire the first player chooses to flip Sméagol to Gollum (while he is in play) or to have Gollum make an immediate attack (while he is in play). Travel: exhaust Sméagol is a template.
  MIRE("907004", 2),
  {
    id: "907004:forced:1",
    cardCode: "907004",
    lines: ["907004:A:2"],
    timing: "forced",
    ...WHEN_MIRED,
    instructions: [
      {
        verb: "Choose",
        who: "firstPlayer",
        options: [
          { id: "flip", requires: { kind: "inPlay", code: SMEAGOL, is: true }, instructions: [{ verb: "FlipGollum", to: "gollum" }] },
          { id: "attack", requires: { kind: "inPlay", code: GOLLUM, is: true }, instructions: [{ verb: "GollumAttacks" }] },
        ],
      },
    ],
  },

  // 907005 Pale Faces (Undead). The engaged player cannot reduce their threat. Forced: when it attacks the engaged player raises their threat by 4, before the attack goes on. Shadow: the attacking enemy gets +X Attack, X the Mire X of the active location (0 with none or without Mire).
  BARS_THREAT_REDUCTION("907005", "907005:A:1", 1),
  { id: "907005:forced:1", cardCode: "907005", lines: ["907005:A:2"], timing: "forced", trigger: "attacks", subject: "self", instructions: [{ verb: "RaiseThreat", amount: 4 }] },
  { id: "907005:shadow:1", cardCode: "907005", lines: ["907005:A:3"], timing: "shadow", instructions: [{ verb: "ModifyStat", stat: "attack", amount: { mire: "activeLocation" }, until: "endOfAttack", target: "attacker" }] },

  // 907006 Rotting Thing (Undead; Cannot have attachments is a template). The engaged player cannot reduce their threat. Forced: after it attacks and destroys a character, 1 mire token goes on the active location for each point of damage beyond the character's hit points (none with no active location).
  BARS_THREAT_REDUCTION("907006", "907006:A:2", 2),
  { id: "907006:forced:1", cardCode: "907006", lines: ["907006:A:3"], timing: "forced", ...DESTROYS_A_CHARACTER, instructions: [{ verb: "PlaceMireToken", on: "activeLocation", amount: { excessOf: "subject" } }] },

  // 907007 Rot and Vapors. When Revealed: each player in order chooses to raise their threat by 1 for each character they control committed to the quest, or to deal 1 damage to each character they control; an option nothing can change is not offered (rr.effects).
  // Shadow: the attacking enemy gets +1 Attack; if the attack destroys a character, 1 mire token goes on the active location.
  {
    id: "907007:whenRevealed:1",
    cardCode: "907007",
    lines: ["907007:A:1"],
    timing: "whenRevealed",
    instructions: [
      EACH_PLAYER([
        {
          verb: "Choose",
          who: "actor",
          options: [
            { id: "threat", requires: { kind: "count", pick: COMMITTED_OF_YOURS, min: 1 }, instructions: [{ verb: "RaiseThreat", amount: { count: COMMITTED_OF_YOURS }, who: "actor" }] },
            { id: "damage", requires: { kind: "count", pick: YOUR_CHARACTERS, min: 1 }, instructions: [{ verb: "DamageEach", amount: 1, pick: YOUR_CHARACTERS }] },
          ],
        },
      ]),
    ],
  },
  {
    id: "907007:shadow:1",
    cardCode: "907007",
    lines: ["907007:A:2"],
    timing: "shadow",
    instructions: [{ verb: "ModifyStat", stat: "attack", amount: 1, until: "endOfAttack", target: "attacker" }, { verb: "AfterAttack", instructions: [{ verb: "PlaceMireToken", on: "activeLocation", amount: 1, when: { kind: "x", min: 1 } }] }],
  },

  // 907008 Gollum's Rage (Peril, Surge). When Revealed: it is dealt to Gollum, in play and engaged or not, as a facedown shadow card; with Gollum out of play it is discarded as any revealed treachery is. Shadow: with Gollum attacking he gets +1 Attack and
  // makes an additional attack against the defending player after this one, dealt a new shadow card (faq.additional-attacks).
  { id: "907008:whenRevealed:1", cardCode: "907008", lines: ["907008:A:2"], timing: "whenRevealed", instructions: [{ verb: "Pick", pick: GOLLUM_IN_PLAY }, { verb: "DealRevealedAsShadow" }] },
  {
    id: "907008:shadow:1",
    cardCode: "907008",
    lines: ["907008:A:3"],
    timing: "shadow",
    instructions: [{ verb: "ModifyStat", stat: "attack", amount: 1, until: "endOfAttack", target: "attacker", when: ATTACKER_IS_GOLLUM }, { verb: "ImmediateAttack", afterThis: true, when: ATTACKER_IS_GOLLUM }],
  },
];

export const AUTHORED_REPLACES: readonly string[] = [];
