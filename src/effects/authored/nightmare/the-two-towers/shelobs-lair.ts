import type { Condition, Effect, PickSpec, SimpleInstruction } from "../../../../catalog/boundary.ts";

// Shelob's Lair Nightmare (deck 9072, data/printed/nightmare.json). The setup card keeps the unresolved shadow cards dealt to Shelob past the combat phase and, while Cleft of Cirith Ungol is in the staging area, bars every other location from travel. The deck's Underground locations
// help Shelob (resources, Attack and Defense, Threat and quest points of the Underground locations), its Orc enemies and treacheries take cards from the players' hands and keep characters from readying (the records of shelobs-lair.ts, which the scenario holds, are the vocabulary).
// Rules: mec112.gollum-smeagol, mec112.saga-staging-rules, rr.forced, rr.travel, rr.cannot, rr.first-player, rr.effects, rr.explored, rr.reveal, rr.engaged, rr.shadow-effects, rr.lasting-effects (data/rules/entries.json); the readings are in docs/scenarios/the-two-towers/shelobs-lair.md, Nightmare, for each reading.
const CLEFT = "Cleft of Cirith Ungol";
type Cond = Condition;
// Shelob in play, in the staging area or engaged with a player.
const SHELOB_IN_PLAY: PickSpec = { type: "enemy", control: "any", staging: true, names: ["Shelob"] };
const SHELOB_IS_ATTACKER: Cond = { kind: "matches", card: "attacker", pick: { type: "enemy", control: "any", names: ["Shelob"] } };
const WHEN_EXPLORED = { trigger: "leftPlay", subject: "self", condition: { kind: "subjectExplored" } } as const satisfies Partial<Effect>;
const IN_STAGING: Cond = { kind: "sourceIn", zone: "staging" };
const UNDERGROUND_IN_STAGING: PickSpec = { type: "location", control: "any", stagingOnly: true, trait: "Underground" };
const READY_CHARACTER_OF_YOURS: PickSpec = { type: "character", control: "you", state: "ready" };
const YOUR_QUESTER: PickSpec = { type: "character", control: "you", committed: true };
// A Pick that finds no card leaves the instructions that act on the picked card unresolved (rr.effects).
const CAN_PICK = (pick: PickSpec): Cond => ({ kind: "canPick", pick });
// "Place 1 resource on Shelob, if able": Shelob is picked first, the resource goes on the picked card (nothing when she is out of play).
const PLACE_ON_SHELOB: SimpleInstruction[] = [{ verb: "Pick", pick: SHELOB_IN_PLAY }, { verb: "PlaceResourceTokens", amount: 1, on: "picked" }];
const EACH_PLAYER = (instructions: Extract<Effect["instructions"][number], { verb: "ForEachPlayer" }>["instructions"]): Effect["instructions"][number] => ({ verb: "ForEachPlayer", order: "firstFirst", instructions });

export const AUTHORED_EFFECTS: readonly Effect[] = [
  // 907201 Shelob's Lair Nightmare (setup card). A:1 is the reminder. A:2: the shadow cards still facedown on Shelob are not discarded at the end of the combat phase (a resolved one, turned up, goes). A:3: while Cleft of Cirith Ungol is in the staging area the players cannot travel to a location with another title.
  { id: "907201:constant:1", cardCode: "907201", lines: ["907201:A:2"], timing: "constant", instructions: [{ verb: "ModifyStat", stat: "keepShadowCards", amount: 1, until: "whileSourceInPlay", holders: SHELOB_IN_PLAY }] },
  {
    id: "907201:constant:2",
    cardCode: "907201",
    lines: ["907201:A:3"],
    timing: "constant",
    condition: { kind: "count", pick: { type: "location", control: "any", stagingOnly: true, names: [CLEFT] }, min: 1 },
    instructions: [{ verb: "Restrict", what: "travel", exceptTitle: CLEFT }],
  },

  // 907202 Foul-smelling Cave. Forced: when it is explored, 1 resource goes on Shelob, if she is in play. Shadow: the attacking enemy gets +1 Attack, +2 instead if it is Shelob.
  { id: "907202:forced:1", cardCode: "907202", lines: ["907202:A:1"], timing: "forced", ...WHEN_EXPLORED, instructions: PLACE_ON_SHELOB },
  {
    id: "907202:shadow:1",
    cardCode: "907202",
    lines: ["907202:A:2"],
    timing: "shadow",
    instructions: [
      { verb: "ModifyStat", stat: "attack", amount: 1, until: "endOfAttack", target: "attacker", when: { kind: "not", condition: SHELOB_IS_ATTACKER } },
      { verb: "ModifyStat", stat: "attack", amount: 2, until: "endOfAttack", target: "attacker", when: SHELOB_IS_ATTACKER },
    ],
  },

  // 907203 Torech Ungol (Travel: exhaust Sméagol is a template). While it is in the staging area Shelob gets +1 Attack and +1 Defense, each copy adding its own.
  {
    id: "907203:constant:1",
    cardCode: "907203",
    lines: ["907203:A:1"],
    timing: "constant",
    condition: IN_STAGING,
    instructions: [{ verb: "ModifyStat", stat: "attack", amount: 1, until: "whileSourceInPlay", holders: SHELOB_IN_PLAY }, { verb: "ModifyStat", stat: "defense", amount: 1, until: "whileSourceInPlay", holders: SHELOB_IN_PLAY }],
  },

  // 907204 Cobwebbed Tunnel (Immune to player card effects is a keyword). While it is in the staging area each Underground location in the staging area, itself included, gets +1 Threat and +5 quest points, each copy adding its own.
  // Travel: the first player reveals an encounter card to travel here (a full reveal; with no card left the travel is not offered).
  {
    id: "907204:constant:1",
    cardCode: "907204",
    lines: ["907204:A:2"],
    timing: "constant",
    condition: IN_STAGING,
    instructions: [{ verb: "ModifyStat", stat: "threat", amount: 1, until: "whileSourceInPlay", holders: UNDERGROUND_IN_STAGING }, { verb: "ModifyStat", stat: "questPoints", amount: 5, until: "whileSourceInPlay", holders: UNDERGROUND_IN_STAGING }],
  },
  { id: "907204:travel:1", cardCode: "907204", lines: ["907204:A:3"], timing: "travel", instructions: [{ verb: "RevealEncounter", who: "firstPlayer" }] },

  // 907205 Orc of Minas Morgul (Peril; its Shadow is a template). When Revealed: the revealing player chooses to discard a random card from their hand (an option only while it holds one), or to engage this Orc and reveal an additional encounter card.
  {
    id: "907205:whenRevealed:1",
    cardCode: "907205",
    lines: ["907205:A:2"],
    timing: "whenRevealed",
    instructions: [{ verb: "Choose", who: "actor", options: [{ id: "discard", requires: { kind: "handHasCard" }, instructions: [{ verb: "DiscardRandomFromHand" }] }, { id: "engage", instructions: [{ verb: "Engage", target: "self" }, { verb: "RevealEncounter" }] }] }],
  },

  // 907206 Under-gate Sentry (Orc, Uruk). Forced: after it attacks and destroys a character the engaged player controls that player discards a random card from their hand. Shadow: the defending player chooses to discard a random card from their hand (while it holds one) or to exhaust a ready character they control.
  {
    id: "907206:forced:1",
    cardCode: "907206",
    lines: ["907206:A:1"],
    timing: "forced",
    trigger: "characterDestroyedByAttack",
    subject: { type: "character", control: "you" },
    eventSeat: "you",
    condition: { kind: "matches", card: "other", pick: { type: "enemy", control: "any", isSource: true } },
    instructions: [{ verb: "DiscardRandomFromHand" }],
  },
  {
    id: "907206:shadow:1",
    cardCode: "907206",
    lines: ["907206:A:2"],
    timing: "shadow",
    instructions: [
      {
        verb: "Choose",
        who: "actor",
        options: [
          { id: "discard", requires: { kind: "handHasCard" }, instructions: [{ verb: "DiscardRandomFromHand" }] },
          { id: "exhaust", requires: { kind: "canPick", pick: READY_CHARACTER_OF_YOURS }, instructions: [{ verb: "Pick", pick: READY_CHARACTER_OF_YOURS }, { verb: "Exhaust", target: { kind: "picked" } }] },
        ],
      },
    ],
  },

  // 907207 Impenetrable Dark. When Revealed: each player in order removes a character they control from the quest and exhausts it; until the end of the round no player card effect can ready a character (the refresh phase still does).
  // Shadow: the defending player exhausts a ready character they control, and it cannot ready until the end of the round (also in the refresh phase, rr.cannot).
  {
    id: "907207:whenRevealed:1",
    cardCode: "907207",
    lines: ["907207:A:1"],
    timing: "whenRevealed",
    instructions: [
      EACH_PLAYER([{ verb: "Pick", pick: YOUR_QUESTER }, { verb: "RemoveFromQuest", when: CAN_PICK(YOUR_QUESTER) }, { verb: "Exhaust", target: { kind: "picked" }, when: CAN_PICK(YOUR_QUESTER) }]),
      { verb: "ModifyStat", stat: "cannotReadyByPlayerCard", amount: 1, until: "endOfRound", target: "characters" },
    ],
  },
  {
    id: "907207:shadow:1",
    cardCode: "907207",
    lines: ["907207:A:2"],
    timing: "shadow",
    instructions: [{ verb: "Pick", pick: READY_CHARACTER_OF_YOURS }, { verb: "Exhaust", target: { kind: "picked" }, when: CAN_PICK(READY_CHARACTER_OF_YOURS) }, { verb: "ModifyStat", stat: "cannotReady", amount: 1, until: "endOfRound", target: "picked", when: CAN_PICK(READY_CHARACTER_OF_YOURS) }],
  },

  // 907208 Growing Stench (Surge). When Revealed: it is dealt to Shelob, in play and engaged or not, as a facedown shadow card; with her out of play it is discarded as any revealed treachery is. Shadow: the defending character cannot ready for as long as it stays in play (no duration is printed, so the modifier lasts until the character leaves play, core/lasting.ts);
  // with Shelob attacking, if the attack destroys a character, 1 resource goes on her.
  { id: "907208:whenRevealed:1", cardCode: "907208", lines: ["907208:A:2"], timing: "whenRevealed", instructions: [{ verb: "Pick", pick: SHELOB_IN_PLAY }, { verb: "DealRevealedAsShadow" }] },
  {
    id: "907208:shadow:1",
    cardCode: "907208",
    lines: ["907208:A:3"],
    timing: "shadow",
    instructions: [
      { verb: "ModifyStat", stat: "cannotReady", amount: 1, until: "endOfGame", target: "defender" },
      { verb: "AfterAttack", when: SHELOB_IS_ATTACKER, instructions: [{ verb: "Pick", pick: SHELOB_IN_PLAY }, { verb: "PlaceResourceTokens", amount: 1, on: "picked", when: { kind: "x", min: 1 } }] },
    ],
  },
];

export const AUTHORED_REPLACES: readonly string[] = [];
