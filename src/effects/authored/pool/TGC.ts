import type { Effect, PickSpec } from "../../../catalog/boundary.ts";

// Records for the player cards of A Long-extended Party's The Glittering Caves (304101 to 304110), fan-made: the lines no template reads (data/cards/TGC.json). The readings are in (docs/brief.md, The Glittering Caves player card readings).
// Devoted (304103, 304104, 304106) is the keyword; 304108:A:2 and 304109:A:1-2 are the generated records.

// The top card of the controller's discard pile has this printed type (Gaeronel: "While there is a top card of your discard pile, ... if it is an event").
const topOfDiscard = (cardType: "event" | "ally" | "attachment") => ({ kind: "count", pick: { type: "card", control: "you", from: "discard", top: 1, cardType }, min: 1 }) as const;
// A character the actor controls that is exhausted (Harlond Lookout's ready).
const EXHAUSTED_CHARACTER: PickSpec = { type: "character", control: "you", state: "exhausted" };
// A Noldor or Dwarf character, any player's (Relic of Nargothrond's host).
const NOLDOR_OR_DWARF: PickSpec = { type: "character", control: "any", traits: ["Noldor", "Dwarf"] };
// A ready character the actor controls (Salvaged Supplies' cost, exhausted before the card returns to the hand).
const READY_CHARACTER: PickSpec = { type: "character", control: "you", state: "ready" };
// A Noldor or Dwarf ally the effect discarded, with a printed cost of 2 or less, that may enter play (Lay of the Nauglamír: a card that cannot enter play, or a unique ally already in play, is no legal choice).
const LAY_ALLY: PickSpec = { type: "card", control: "you", from: "discard", looked: true, cardType: "ally", traits: ["Noldor", "Dwarf"], maxCost: 2, intoPlay: true };
// The Noldor ally with a printed cost of 2 or less right above or below Wandering Spirit in the discard pile.
const NEXT_NOLDOR: PickSpec = { type: "card", control: "you", from: "discard", cardType: "ally", trait: "Noldor", maxCost: 2, nextToSource: true, intoPlay: true };
// The moves of Wandering Spirit: up or down by 1 or 2 cards.
const SHIFTS = [1, 2, -1, -2] as const;
const shiftId = (steps: number): string => `${steps > 0 ? "up" : "down"}${Math.abs(steps)}`;

export const RECORDS: readonly Effect[] = [
  // 304101 Gaeronel: one constant, each bonus read with the stat while the top card of the pile is of its type; a hero or an objective on top, or an empty pile, gives nothing.
  {
    id: "304101:constant:1",
    cardCode: "304101",
    lines: ["304101:A:1"],
    timing: "constant",
    instructions: [
      { verb: "ModifyStat", stat: "willpower", amount: 2, until: "whileSourceInPlay", when: topOfDiscard("event") },
      { verb: "ModifyStat", stat: "attack", amount: 2, until: "whileSourceInPlay", when: topOfDiscard("ally") },
      { verb: "ModifyStat", stat: "defense", amount: 2, until: "whileSourceInPlay", when: topOfDiscard("attachment") },
    ],
  },
  // 304102 Glorfindel: the two bonuses stack. "Alone" is the only attacker declared in the attack (as Dúnhere, 01009:A:1).
  { id: "304102:constant:1", cardCode: "304102", lines: ["304102:A:1"], timing: "constant", instructions: [{ verb: "ModifyStat", stat: "attack", amount: 2, until: "whileSourceInPlay", when: { kind: "attacking", alone: true } }] },
  { id: "304102:constant:2", cardCode: "304102", lines: ["304102:A:2"], timing: "constant", instructions: [{ verb: "ModifyStat", stat: "attack", amount: 2, until: "whileSourceInPlay", when: { kind: "attacking", enemy: { type: "enemy", control: "any", unique: true } } }] },
  // 304103 Harlond Lookout: heard from the discard pile, where the card lies once destroyed (rr.destroy, rr.in-play-and-out-of-play). Not offered with no exhausted character (rr.triggered-ability).
  {
    id: "304103:response:1",
    cardCode: "304103",
    lines: ["304103:A:2"],
    timing: "response",
    trigger: "characterDestroyed",
    subject: "self",
    condition: { kind: "canPick", pick: EXHAUSTED_CHARACTER },
    instructions: [{ verb: "Pick", pick: EXHAUSTED_CHARACTER }, { verb: "Ready", target: "picked" }],
  },
  // 304104 Balin: after a card from the top of the controller's deck is discarded (a bottom discard, a copy searched out or a card picked from the deck is not heard), one at a time while an effect discards several (families/deck/one-at-a-time.ts); the limit counts a use that readied him.
  { id: "304104:response:1", cardCode: "304104", lines: ["304104:A:2"], timing: "response", trigger: "discardedFromDeck", subject: { type: "card", control: "you" }, condition: { kind: "discardedFromTop" }, limit: "oncePerRound", instructions: [{ verb: "Ready", target: "self" }] },
  // 304105 Salvaged Supplies: the Response is played from the hand at the end of the Refresh phase when no hero of the player gained resources from a player card effect this round (the collection is no card effect; eorl/havens/gains.ts).
  {
    id: "304105:response:1",
    cardCode: "304105",
    lines: ["304105:A:1"],
    timing: "response",
    trigger: "endOfPhase",
    cost: { kind: "playEvent" },
    condition: { kind: "all", conditions: [{ kind: "phase", is: "Refresh" }, { kind: "playerCardGains", is: false }] },
    instructions: [{ verb: "Pick", pick: { type: "hero", control: "you", poolReach: true } }, { verb: "AddResources", amount: 1, to: "picked" }],
  },
  // The Action is used from the discard pile and is no play of the event: no cost is paid, the character exhausted is the cost, and nothing is heard as played.
  {
    id: "304105:action:1",
    cardCode: "304105",
    lines: ["304105:A:2"],
    timing: "action",
    fromDiscard: true,
    condition: { kind: "canPick", pick: READY_CHARACTER },
    instructions: [{ verb: "Pick", pick: READY_CHARACTER }, { verb: "Exhaust", target: { kind: "picked" } }, { verb: "MoveCard", card: "self", to: "hand", from: ["discard"] }],
  },
  // 304106 Lay of the Nauglamír: the 10 cards go one at a time while a card hears a discard (Balin). The allies are chosen among the cards this effect discarded (`looked`), put into play, not played; the other cards of this effect that are still in the pile may be shuffled back, and the event leaves the game.
  {
    id: "304106:action:1",
    cardCode: "304106",
    lines: ["304106:A:2"],
    timing: "action",
    instructions: [
      { verb: "DiscardFromDeck", amount: 10 },
      { verb: "Each", pick: LAY_ALLY, upTo: 2, instructions: [{ verb: "PutIntoPlay", card: "picked" }] },
      { verb: "Each", pick: { type: "card", control: "you", from: "discard", looked: true }, upTo: "any", instructions: [{ verb: "PutOnDeck", position: "shuffle", target: "picked" }] },
      { verb: "RemoveSourceFromGame" },
    ],
  },
  // 304107 Wandering Spirit: it cannot be played or put into play (eorl/havens/plays.ts). The Action is used from the discard pile: the move changes the pile, so it is offered with no ally beside it and with no Spirit resource. "Then" goes on after the move.
  { id: "304107:constant:1", cardCode: "304107", lines: ["304107:A:1"], timing: "constant", instructions: [{ verb: "CannotEnterPlay" }] },
  {
    id: "304107:action:1",
    cardCode: "304107",
    lines: ["304107:A:2"],
    timing: "action",
    fromDiscard: true,
    limit: "oncePerRound",
    condition: { kind: "any", conditions: SHIFTS.map((steps) => ({ kind: "discardShift", steps }) as const) },
    instructions: [
      { verb: "Choose", who: "actor", options: SHIFTS.map((steps) => ({ id: shiftId(steps), requires: { kind: "discardShift", steps } as const, instructions: [{ verb: "ShiftInDiscard", steps } as const] })) },
      {
        verb: "Choose",
        who: "actor",
        options: [
          { id: "put", requires: { kind: "all", conditions: [{ kind: "canPick", pick: NEXT_NOLDOR }, { kind: "resources", min: 1, sphere: "spirit" }] }, instructions: [{ verb: "Pick", pick: NEXT_NOLDOR }, { verb: "SpendResources", amount: 1, sphere: "spirit" }, { verb: "MoveCard", card: "self", to: "removed" }, { verb: "PutIntoPlay", card: "picked" }] },
          { id: "keep", instructions: [] },
        ],
      },
    ],
  },
  // 304108 Relic of Nargothrond: its host, and the discard pile as a second place to play it from, once a round for each copy.
  { id: "304108:constant:2", cardCode: "304108", lines: ["304108:A:1"], timing: "constant", instructions: [{ verb: "AttachesTo", hosts: [NOLDOR_OR_DWARF], limitPerHost: true }, { verb: "PlayFromDiscard", oncePerRound: true }] },
  // The cost is discarding the Relic; the effect names the character it was attached to (hostLostToCost).
  { id: "304108:action:1", cardCode: "304108", lines: ["304108:A:3"], timing: "action", cost: { kind: "discardSelf" }, instructions: [{ verb: "ModifyStat", stat: "defense", amount: 2, until: "endOfPhase", target: "host" }] },
  // 304110 Legacy of Gondolin: the host is a Noldor hero its controller controls, one Legacy for each hero.
  { id: "304110:constant:1", cardCode: "304110", lines: ["304110:A:1"], timing: "constant", instructions: [{ verb: "AttachesTo", hosts: [{ type: "hero", control: "you", trait: "Noldor" }], limitPerHost: true }] },
  // The bar is read where a card is played (eorl/havens/plays.ts): the hand counts the card being played, and an ally or attachment put into play by an effect or played from the discard pile is not barred.
  { id: "304110:constant:2", cardCode: "304110", lines: ["304110:A:2"], timing: "constant", instructions: [{ verb: "LimitHandPlays", cardTypes: ["ally", "attachment"], max: 2 }] },
  // Exhausting Legacy is the cost; the choice is made as the effect resolves. The draw is not offered with the actor's deck empty (a card in the deck is counted).
  {
    id: "304110:action:1",
    cardCode: "304110",
    lines: ["304110:A:3"],
    timing: "action",
    cost: { kind: "exhaustSelf" },
    instructions: [{ verb: "Choose", who: "actor", options: [{ id: "draw", requires: { kind: "count", pick: { type: "card", control: "you", from: "deck" }, min: 1 }, instructions: [{ verb: "Draw", amount: 1 }] }, { id: "discard", instructions: [{ verb: "Discard", target: { kind: "self" } }] }] }],
  },
];

export const REPLACES: readonly string[] = [];
