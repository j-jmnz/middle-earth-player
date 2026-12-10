import type { Condition, Effect, Instruction, PickSpec } from "../../../catalog/boundary.ts";

// The twelve caves 304130 to 304141 (docs/scenarios/oaths-of-the-rohirrim/the-glittering-caves.md, The twelve caves). Rules: alep.cave, alep.search-this-cave, alep.caves-movement, rr.cost, rr.forced (data/rules/entries.json).
// Each cave has a Forced effect heard after a player moves to it (`movedToCave`, the player is the event's seat) or a constant, and a Travel Action that searches it: the phase is Travel, the actor's token is on the cave and the cave holds a clue.
type Atom = Exclude<Condition, { kind: "all" | "any" | "not" }>;
type Stat = Extract<Instruction, { verb: "ModifyStat" }>["stat"];
const SEARCH = [{ verb: "SearchThisCave" as const }];
const CAN_SEARCH: Atom[] = [{ kind: "phase", is: "Travel" }, { kind: "cave", where: "atSource" }, { kind: "cave", where: "canSearch" }];
const HOLD = "whileSourceInPlay";
const held = (name: Stat, holders: PickSpec): Instruction => ({ verb: "ModifyStat", stat: name, amount: 1, until: HOLD, holders });
const CHARACTER_HERE: PickSpec = { type: "character", control: "any", atCave: true };

function forced(code: string, line: string, instructions: Instruction[], condition?: Condition): Effect {
  return { id: `${code}:forced:1`, cardCode: code, lines: [`${code}:A:${line}`], timing: "forced", trigger: "movedToCave", subject: "self", ...(condition ? { condition } : {}), instructions };
}
function travel(code: string, line: string, instructions: Instruction[], extra: readonly Atom[] = [], cost?: Effect["cost"]): Effect {
  return { id: `${code}:action:1`, cardCode: code, lines: [`${code}:A:${line}`], timing: "action", condition: { kind: "all", conditions: [...CAN_SEARCH, ...extra] }, ...(cost ? { cost } : {}), instructions: [...instructions, ...SEARCH] };
}

export const CAVE_RECORDS: readonly Effect[] = [
  // Fork: after the move, cards are discarded from the encounter deck until an enemy is discarded, which engages the player; the Travel Action discards the ally or attachment with the highest printed cost.
  forced("304130", "1", [{ verb: "DiscardUntilEngage" }]),
  travel("304130", "2", [{ verb: "DiscardCostly", which: "highest" }], [{ kind: "cave", where: "hasCostly" }]),
  // Dead End: the player at the cave cannot draw and their heroes cannot gain resources (the flags are read per seat while the cave holds the token, eorl/caves/condition.ts); the Travel Action removes every event of their hand and discard pile from the game.
  { id: "304131:constant:1", cardCode: "304131", lines: ["304131:A:1"], timing: "constant", instructions: [held("cannotDraw", { type: "player", control: "any", atCave: true }), held("cannotGainResources", { type: "hero", control: "any", atCave: true })] },
  travel("304131", "2", [{ verb: "RemoveEventsFromGame" }]),
  // Tunnel: characters are discarded until 6 or fewer remain; the Travel Action exhausts each ready character.
  forced("304132", "1", [{ verb: "DiscardCharactersUntil", max: 6 }]),
  travel("304132", "2", [{ verb: "ExhaustCharacters", amount: 99 }], [{ kind: "count", pick: { type: "character", control: "you", state: "ready" }, min: 1 }]),
  // Jewelled Cavern: the cards the player plays cost 1 more matching resource (a discount of -1 on the cost rules); the Travel Action discards all resources of each of their heroes.
  { id: "304133:constant:1", cardCode: "304133", lines: ["304133:A:1"], timing: "constant", instructions: [{ verb: "IncreaseCost", amount: 1, pick: { type: "card", control: "any", atCave: true } }] },
  travel("304133", "2", [{ verb: "Each", pick: { type: "hero", control: "you" }, instructions: [{ verb: "DiscardResources", all: true, target: "picked" }] }]),
  // Vast Cave: the characters at the cave cannot be readied by player card effects; the Travel Action removes 8 progress from the cave.
  { id: "304134:constant:1", cardCode: "304134", lines: ["304134:A:1"], timing: "constant", instructions: [held("cannotReadyByPlayerCard", CHARACTER_HERE)] },
  { ...travel("304134", "2", [{ verb: "RemoveProgressFromCave", amount: 8 }], [{ kind: "cave", where: "progressHere", atLeast: 8 }]) },
  // Crossroads: threat rises by 3 after the move, and by 3 to search.
  forced("304135", "1", [{ verb: "RaiseThreat", amount: 3 }]),
  travel("304135", "2", [{ verb: "RaiseThreat", amount: 3 }]),
  // Dark Pit: characters there get -1 Attack and -1 Defense and are removed from the game when they leave play; the Travel Action reveals an encounter card.
  { id: "304136:constant:1", cardCode: "304136", lines: ["304136:A:1"], timing: "constant", instructions: [{ verb: "ModifyStat", stat: "attack", amount: -1, until: HOLD, holders: CHARACTER_HERE }, { verb: "ModifyStat", stat: "defense", amount: -1, until: HOLD, holders: CHARACTER_HERE }, held("removedWhenLeavesPlay", CHARACTER_HERE)] },
  travel("304136", "2", [{ verb: "RevealEncounter", who: "actor" }], [{ kind: "encounterDeckHas", min: 1 }]),
  // Locked Door: after the move 2 characters exhaust; the Travel Action names a type and sphere and discards a card at random: a match searches the cave.
  forced("304137", "1", [{ verb: "ExhaustCharacters", amount: 2 }]),
  { id: "304137:action:1", cardCode: "304137", lines: ["304137:A:2"], timing: "action", condition: { kind: "all", conditions: [...CAN_SEARCH, { kind: "handHasCard" }] }, instructions: [{ verb: "NameAndDiscardMatch" }] },
  // Secret Passage: a chosen treachery in the discard pile is revealed; the Travel Action removes 6 progress and then searches or moves up to 2 caves away.
  forced("304138", "1", [{ verb: "RevealChosenTreachery" }]),
  {
    id: "304138:action:1",
    cardCode: "304138",
    lines: ["304138:A:2"],
    timing: "action",
    condition: { kind: "all", conditions: [{ kind: "phase", is: "Travel" }, { kind: "cave", where: "atSource" }, { kind: "cave", where: "progressHere", atLeast: 6 }, { kind: "cave", where: "searchOrMove2" }] },
    instructions: [
      { verb: "RemoveProgressFromCave", amount: 6 },
      {
        verb: "Choose",
        who: "actor",
        options: [
          { id: "search", requires: { kind: "cave", where: "canSearch" }, instructions: [...SEARCH] },
          { id: "move", requires: { kind: "cave", where: "canMoveWithin2" }, instructions: [{ verb: "MovePlayerToken", to: "within2" }] },
        ],
      },
    ],
  },
  // Guarded Hall: enemies engaged with a player at the cave are dealt an additional shadow card when they attack; the Travel Action engages the topmost enemy of the encounter discard pile.
  { id: "304139:forced:1", cardCode: "304139", lines: ["304139:A:1"], timing: "forced", trigger: "attacks", subject: { type: "enemy", control: "any" }, condition: { kind: "all", conditions: [{ kind: "cave", where: "atSource" }, { kind: "cave", where: "attackerEngaged" }] }, instructions: [{ verb: "DealShadowTo", target: "attacker" }] },
  travel("304139", "2", [{ verb: "EngageDiscardedAndAttack", noAttack: true }], [{ kind: "encounterHas", piles: "discard", cardType: "enemy" }]),
  // Stairwell: attachments are discarded until no character has more than 2; the Travel Action discards 1 attachment from each character with one.
  forced("304140", "1", [{ verb: "DiscardAttachmentsUntil", max: 2 }]),
  travel("304140", "2", [{ verb: "DiscardOneAttachmentEach" }]),
  // Cave Opening: after the move an ally or attachment costing 2 or more is discarded; the Travel Action raises threat by 1 for each clue in play.
  forced("304141", "1", [{ verb: "DiscardCostly", which: "twoOrMore" }]),
  travel("304141", "2", [{ verb: "RaiseThreat", amount: { cluesInPlay: true } }]),
];
