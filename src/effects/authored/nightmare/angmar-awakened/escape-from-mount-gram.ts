import type { Condition, Effect, Instruction, PickSpec } from "../../../../catalog/boundary.ts";

// Escape from Mount Gram Nightmare (deck 9041, data/printed/nightmare.json). The setup card changes how the captured deck is made (the starting setup's hero goes on the bottom) and bars the win while a hero is captured; the encounter cards capture cards from hands and from the
// captured decks, take the heroes of every captured deck under Jailor Gornákh, and rescue by Actions. The Capture X keyword is a constant marker the engine reads on entry (src/rules/families/captured). The vocabulary the deck added is in src/catalog/families/captured.ts.
// Rules: mec108.captured-deck, mec108.captured-cards, mec108.capture-x, mec108.setup-escape-from-mount-gram, mec108.create-staging-area, mec108.side-quests-in-play, rr.search, rr.then, rr.limits, rr.first-player, rr.defending-player, faq.enemy-attacks-outside-combat,
// faq.progress-without-advancing (data/rules/entries.json); the readings are in docs/scenarios/angmar-awakened/escape-from-mount-gram.md (Nightmare).
const LAST_STAGE = "10040";
const HERO_CAPTURED: Condition = { kind: "captured", is: "heroCaptured" };
const PLANNING: Condition = { kind: "phase", is: "Planning" };
const EACH_PLAYER = (instructions: Extract<Instruction, { verb: "ForEachPlayer" }>["instructions"]): Instruction => ({ verb: "ForEachPlayer", order: "firstFirst", instructions });
const OWN_EXHAUSTED_CHARACTER: PickSpec = { type: "character", control: "you", state: "exhausted" };
// A card is captured underneath the source: an Action that rescues one has nothing to do without it, so it is not offered (rr.limits keeps its use for a play that can change something).
const CARD_UNDER_SELF: Condition = { kind: "captured", is: "someUnderSelf" };

// A Capture X keyword and the encounter cards that print it (the marker the engine reads when the card enters play).
const capture = (code: string, line: string, amount: number): Effect => ({ id: `${code}:constant:1`, cardCode: code, lines: [line], timing: "constant", instructions: [{ verb: "Capture", amount }] });

export const AUTHORED_EFFECTS: readonly Effect[] = [
  // 904101 setup card. A:2: the Forced effect of the starting setup; it resolves before the quest's Setup (families/nightmare/setup.ts) and sets the table flag that PrepareCapturedDeck reads: the hero set aside at random goes on the bottom of the captured deck, the others are
  // shuffled in. A:3: the players cannot win while any hero is captured (a bar on the last stage's advance, like the other Nightmare bars).
  { id: "904101:forced:1", cardCode: "904101", lines: ["904101:A:2"], timing: "forced", trigger: "duringSetup", instructions: [{ verb: "ModifyStat", stat: "capturedHeroBottom", amount: 1, until: "endOfGame", target: "table" }] },
  { id: "904101:constant:1", cardCode: "904101", lines: ["904101:A:3"], timing: "constant", condition: { kind: "all", conditions: [{ kind: "inPlay", code: LAST_STAGE, is: true }, HERO_CAPTURED] }, instructions: [{ verb: "Restrict", what: "advance" }] },

  // 904102 Jailor Gornákh. A:1: after he enters play each player, the first player first, takes every hero of their captured deck under him. A:2: after a player rescues cards (once for each rescue) he attacks that player at once, from the staging area or engaged with another
  // player, with a shadow card of his own; he is not engaged first. "That player" is the owner of each card rescued (each owner once, the first player first, mec108.captured-cards).
  { id: "904102:forced:1", cardCode: "904102", lines: ["904102:A:1"], timing: "forced", trigger: "encounterEnteredPlay", subject: "self", instructions: [{ verb: "CaptureHeroesFromDeck" }] },
  { id: "904102:forced:2", cardCode: "904102", lines: ["904102:A:2"], timing: "forced", trigger: "capturedRescued", subject: { type: "card", control: "any" }, instructions: [{ verb: "ForEachPlayer", order: "firstFirst", seats: "rescuers", instructions: [{ verb: "AttackActor", anywhere: true }] }] },

  // 904103 Prison Guard. Capture 1. While you are engaged with it, it gains a Planning Action (the player engaged uses it, once a round for each Prison Guard): a random card under it is rescued, then each player sharing its staging area raises their threat by that card's printed cost.
  capture("904103", "904103:A:1", 1),
  {
    id: "904103:action:1",
    cardCode: "904103",
    lines: ["904103:A:2"],
    timing: "action",
    limit: "oncePerRound",
    condition: { kind: "all", conditions: [PLANNING, CARD_UNDER_SELF, { kind: "matches", card: "self", pick: { type: "enemy", control: "any", engaged: "you" } }] },
    instructions: [{ verb: "RescueRandomUnder", raiseByCost: true }],
  },

  // 904104 Prison Cell. Capture 1. While it is the active location it gains the same Planning Action (any player may use it).
  capture("904104", "904104:A:1", 1),
  {
    id: "904104:action:1",
    cardCode: "904104",
    lines: ["904104:A:2"],
    timing: "action",
    anyPlayer: true,
    limit: "oncePerRound",
    condition: { kind: "all", conditions: [PLANNING, CARD_UNDER_SELF, { kind: "sourceIn", zone: "activeLocation" }] },
    instructions: [{ verb: "RescueRandomUnder", raiseByCost: true }],
  },

  // 904105 Torture Chamber. Capture 1 (Surge is the keyword). X, its quest points, is twice the cards captured under it. Forced: at the end of the combat phase, while it is in the staging area, 1 damage to each exhausted character of each player sharing its staging area.
  capture("904105", "904105:A:1", 1),
  { id: "904105:constant:2", cardCode: "904105", lines: ["904105:A:2"], timing: "constant", instructions: [{ verb: "ModifyStat", stat: "questPoints", amount: { captured: "under", times: 2 }, until: "whileSourceInPlay" }] },
  {
    id: "904105:forced:1",
    cardCode: "904105",
    lines: ["904105:A:3"],
    timing: "forced",
    trigger: "endOfPhase",
    condition: { kind: "all", conditions: [{ kind: "phase", is: "Combat" }, { kind: "sourceIn", zone: "staging" }] },
    instructions: [{ verb: "ForEachPlayer", order: "firstFirst", seats: "atStage", instructions: [{ verb: "DamageEach", amount: 1, pick: OWN_EXHAUSTED_CHARACTER }] }],
  },

  // 904106 Cruel Torment (Surge). When Revealed: it attaches to the current quest as a Condition attachment; while it is attached no player sharing its stage holds more than 6 cards in hand, and a hand over it discards down at once (families/haradrim/hand.ts: the table's `handLimit`, read for the players at the card's stage).
  { id: "904106:whenRevealed:1", cardCode: "904106", lines: ["904106:A:2"], timing: "whenRevealed", instructions: [{ verb: "AttachToQuest" }] },
  { id: "904106:constant:1", cardCode: "904106", lines: ["904106:A:2"], timing: "constant", instructions: [{ verb: "CountsAs", cardType: "attachment", trait: "Condition" }] },
  { id: "904106:constant:2", cardCode: "904106", lines: ["904106:A:2"], timing: "constant", condition: { kind: "sourceIn", zone: "attached" }, instructions: [{ verb: "ModifyStat", stat: "handLimit", amount: 6, until: "whileSourceInPlay", target: "table" }] },
  { id: "904106:triggered:1", cardCode: "904106", lines: ["904106:A:2"], timing: "triggered", trigger: "handOverLimit", condition: { kind: "sourceIn", zone: "attached" }, instructions: [{ verb: "DiscardFromHand", amount: { hand: true, plus: -6 } }] },

  // 904107 Goblin Patrol. When Revealed: each player, the first player first, chooses how many cards (0 to the whole hand) of random cards of their hand to capture under the current quest card of their area; then each player raises their threat by the cards left in their hand.
  // Shadow: 3 random cards of the defending player's hand are captured under the attacking enemy (fewer when short).
  {
    id: "904107:whenRevealed:1",
    cardCode: "904107",
    lines: ["904107:A:1"],
    timing: "whenRevealed",
    instructions: [
      EACH_PLAYER([{ verb: "ChooseX", min: 0, max: [{ hand: true }] }, { verb: "CaptureFromHand", amount: { x: true }, under: "currentQuest" }]),
      EACH_PLAYER([{ verb: "RaiseThreat", amount: { hand: true }, who: "actor" }]),
    ],
  },
  { id: "904107:shadow:1", cardCode: "904107", lines: ["904107:A:2"], timing: "shadow", instructions: [{ verb: "CaptureFromHand", amount: 3, under: "attacker" }] },

  // 904108 Raid Golfimbul's Vault (Surge). Capture 3. Forced: after a card is captured by another card effect (not the Capture X keyword, not its own capture), each player captures a random card of their hand under it. Forced: when the cards under it are rescued each
  // rescued Item goes to its owner's hand and the rest is discarded, a rescued hero too.
  capture("904108", "904108:A:1", 3),
  { id: "904108:forced:1", cardCode: "904108", lines: ["904108:A:2"], timing: "forced", trigger: "cardCaptured", instructions: [EACH_PLAYER([{ verb: "CaptureFromHand", amount: 1, under: "self" }])] },
  { id: "904108:forced:2", cardCode: "904108", lines: ["904108:A:3"], timing: "forced", trigger: "capturedRescued", subject: "self", instructions: [{ verb: "DiscardRescuedExceptItems" }] },

  // 904109 Orc of Thaurdir. Forced: when it attacks you, you choose: discard the top 2 cards of your captured deck (the option is offered only with a card there), or deal it 2 more shadow cards. Shadow: for each point of damage this attack deals,
  // the defending player discards the top card of his captured deck.
  {
    id: "904109:forced:1",
    cardCode: "904109",
    lines: ["904109:A:1"],
    timing: "forced",
    trigger: "enemyAttacks",
    subject: "self",
    instructions: [
      {
        verb: "Choose",
        who: "actor",
        options: [
          { id: "discard", requires: { kind: "captured", is: "deckNotEmpty" }, instructions: [{ verb: "DiscardCapturedTop", own: true, amount: 2 }] },
          { id: "shadows", instructions: [{ verb: "DealShadowTo", target: "self" }, { verb: "DealShadowTo", target: "self" }] },
        ],
      },
    ],
  },
  { id: "904109:shadow:1", cardCode: "904109", lines: ["904109:A:2"], timing: "shadow", instructions: [{ verb: "AfterAttack", instructions: [{ verb: "DiscardCapturedTop", own: true, amount: { dealt: true } }] }] },
];

export const AUTHORED_REPLACES: readonly string[] = [];
