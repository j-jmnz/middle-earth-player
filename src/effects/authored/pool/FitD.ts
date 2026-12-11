import type { Effect, PickSpec } from "../../../catalog/boundary.ts";

// Records for the FitD (Fangs in the Dark, ALeP) player cards (data/cards/FitD.json, 309037 to 309050): Castellan Wilhelm, Saruman, the Oathbreaker allies, the Ring Wall Sentry and Edrik, Army of the Dead, Lord of Isengard, the Ring Walls, The White,
// Fulfil Your Oath and side B of the Tower of Orthanc (that one is in families/player-objectives.ts). The mechanics only this pack prints are in src/catalog/families/fellsummer.ts; docs/scenarios/alep-player-cards.md, Fangs in the Dark, holds the readings.
const DOOM = { verb: "Doomed", amount: 1 } as const;
const STAFF_ON_HOST: PickSpec = { type: "attachment", control: "you", trait: "Staff", attachedTo: "host", state: "ready" };
const CONDITION_ATTACHMENT: PickSpec = { type: "attachment", control: "any", trait: "Condition" };
const SARUMAN_ATTACHED_PALANTIR: PickSpec = { type: "attachment", control: "you", names: ["Palantir"], state: "exhausted", attachedTo: "host" };
const SEARCH_TOP: PickSpec = { type: "card", control: "you", from: "deck", top: 5, traits: ["Artifact", "Isengard"] };
const SEARCH_DECK: PickSpec = { type: "card", control: "you", from: "deck", traits: ["Artifact", "Isengard"] };

const searchOption = (id: string, pick: PickSpec, requires?: Effect["condition"]) => ({
  id,
  ...(requires ? { requires } : {}),
  instructions: [{ verb: "Pick" as const, pick }, { verb: "MovePicked" as const, to: "hand" as const }],
});

export const RECORDS: readonly Effect[] = [
  // 309037 Castellan Wilhelm. "Increase your threat elimination level by 2 for each ally you control with the word doomed in their text box": a flag the seat holds (eliminationRaise) while he is in play, the count read when the constants are rebuilt (alep.faq-309037).
  { id: "309037:constant:1", cardCode: "309037", lines: ["309037:A:1"], timing: "constant", instructions: [{ verb: "ModifyStat", stat: "eliminationRaise", amount: { count: { type: "ally", control: "you", doomedWord: true }, times: 2 }, until: "whileSourceInPlay", target: "actorSeat" }] },
  // 309042 Ring Wall Sentry.
  { id: "309042:action:1", cardCode: "309042", lines: ["309042:A:1"], timing: "action", limit: "oncePerPhase", condition: { kind: "phase", is: "Combat" }, instructions: [DOOM, { verb: "ModifyStat", stat: "sentinel", amount: 1, until: "endOfPhase", holders: { type: "ally", control: "any", names: ["Ring Wall Sentry"] } }] },
  { id: "309042:response:1", cardCode: "309042", lines: ["309042:A:2"], timing: "response", trigger: "defended", subject: "self", limit: "oncePerPhase", instructions: [{ verb: "Ready", target: "self" }] },
  // 309043 Edrik Ravenhelm: X is the tens digit of the threat when the ability resolves.
  { id: "309043:action:1", cardCode: "309043", lines: ["309043:A:1"], timing: "action", limit: "oncePerPhase", instructions: [DOOM, { verb: "Each", pick: { type: "character", control: "any", trait: "Isengard" }, upTo: { threat: "tens" }, instructions: [{ verb: "ModifyStat", stat: "attack", amount: 1, until: "endOfPhase", target: "picked" }] }] },
  // 309045 Lord of Isengard: "Saruman" is a name; "Palantir" is the card title of 06090.
  { id: "309045:constant:1", cardCode: "309045", lines: ["309045:A:1"], timing: "constant", instructions: [{ verb: "AttachesTo", host: { kind: "hero", name: "Saruman" } }, { verb: "GrantTrait", trait: "Noble" }] },
  { id: "309045:action:1", cardCode: "309045", lines: ["309045:A:2"], timing: "action", cost: { kind: "exhaustSelf" }, instructions: [{ verb: "Choose", who: "actor", options: [
    searchOption("deck", SEARCH_DECK, { kind: "canPick", pick: SARUMAN_ATTACHED_PALANTIR }),
    searchOption("top", SEARCH_TOP),
    { id: "none", instructions: [] },
  ] }, { verb: "ShuffleDeck" }] },
  // 309048 The White: Doomed 1 is the keyword; the discard bar is both flags a card effect is told apart by.
  { id: "309048:constant:1", cardCode: "309048", lines: ["309048:A:1"], timing: "constant", instructions: [{ verb: "DeckLimit", copies: 1 }] },
  { id: "309048:constant:2", cardCode: "309048", lines: ["309048:A:2"], timing: "constant", instructions: [{ verb: "AttachesTo", host: { kind: "character" }, hosts: [{ type: "character", control: "any", trait: "Istari" }] }, { verb: "ModifyStat", stat: "cannotBeDiscardedByEncounter", amount: 1, until: "whileSourceInPlay", target: "host" }, { verb: "ModifyStat", stat: "cannotBeDiscardedByPlayer", amount: 1, until: "whileSourceInPlay", target: "host" }] },
  { id: "309048:action:1", cardCode: "309048", lines: ["309048:A:3"], timing: "action", condition: { kind: "all", conditions: [{ kind: "canPick", pick: STAFF_ON_HOST }, { kind: "canPick", pick: CONDITION_ATTACHMENT }] }, instructions: [{ verb: "Pick", pick: STAFF_ON_HOST }, { verb: "Exhaust", target: { kind: "picked" } }, { verb: "Pick", pick: CONDITION_ATTACHMENT }, { verb: "Discard", target: { kind: "picked" } }] },
];

export const REPLACES: readonly string[] = [];
