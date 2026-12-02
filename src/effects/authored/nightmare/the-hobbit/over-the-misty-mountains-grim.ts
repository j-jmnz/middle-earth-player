import type { Condition, Effect, PickSpec, SimpleInstruction } from "../../../../catalog/boundary.ts";

// Over the Misty Mountains Grim Nightmare (deck 9056, data/printed/nightmare.json). The setup card's A:1 (reminder) and its side B (the recipe) are inert; A:2 caps what Bilbo's reduction of stage 3B may spend (`chooseXCap`). The Great Goblin (905605) replaces the standard one (131063) in the second deck:
// the base records that name 131063 (stage 3A's search, stage 3B's victory test, the cards that read the victory display) read the Nightmare card of the same title (twinCode, families/nightmare/guards.ts). The records of the base scenario are in ../../the-hobbit/over-the-misty-mountains-grim.ts;
// the new verbs (`AddActiveLocation`, `chooseXCap`, `commitCharacterLimit`) are in families/nightmare/hobbit.ts. The readings are in docs/scenarios/the-hobbit/over-the-misty-mountains-grim.md (Over the Misty Mountains Grim Nightmare).
// Rules: rr.cannot, rr.active-location, rr.forced, rr.action, rr.cost, rr.explored, rr.damage, rr.printed, rr.travel, rr.in-play-and-out-of-play, rr.modifiers, rr.shadow-effects, faq.two-active-locations, faq.search-effects, faq.reveal-and-add (data/rules/entries.json).
const GREAT_GOBLIN = "131063";
const BILBO = "Bilbo Baggins";
const MY_CHARACTER: PickSpec = { type: "character", control: "you" };
const MY_HAND_CARD: PickSpec = { type: "card", control: "you", from: "hand" };
const IN_PLAY: Condition = { kind: "any", conditions: [{ kind: "sourceIn", zone: "staging" }, { kind: "sourceIn", zone: "activeLocation" }] };
const GOBLIN_ENEMY_IN_PICKED: Condition = { kind: "matches", card: "picked", pick: { type: "enemy", control: "any", trait: "Goblin" } };
// The Goblin enemies engaged with the player and those in the staging area, each counted once for every player.
const GOBLINS_HERE: PickSpec = { type: "enemy", control: "any", trait: "Goblin", engaged: "you", staging: true };
const CAN_PICK_HAND: Condition = { kind: "canPick", pick: MY_HAND_CARD };
// One of the three cards a player discards: chosen, its printed cost added to X (read before it leaves the hand), discarded; with no card left in the hand nothing happens.
const DISCARD_ONE: SimpleInstruction[] = [
  { verb: "Pick", pick: MY_HAND_CARD, when: CAN_PICK_HAND },
  { verb: "AddToX", amount: { stat: "cost", of: "picked", printed: true }, when: CAN_PICK_HAND },
  { verb: "DiscardPicked", when: CAN_PICK_HAND },
];

export const AUTHORED_EFFECTS: readonly Effect[] = [
  // 905601 Over the Misty Mountains Grim Nightmare (setup card). A:2: no more than X resources (X the players) may be spent from Bilbo's pool for stage 3B's When Revealed (the reduction of 131028:B:2).
  { id: "905601:constant:1", cardCode: "905601", lines: ["905601:A:2"], timing: "constant", instructions: [{ verb: "ModifyStat", stat: "chooseXCap", amount: { players: true }, until: "whileSourceInPlay", target: "table" }] },

  // 905602 Narrow Ledge. A:1: while it is the active location each player commits at most 3 characters to the quest. A:2 (Shadow): every Galloping Boulders in the encounter discard pile is shuffled into the encounter deck.
  { id: "905602:constant:1", cardCode: "905602", lines: ["905602:A:1"], timing: "constant", condition: { kind: "sourceIn", zone: "activeLocation" }, instructions: [{ verb: "ModifyStat", stat: "commitCharacterLimit", amount: 3, until: "whileSourceInPlay", target: "table" }] },
  { id: "905602:shadow:1", cardCode: "905602", lines: ["905602:A:2"], timing: "shadow", instructions: [{ verb: "ShuffleEncounterDiscard", name: "Galloping Boulders" }] },

  // 905603 Dim Valley. A:1: the Action (as Troll Camp's, 131036:A:2, any player's): Bilbo exhausts and 1 Baggins resource is spent to place 5 progress on it, in the staging area or active. A:2: at the end of the round each player discards a random card from his hand while it is in play.
  {
    id: "905603:action:1",
    cardCode: "905603",
    lines: ["905603:A:1"],
    timing: "action",
    cost: [{ kind: "exhaustNamed", name: BILBO }, { kind: "resources", amount: 1, sphere: "baggins" }],
    condition: IN_PLAY,
    instructions: [{ verb: "PlaceProgressOn", amount: 5, target: "self" }],
  },
  { id: "905603:forced:1", cardCode: "905603", lines: ["905603:A:2"], timing: "forced", trigger: "endOfRound", condition: IN_PLAY, instructions: [{ verb: "ForEachPlayer", order: "firstFirst", instructions: [{ verb: "DiscardRandomFromHand", amount: 1 }] }] },

  // 905604 Lightning Splinters. A:1: each player in player order discards 3 cards he chooses (all he holds when fewer), then assigns X damage among the characters he controls, X the printed costs of the cards he discarded (an X cost or no cost counts 0).
  {
    id: "905604:whenRevealed:1",
    cardCode: "905604",
    lines: ["905604:A:1"],
    timing: "whenRevealed",
    instructions: [
      {
        verb: "ForEachPlayer",
        order: "firstFirst",
        instructions: [
          { verb: "SetX", value: 0 },
          ...DISCARD_ONE,
          ...DISCARD_ONE,
          ...DISCARD_ONE,
          { verb: "AssignDamage", amount: { x: true }, pick: MY_CHARACTER, when: { kind: "x", min: 1 } },
        ],
      },
    ],
  },

  // 905605 The Great Goblin (Nightmare, victory 3). A:1: no progress can be placed on the current quest by any source while it is in play; the active location still takes its share. A:2: when it attacks (as the attack is chosen) the top card of the encounter deck is discarded;
  // a Goblin enemy is put into play engaged with the defending player and is dealt a shadow card (not revealed); another card stays in the discard pile.
  { id: "905605:constant:1", cardCode: "905605", lines: ["905605:A:1"], timing: "constant", instructions: [{ verb: "ModifyStat", stat: "noQuestProgress", amount: 1, until: "whileSourceInPlay", target: "table" }] },
  {
    id: "905605:forced:1",
    cardCode: "905605",
    lines: ["905605:A:2"],
    timing: "forced",
    trigger: "attacks",
    subject: "self",
    instructions: [
      { verb: "MoveEncounterCard", card: "deckTop", to: "discard" },
      { verb: "MoveEncounterCard", card: "picked", to: "engaged", when: GOBLIN_ENEMY_IN_PICKED },
      { verb: "DealShadowTo", target: "picked", inPlay: true, when: GOBLIN_ENEMY_IN_PICKED },
    ],
  },

  // 905606 Goblin Prowler. A:1: -30 engagement cost while The Great Goblin is in the victory display (read live; the twin of 131063 on Nightmare). A:2: after it engages a player he chooses and discards a character he controls.
  { id: "905606:constant:1", cardCode: "905606", lines: ["905606:A:1"], timing: "constant", condition: { kind: "inVictory", code: GREAT_GOBLIN, is: true }, instructions: [{ verb: "ModifyStat", stat: "engagementCost", amount: -30, until: "whileSourceInPlay", target: "self" }] },
  { id: "905606:forced:1", cardCode: "905606", lines: ["905606:A:2"], timing: "forced", trigger: "engaged", subject: "self", instructions: [{ verb: "Pick", pick: MY_CHARACTER, when: { kind: "canPick", pick: MY_CHARACTER } }, { verb: "DiscardPicked", when: { kind: "canPick", pick: MY_CHARACTER } }] },

  // 905607 Dark Passages. A:1: the first player chooses a location in the staging area with another title and makes it an active location beside the one there (2 active locations; no travel). A:2: each player's threat rises by the Cave locations in the staging area, itself included, as the cost of travel.
  {
    id: "905607:whenRevealed:1",
    cardCode: "905607",
    lines: ["905607:A:1"],
    timing: "whenRevealed",
    instructions: [
      { verb: "Pick", pick: { type: "location", control: "any", stagingOnly: true, exceptNames: ["Dark Passages"], who: "firstPlayer" }, when: { kind: "canPick", pick: { type: "location", control: "any", stagingOnly: true, exceptNames: ["Dark Passages"] } } },
      { verb: "AddActiveLocation", when: { kind: "canPick", pick: { type: "location", control: "any", stagingOnly: true, exceptNames: ["Dark Passages"] } } },
    ],
  },
  { id: "905607:travel:1", cardCode: "905607", lines: ["905607:A:2"], timing: "travel", instructions: [{ verb: "RaiseThreat", amount: { count: { type: "location", control: "any", stagingOnly: true, trait: "Cave" } }, who: "eachSeat" }] },

  // 905608 Swish, smack! Whip crack! A:1: each player in player order assigns damage among the characters he controls equal to the Goblin enemies engaged with him and in the staging area. A:2 (Shadow): the attacking enemy cannot take damage until the end of the round.
  {
    id: "905608:whenRevealed:1",
    cardCode: "905608",
    lines: ["905608:A:1"],
    timing: "whenRevealed",
    instructions: [{ verb: "ForEachPlayer", order: "firstFirst", instructions: [{ verb: "AssignDamage", amount: { count: GOBLINS_HERE }, pick: MY_CHARACTER }] }],
  },
  { id: "905608:shadow:1", cardCode: "905608", lines: ["905608:A:2"], timing: "shadow", instructions: [{ verb: "ModifyStat", stat: "cannotTakeDamage", amount: 1, until: "endOfRound", target: "attacker" }] },
];

export const AUTHORED_REPLACES: readonly string[] = [];
