import type { Effect, Instruction, PickSpec } from "../../../catalog/boundary.ts";

import { EACH_PLAYER, EACH_SEAT_RAISES, NO_CLUES, CLUE_HELD } from "./the-aldburg-plot-kit.ts";

// Rules: rr.objective-cards, rr.attachment-cards, rr.forced, rr.ready, rr.exhausted, rr.explored, rr.destroy, rr.guarded, rr.travel, rr.first-player, rr.modifiers, rr.shadow-effects (data/rules/entries.json).
// The eight double-sided cards 301018 to 301025 (docs/scenarios/oaths-of-the-rohirrim/the-aldburg-plot.md, Spreading Inferno, flips and Clues). Side A is a Suspicious objective, enemy or location; its last Forced line flips it over where it lies (the constant `flipsClue`, which the engine reads
// where it would explore the location or destroy the enemy: src/rules/families/eorl/clue-flip.ts). Side B is a Clue objective: its "If unattached, attach to the hero with the fewest Clue objectives attached" is the settle sweep of the family (clue-sweep.ts, held by the constant
// `attachesClue`; a Clue whose host left play lies in the staging area again, one a card effect discards goes to the encounter discard pile: families/objectives/claimed.ts), and its Forced "After attached hero readies" is a Forced effect of the trigger `readied` heard from the host.
const SELF = { target: "self" } as const;
const FLIPS: Instruction = { verb: "ModifyStat", stat: "flipsClue", amount: 1, until: "whileSourceInPlay", ...SELF };
const FLIPS_IN_PLACE = (code: string, line: string): Effect => ({ id: `${code}:constant:9`, cardCode: code, lines: [line], timing: "constant", instructions: [FLIPS] });
const ATTACHES = (code: string, line: string): Effect => ({ id: `${code}:constant:8`, cardCode: code, lines: [line], timing: "constant", instructions: [{ verb: "ModifyStat", stat: "attachesClue", amount: 1, until: "whileSourceInPlay", ...SELF }] });
// "Forced: After attached hero readies, <effect>": the host is the hero; "your" and "you" are its controller.
const readied = (code: string, line: string, instructions: readonly Instruction[], n = 1): Effect => ({ id: `${code}:forced:${n}`, cardCode: code, lines: [line], timing: "forced", trigger: "readied", subject: "host", instructions: instructions as never });

const READY_OTHER_CHARACTER: PickSpec = { type: "character", control: "you", state: "ready", notHost: true };
const NON_CLUE_ATTACHMENT_OF_HOST: PickSpec = { type: "attachment", control: "any", attachedTo: "host", clue: false };
const GUARD_LOCATION: PickSpec = { type: "location", control: "any", staging: true, linkedToSource: true };
const EACH_ARENA_PROGRESS: Instruction[] = [
  { verb: "RemoveProgressEach", amount: 2, pick: { type: "location", control: "any" } },
  { verb: "RemoveProgressFromQuest", amount: 2, each: true },
];

export const CLUE_CARDS: readonly Effect[] = [
  // 301018 Spreading Inferno. A:1 Guarded (location). A:2 at the beginning of each travel phase: the attached location is discarded, each player raises their threat by 1 and discards the ally they control with the lowest printed cost, then the Guarded keyword resolves again. A:3 when the attached
  // location is explored this card flips over. B:2 the hero's controller discards the top 4 cards of their deck.
  { id: "301018:whenRevealed:1", cardCode: "301018", lines: ["301018:A:1"], timing: "whenRevealed", instructions: [{ verb: "GuardObjective", types: ["location"] }] },
  {
    id: "301018:forced:1",
    cardCode: "301018",
    lines: ["301018:A:2"],
    timing: "forced",
    trigger: "beginningOfPhase",
    condition: { kind: "phase", is: "Travel" },
    instructions: [
      { verb: "Pick", pick: GUARD_LOCATION },
      { verb: "Discard", target: { kind: "picked" } },
      EACH_SEAT_RAISES(1),
      EACH_PLAYER([{ verb: "Pick", pick: { type: "ally", control: "you", printedCost: "lowest" } }, { verb: "DiscardPicked" }]),
      { verb: "GuardObjective", types: ["location"] },
    ],
  },
  { id: "301018:forced:2", cardCode: "301018", lines: ["301018:A:3"], timing: "forced", trigger: "leftPlay", subject: GUARD_LOCATION, condition: { kind: "subjectExplored" }, instructions: [{ verb: "FlipCard" }] },
  ATTACHES("301018", "301018:B:1"),
  readied("301018", "301018:B:2", [{ verb: "DiscardFromDeck", amount: 4 }], 3),

  // 301019 The Whisperer. A:1 at the end of the round it returns to the staging area, if able, and attacks the first player; the damage that attack would deal is instead a threat raise (the flag `phantom` for the attack, grey-company/phantom.ts). A:2 when defeated it flips over. B:1 When Revealed (the template). B:3 the hero takes 1 damage.
  { id: "301019:forced:1", cardCode: "301019", lines: ["301019:A:1"], timing: "forced", trigger: "endOfRound", instructions: [{ verb: "ReturnToStaging", target: { kind: "self" } }, { verb: "ModifyStat", stat: "phantom", amount: 1, until: "endOfAttack", target: "self" }, { verb: "AttackFirstPlayer" }] },
  FLIPS_IN_PLACE("301019", "301019:A:2"),
  { id: "301019:whenRevealed:1", cardCode: "301019", lines: ["301019:B:1"], timing: "whenRevealed", instructions: [{ verb: "AddSetAsideToStaging", code: "301016" }, { verb: "AddSetAsideToStaging", code: "301012" }] },
  ATTACHES("301019", "301019:B:2"),
  readied("301019", "301019:B:3", [{ verb: "DamageCard", amount: 1, target: "host" }], 2),

  // 301020 The Spy Master. A:1 dealt a shadow card with no shadow effect: 1 damage to the defender and another shadow card (twice an attack at most). A:2 flips when defeated. B:1 When Revealed. B:3 the hero's controller discards a non-Clue attachment from the hero.
  { id: "301020:forced:2", cardCode: "301020", lines: ["301020:A:1"], timing: "forced", trigger: "blankShadowRevealed", subject: "self", limit: "twicePerAttack", instructions: [{ verb: "DamageCard", amount: 1, target: "other" }, { verb: "DealShadow", additional: true }] },
  FLIPS_IN_PLACE("301020", "301020:A:2"),
  { id: "301020:whenRevealed:1", cardCode: "301020", lines: ["301020:B:1"], timing: "whenRevealed", instructions: [{ verb: "AddSetAsideToStaging", code: "301015" }, { verb: "AddSetAsideToStaging", code: "301013" }] },
  ATTACHES("301020", "301020:B:2"),
  readied("301020", "301020:B:3", [{ verb: "Pick", pick: NON_CLUE_ATTACHMENT_OF_HOST }, { verb: "DiscardPicked" }]),

  // 301021 Ossian. A:1 he takes at most X damage each round, X the Clues (none at 0). A:2 flips when defeated. B:2 the hero's controller discards a card at random from their hand.
  { id: "301021:constant:1", cardCode: "301021", lines: ["301021:A:1"], timing: "constant", instructions: [{ verb: "ModifyStat", stat: "damageCap", amount: { count: CLUE_HELD }, until: "whileSourceInPlay", ...SELF }] },
  { id: "301021:constant:2", cardCode: "301021", lines: ["301021:A:1"], timing: "constant", condition: NO_CLUES, instructions: [{ verb: "ModifyStat", stat: "cannotTakeDamage", amount: 1, until: "whileSourceInPlay", ...SELF }] },
  FLIPS_IN_PLACE("301021", "301021:A:2"),
  ATTACHES("301021", "301021:B:1"),
  readied("301021", "301021:B:2", [{ verb: "DiscardRandomFromHand", amount: 1 }]),

  // 301022 Garrison Barracks and 301023 The Horse's Tail. A:1 X is twice the Clues (the Threat). A:2 Travel: every set-aside Dunland (Garrison) enemy is shuffled into the encounter deck. A:3 flips when explored. B:1 When Revealed (the template). B:3 resources discarded (301022) or another character exhausted (301023).
  { id: "301022:constant:1", cardCode: "301022", lines: ["301022:A:1"], timing: "constant", instructions: [{ verb: "ModifyStat", stat: "threat", amount: { count: CLUE_HELD, times: 2 }, until: "whileSourceInPlay", ...SELF }] },
  { id: "301022:travel:1", cardCode: "301022", lines: ["301022:A:2"], timing: "travel", instructions: [{ verb: "ShuffleSetAsideIntoEncounterDeck", code: "301027", all: true }] },
  FLIPS_IN_PLACE("301022", "301022:A:3"),
  ATTACHES("301022", "301022:B:2"),
  readied("301022", "301022:B:3", [{ verb: "DiscardResources", all: true, target: "host" }]),
  { id: "301023:constant:1", cardCode: "301023", lines: ["301023:A:1"], timing: "constant", instructions: [{ verb: "ModifyStat", stat: "threat", amount: { count: CLUE_HELD, times: 2 }, until: "whileSourceInPlay", ...SELF }] },
  { id: "301023:travel:1", cardCode: "301023", lines: ["301023:A:2"], timing: "travel", instructions: [{ verb: "ShuffleSetAsideIntoEncounterDeck", code: "301026", all: true }] },
  FLIPS_IN_PLACE("301023", "301023:A:3"),
  ATTACHES("301023", "301023:B:2"),
  readied("301023", "301023:B:3", [{ verb: "Pick", pick: READY_OTHER_CHARACTER }, { verb: "Exhaust", target: { kind: "picked" } }]),

  // 301024 The Armoury. A:2 Travel: each player exhausts the ready character they control with the highest Defense. A:3 flips when explored. B:2 the hero's controller raises their threat by 1.
  { id: "301024:travel:1", cardCode: "301024", lines: ["301024:A:2"], timing: "travel", instructions: [EACH_PLAYER([{ verb: "Pick", pick: { type: "character", control: "you", state: "ready", mostStat: "defense" } }, { verb: "Exhaust", target: { kind: "picked" } }])] },
  FLIPS_IN_PLACE("301024", "301024:A:3"),
  ATTACHES("301024", "301024:B:1"),
  readied("301024", "301024:B:2", [{ verb: "RaiseThreat", amount: 1, who: "actor" }]),

  // 301025 Great Mead Hall. A:2 Travel: the players raise their threat by the enemies in the staging area. A:3 flips when explored. B:2 up to 2 progress are discarded from each location and quest card.
  { id: "301025:travel:1", cardCode: "301025", lines: ["301025:A:2"], timing: "travel", instructions: [{ verb: "RaiseThreat", amount: { count: { type: "enemy", control: "any", stagingOnly: true } }, who: "eachSeat" }] },
  FLIPS_IN_PLACE("301025", "301025:A:3"),
  ATTACHES("301025", "301025:B:1"),
  readied("301025", "301025:B:2", EACH_ARENA_PROGRESS),
];
