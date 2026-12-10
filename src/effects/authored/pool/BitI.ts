import type { Condition, Effect, PickSpec } from "../../../catalog/boundary.ts";

// Records for the player cards of A Long-extended Party's Blood in the Isen (306182 to 306191), fan-made: the lines no template reads (data/cards/BitI.json). The readings are in (docs/brief.md, Blood in the Isen player card readings).
// 306187:A:2 (Elendilmir's "Attach to a hero") and 306191:A:4 (Andúril's Action) are the generated records.

// A hero with the Aragorn title, any version (every Title and Artifact of the pack names him: "a Noble hero or Aragorn").
const ARAGORN: PickSpec = { type: "hero", control: "any", names: ["Aragorn"] };
const hostsOrAragorn = (trait: string): PickSpec[] => [{ type: "hero", control: "any", trait }, ARAGORN];
const HOST_IS_ARAGORN: Condition = { kind: "hostNamed", name: "Aragorn" };

// A Dúnedain hero other than Gilraen, any player's (her Setup).
const OTHER_DUNEDAIN: PickSpec = { type: "hero", control: "any", trait: "Dúnedain", other: true };
// A facedown shadow card is dealt to an engaged enemy (her Action).
const FACEDOWN_ENEMY: PickSpec = { type: "enemy", control: "any", facedownShadow: true, shadowReach: true };

// A card in the player's deck.
const ANY_DECK_CARD: PickSpec = { type: "card", control: "you", from: "deck" };

// A Title attachment attached to Aragorn, of the sphere (Aragorn's icons); with a printed cost of 1 (his Action).
const titleOfSphere = (sphere: "leadership" | "tactics" | "spirit" | "lore"): Condition => ({ kind: "count", pick: { type: "attachment", control: "any", trait: "Title", sphere, attachedTo: "source" }, min: 1 });
const EXHAUSTED_TITLE: PickSpec = { type: "attachment", control: "any", trait: "Title", minCost: 1, maxCost: 1, attachedTo: "source", state: "exhausted" };

// An ally that shares a Trait with the attached character: defending the attack (Elessar), questing (The Renewer), attacking (Chieftain).
const sharing = (state: Pick<PickSpec, "defending" | "committed" | "attacking">): PickSpec => ({ type: "ally", control: "any", sharesTrait: "host", ...state });
const PICKED_EXHAUSTED: Condition = { kind: "matches", card: "picked", pick: { type: "ally", control: "any", state: "exhausted" } };
const PICKED_DAMAGED: Condition = { kind: "matches", card: "picked", pick: { type: "ally", control: "any", damaged: true } };

// A Title attachment of the controller that is ready (Grey Companion pays with it).
const READY_TITLE: PickSpec = { type: "attachment", control: "you", trait: "Title", state: "ready" };

// The Guarded (location) keyword, and the attachment put into play on a hero once its guard leaves play (wor.guarded-x; families/attachments).
// The location that guards this copy of Elendilmir (not the guard of another copy).
const OWN_GUARD: PickSpec = { type: "location", control: "any", guardsSource: true };
const ELENDILMIR_HOST: PickSpec = { type: "hero", control: "any", names: ["Aragorn"] };

export const RECORDS: readonly Effect[] = [
  // 306182 Gilraen. Setup: all of it is optional; she loses 2 Willpower and up to 2 other Dúnedain heroes of any player gain 2, the set fixed now.
  {
    id: "306182:setup:1",
    cardCode: "306182",
    lines: ["306182:A:1"],
    timing: "setup",
    instructions: [
      {
        verb: "Choose",
        who: "actor",
        options: [
          {
            id: "give",
            requires: { kind: "canPick", pick: OTHER_DUNEDAIN },
            instructions: [
              { verb: "ModifyStat", stat: "willpower", amount: 2, subtract: true, until: "endOfGame", target: "self" },
              { verb: "Each", pick: OTHER_DUNEDAIN, upTo: 2, instructions: [{ verb: "ModifyStat", stat: "willpower", amount: 2, until: "endOfGame", target: "picked" }] },
            ],
          },
          { id: "keep", instructions: [] },
        ],
      },
    ],
  },
  // 306182 Gilraen. Action: the first facedown shadow card of an enemy turns faceup; then the player may deal that enemy 1 more shadow card, faceup, to draw 1 card (the deal is the cost of that step: not offered with an empty encounter deck or an empty deck).
  {
    id: "306182:action:1",
    cardCode: "306182",
    lines: ["306182:A:2"],
    timing: "action",
    limit: "oncePerPhase",
    condition: { kind: "canPick", pick: FACEDOWN_ENEMY },
    instructions: [
      { verb: "Pick", pick: FACEDOWN_ENEMY },
      { verb: "TurnShadowFaceup", target: "picked", which: "firstFacedown" },
      {
        verb: "Choose",
        who: "actor",
        options: [
          {
            id: "dealAndDraw",
            requires: { kind: "all", conditions: [{ kind: "encounterDeckHas", min: 1 }, { kind: "count", pick: ANY_DECK_CARD, min: 1 }] },
            instructions: [{ verb: "DealShadowTo", target: "picked", inPlay: true }, { verb: "TurnShadowFaceup", target: "picked", which: "last" }, { verb: "Draw", amount: 1 }],
          },
          { id: "stop", instructions: [] },
        ],
      },
    ],
  },
  // 306183 Aragorn: one icon for each sphere a Title attached to him has (a gained icon; icons are a set, so two Titles of a sphere give it once).
  {
    id: "306183:constant:1",
    cardCode: "306183",
    lines: ["306183:A:1"],
    timing: "constant",
    instructions: (["leadership", "tactics", "spirit", "lore"] as const).map((sphere) => ({ verb: "ModifyStat" as const, stat: `${sphere}Icon` as const, amount: 1, until: "whileSourceInPlay" as const, target: "self" as const, when: titleOfSphere(sphere) })),
  },
  // 306183 Aragorn. Setup: a search is optional (rr.search): the player attaches a Title with a printed cost of 1 he may take from the collection, or nothing.
  {
    id: "306183:setup:1",
    cardCode: "306183",
    lines: ["306183:A:2"],
    timing: "setup",
    instructions: [{ verb: "Choose", who: "actor", options: [{ id: "attach", instructions: [{ verb: "AttachFromCollection", trait: "Title", cost: 1 }] }, { id: "none", instructions: [] }] }],
  },
  // 306183 Aragorn. Action: no cost; a Title with a printed cost of 1 attached to him, any player's, is readied.
  {
    id: "306183:action:1",
    cardCode: "306183",
    lines: ["306183:A:3"],
    timing: "action",
    limit: "oncePerRound",
    condition: { kind: "canPick", pick: EXHAUSTED_TITLE },
    instructions: [{ verb: "Pick", pick: EXHAUSTED_TITLE }, { verb: "Ready", target: "picked" }],
  },
  // 306184 A Fair Exchange. The discard is the cost: a unique card of the hand that shares a title with a card in play; the deck holds a unique card to find.
  {
    id: "306184:action:1",
    cardCode: "306184",
    lines: ["306184:A:1"],
    timing: "action",
    cost: { kind: "playEvent" },
    condition: {
      kind: "all",
      conditions: [
        { kind: "canPick", pick: { type: "card", control: "you", from: "hand", unique: true, sharesTitleInPlay: true, discarded: true, exchangePair: "hand" } },
      ],
    },
    instructions: [
      { verb: "Pick", pick: { type: "card", control: "you", from: "hand", unique: true, sharesTitleInPlay: true, exchangePair: "hand" } },
      { verb: "DiscardPicked" },
      { verb: "Pick", pick: { type: "card", control: "you", from: "deck", unique: true, differentTitle: true } },
      { verb: "MovePicked", to: "hand" },
      { verb: "ShuffleDeck" },
    ],
  },
  // 306185 Elessar: a Noble hero or any Aragorn; the host gains Gondor, and Noble when it is Aragorn.
  { id: "306185:constant:1", cardCode: "306185", lines: ["306185:A:1"], timing: "constant", instructions: [{ verb: "AttachesTo", hosts: hostsOrAragorn("Noble") }, { verb: "GrantTrait", trait: "Gondor" }, { verb: "GrantTrait", trait: "Noble", when: HOST_IS_ARAGORN }] },
  // 306185 Elessar. Action: Elessar exhausts alone; an ally defending the attack that shares a Trait with the host readies (when exhausted) or gets +1 Defense for that attack.
  {
    id: "306185:action:1",
    cardCode: "306185",
    lines: ["306185:A:2"],
    timing: "action",
    cost: { kind: "exhaustSelf" },
    condition: { kind: "canPick", pick: sharing({ defending: true }) },
    instructions: [
      { verb: "Pick", pick: sharing({ defending: true }) },
      {
        verb: "Choose",
        who: "actor",
        options: [
          { id: "ready", requires: PICKED_EXHAUSTED, instructions: [{ verb: "Ready", target: "picked" }] },
          { id: "defense", instructions: [{ verb: "ModifyStat", stat: "defense", amount: 1, until: "endOfAttack", target: "picked" }] },
        ],
      },
    ],
  },
  // 306186 The Renewer: a Gondor hero or any Aragorn; the host gains Healer.
  { id: "306186:constant:1", cardCode: "306186", lines: ["306186:A:1"], timing: "constant", instructions: [{ verb: "AttachesTo", hosts: hostsOrAragorn("Gondor") }, { verb: "GrantTrait", trait: "Healer" }] },
  // 306186 The Renewer. Action: a questing ally that shares a Trait with the host readies and heals 1 (each part as far as it can be done) or gets +1 Willpower until the end of the phase.
  {
    id: "306186:action:1",
    cardCode: "306186",
    lines: ["306186:A:2"],
    timing: "action",
    cost: { kind: "exhaustSelf" },
    condition: { kind: "canPick", pick: sharing({ committed: true }) },
    instructions: [
      { verb: "Pick", pick: sharing({ committed: true }) },
      {
        verb: "Choose",
        who: "actor",
        options: [
          { id: "readyHeal", requires: { kind: "any", conditions: [PICKED_EXHAUSTED, PICKED_DAMAGED] }, instructions: [{ verb: "Ready", target: "picked" }, { verb: "Heal", amount: 1, target: "picked" }] },
          { id: "willpower", instructions: [{ verb: "ModifyStat", stat: "willpower", amount: 1, until: "endOfPhase", target: "picked" }] },
        ],
      },
    ],
  },
  // 306187 Elendilmir: Guarded (location), and the attachment goes on a hero once its guard is gone (306187:A:2, generated).
  { id: "306187:constant:2", cardCode: "306187", lines: ["306187:A:1"], timing: "constant", instructions: [{ verb: "Guarded", types: ["location"] }] },
  { id: "306187:triggered:1", cardCode: "306187", lines: ["306187:A:1"], timing: "triggered", trigger: "unguarded", instructions: [{ verb: "PutIntoPlay", card: "self", unguarded: true }] },
  // 306187 Elendilmir: each "once per phase" and "once per round" in the host's text box reads "twice".
  { id: "306187:constant:3", cardCode: "306187", lines: ["306187:A:3"], timing: "constant", instructions: [{ verb: "ModifyStat", stat: "limitsDoubled", amount: 1, until: "whileSourceInPlay", target: "host" }] },
  // 306187 Elendilmir. Action, from the guard it waits on: any player exhausts a ready Aragorn they control, the guarding location is discarded, and then (only when it left play: rr.then) Elendilmir goes on Aragorn. It leaves its guard first, so the discard raises no unguarded event (families/eorl/chieftain/guard.ts).
  {
    id: "306187:action:1",
    cardCode: "306187",
    lines: ["306187:A:4"],
    timing: "action",
    fromGuard: true,
    anyPlayer: true,
    cost: { kind: "exhaustNamed", name: "Aragorn" },
    condition: { kind: "all", conditions: [{ kind: "canPick", pick: { ...ELENDILMIR_HOST, control: "you", state: "ready" } }, { kind: "canPick", pick: OWN_GUARD }] },
    instructions: [
      { verb: "Pick", pick: OWN_GUARD },
      { verb: "LeaveGuard" },
      { verb: "Discard", target: { kind: "picked" } },
      { verb: "PutIntoPlay", card: "self", host: ELENDILMIR_HOST, unguarded: true, when: { kind: "not", condition: { kind: "matches", card: "picked", inPlay: true } } },
    ],
  },
  // 306188 Estel: a Dúnedain hero or any Aragorn; the host gains Noldor.
  { id: "306188:constant:1", cardCode: "306188", lines: ["306188:A:1"], timing: "constant", instructions: [{ verb: "AttachesTo", hosts: hostsOrAragorn("Dúnedain") }, { verb: "GrantTrait", trait: "Noldor" }] },
  // 306188 Estel. Action: exhaust Estel and discard 1 card from the hand (the cost); X is the number of Traits of the host as the search resolves; a card of the top X is added to the hand, and the deck is shuffled.
  {
    id: "306188:action:1",
    cardCode: "306188",
    lines: ["306188:A:2"],
    timing: "action",
    cost: { kind: "exhaustSelf" },
    condition: { kind: "all", conditions: [{ kind: "canPick", pick: { type: "card", control: "you", from: "hand", discarded: true } }, { kind: "count", pick: ANY_DECK_CARD, min: 1 }] },
    instructions: [
      { verb: "DiscardFromHand", amount: 1 },
      { verb: "Pick", pick: { type: "card", control: "you", from: "deck", topTraits: true } },
      { verb: "MovePicked", to: "hand" },
      { verb: "ShuffleDeck" },
    ],
  },
  // 306189 Chieftain of the North: a Ranger hero or any Aragorn; the host gains Warrior.
  { id: "306189:constant:1", cardCode: "306189", lines: ["306189:A:1"], timing: "constant", instructions: [{ verb: "AttachesTo", hosts: hostsOrAragorn("Ranger") }, { verb: "GrantTrait", trait: "Warrior" }] },
  // 306189 Chieftain of the North. Action: an attacking ally that shares a Trait with the host readies (when exhausted) or gets +1 Attack for that attack.
  {
    id: "306189:action:1",
    cardCode: "306189",
    lines: ["306189:A:2"],
    timing: "action",
    cost: { kind: "exhaustSelf" },
    condition: { kind: "canPick", pick: sharing({ attacking: true }) },
    instructions: [
      { verb: "Pick", pick: sharing({ attacking: true }) },
      {
        verb: "Choose",
        who: "actor",
        options: [
          { id: "ready", requires: PICKED_EXHAUSTED, instructions: [{ verb: "Ready", target: "picked" }] },
          { id: "attack", instructions: [{ verb: "ModifyStat", stat: "attack", amount: 1, until: "endOfAttack", target: "picked" }] },
        ],
      },
    ],
  },
  // 306190 Grey Companion: as part of the cost of playing it from the hand (a play from any other zone gets no reduction), any number of ready Title attachments the player controls exhaust, each 1 less (rr.initiating-abilities-playing-cards; families/costs/play.ts).
  { id: "306190:response:1", cardCode: "306190", lines: ["306190:A:2"], timing: "response", trigger: "paying", instructions: [{ verb: "ExhaustToReduce", pick: READY_TITLE, when: { kind: "sourceIn", zone: "hand" } }] },
  // 306191 Andúril: a hero with 4 or more Traits (the ones it gains counting), checked as it enters play.
  { id: "306191:constant:1", cardCode: "306191", lines: ["306191:A:1"], timing: "constant", instructions: [{ verb: "AttachesTo", hosts: [{ type: "hero", control: "any", minTraits: 4 }] }] },
  // 306191 Andúril: Restricted is the keyword; Aragorn gains a Leadership icon.
  { id: "306191:constant:2", cardCode: "306191", lines: ["306191:A:2"], timing: "constant", instructions: [{ verb: "GrantIcon", sphere: "leadership", when: HOST_IS_ARAGORN }] },
  {
    id: "306191:constant:3",
    cardCode: "306191",
    lines: ["306191:A:3"],
    timing: "constant",
    instructions: (["willpower", "attack", "defense"] as const).map((stat) => ({ verb: "ModifyStat" as const, stat, amount: 1, until: "whileSourceInPlay" as const, target: "host" as const })),
  },
];

export const REPLACES: readonly string[] = [];
