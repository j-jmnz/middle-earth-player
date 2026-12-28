import type { Effect, Instruction, PickSpec } from "../../../catalog/boundary.ts";

// Records for the SNiB (Strange News in Bree, ALeP) player cards (data/cards/SNiB.json): the Istari heroes, the allies, the Spell events, the Staff attachments and the Turncoat. The mechanics only this pack prints (turncoat, attribute tokens, the Staff options of
// Rods of the Five, the threat a failed quest raises) are in src/catalog/families/fellsummer.ts; side B of Rods of the Five (308011) is in families/player-objectives.ts.
const ISTARI_HERO = { type: "hero", control: "you", trait: "Istari" } as const;
const READY_ISTARI_HERO = { ...ISTARI_HERO, state: "ready" } as const;
// "ready an Istari hero" does not say "you control": any player's.
const EXHAUSTED_ISTARI_HERO = { type: "hero", control: "any", trait: "Istari", state: "exhausted" } as const;
const ISTARI_CHARACTER = { type: "character", control: "you", trait: "Istari" } as const;
const PLAYER_SIDE_QUEST = { type: "card", control: "any", cardType: "player-side-quest" } as const;
const EXACTLY_TWO_HEROES = { kind: "count", pick: { type: "hero", control: "you" }, min: 2, max: 2 } as const;
const BLUE_STAFF: Instruction = { verb: "Choose", who: "actor", options: [{ id: "attach", instructions: [{ verb: "AttachFromCollection", name: "Blue Staff" }] }, { id: "none", instructions: [] }] };
const EASTERLING_ALLY = { type: "ally", control: "any", trait: "Easterling" } as const;
const TOP_TEN = { type: "card", control: "you", from: "deck", top: 10 } as const;

// One option of the Staff search "a side quest or Spell card": the picks are two, as a pick filter cannot or a card type with a trait.
const searchOption = (id: string, pick: PickSpec) => ({ id, requires: { kind: "canPick" as const, pick }, instructions: [{ verb: "Pick" as const, pick }, { verb: "MovePicked" as const, to: "hand" as const }] });

export const RECORDS: readonly Effect[] = [
  // 308001 Alatar. "While you control exactly 2 heroes, Alatar gains a Tactics icon and: Response: At the end of setup ...": the icon is a constant; the Response is a Setup record that resolves with the hero Setup lines (docs/scenarios/alep-player-cards.md, Strange News in Bree).
  { id: "308001:constant:1", cardCode: "308001", lines: ["308001:A:1"], timing: "constant", condition: EXACTLY_TWO_HEROES, instructions: [{ verb: "ModifyStat", stat: "tacticsIcon", amount: 1, until: "whileSourceInPlay", target: "self" }] },
  { id: "308001:setup:1", cardCode: "308001", lines: ["308001:A:1"], timing: "setup", condition: EXACTLY_TWO_HEROES, instructions: [BLUE_STAFF] },
  { id: "308001:action:1", cardCode: "308001", lines: ["308001:A:2"], timing: "action", limit: "twicePerRound", condition: { kind: "all", conditions: [{ kind: "canPick", pick: READY_ISTARI_HERO }, { kind: "canPick", pick: PLAYER_SIDE_QUEST }] }, instructions: [{ verb: "Pick", pick: READY_ISTARI_HERO }, { verb: "Exhaust", target: { kind: "picked" } }, { verb: "Pick", pick: PLAYER_SIDE_QUEST }, { verb: "PlaceProgressOn", amount: 2, target: "picked" }] },
  // 308002 Pallando.
  { id: "308002:constant:1", cardCode: "308002", lines: ["308002:A:1"], timing: "constant", condition: EXACTLY_TWO_HEROES, instructions: [{ verb: "ModifyStat", stat: "loreIcon", amount: 1, until: "whileSourceInPlay", target: "self" }] },
  { id: "308002:setup:1", cardCode: "308002", lines: ["308002:A:1"], timing: "setup", condition: EXACTLY_TWO_HEROES, instructions: [BLUE_STAFF] },
  { id: "308002:response:1", cardCode: "308002", lines: ["308002:A:2"], timing: "response", trigger: "eventResolved", eventSeat: "you", subject: { type: "card", control: "you", cardType: "event", trait: "Spell" }, limit: "oncePerRound", condition: { kind: "canPick", pick: EXHAUSTED_ISTARI_HERO }, instructions: [{ verb: "Pick", pick: EXHAUSTED_ISTARI_HERO }, { verb: "Ready", target: "picked" }] },
  // 308003 Luin Cultist.
  { id: "308003:action:1", cardCode: "308003", lines: ["308003:A:1"], timing: "action", cost: { kind: "exhaustSelf" }, instructions: [{ verb: "ReduceNextCost", pick: { type: "card", control: "you", trait: "Spell" }, amount: 1, until: "endOfRound", fromHand: true }] },
  { id: "308003:action:2", cardCode: "308003", lines: ["308003:A:2"], timing: "action", cost: { kind: "exhaustSelf" }, condition: { kind: "canPick", pick: { type: "card", control: "you", from: "discard", trait: "Spell" } }, instructions: [{ verb: "Pick", pick: { type: "card", control: "you", from: "discard", trait: "Spell" } }, { verb: "PutOnDeck", position: "shuffle", target: "picked" }] },
  // 308004 Variag Recluse: with 2 or more quest points left on the main quest card; the progress goes to the main quest card bypassing the active location (AddStageProgress), or as progress on the main quest goes while it is the current quest (the active location first).
  { id: "308004:action:1", cardCode: "308004", lines: ["308004:A:1"], timing: "action", cost: { kind: "exhaustSelf" }, condition: { kind: "fellMainQuestLeft", min: 2 }, instructions: [{ verb: "Choose", who: "actor", options: [{ id: "bypass", instructions: [{ verb: "AddStageProgress", amount: 1 }] }, { id: "current", instructions: [{ verb: "QuestProgress", amount: 1, main: true }] }] }] },
  // 308005 Chariot Racer.
  { id: "308005:constant:1", cardCode: "308005", lines: ["308005:A:1"], timing: "constant", instructions: [{ verb: "AttributeTokenCap", max: 2 }] },
  { id: "308005:action:1", cardCode: "308005", lines: ["308005:A:2"], timing: "action", cost: { kind: "exhaustSelf" }, condition: { kind: "any", conditions: (["willpower", "attack", "defense"] as const).map((stat) => ({ kind: "fellAttributeRoom" as const, stat })) }, instructions: [{ verb: "Choose", who: "actor", options: (["willpower", "attack", "defense"] as const).map((stat) => ({ id: stat, requires: { kind: "fellAttributeRoom", stat } as const, instructions: [{ verb: "PlaceAttributeToken", stat } as const] })) }] },
  // 308006 East-helper.
  { id: "308006:action:1", cardCode: "308006", lines: ["308006:A:1"], timing: "action", condition: { kind: "canPick", pick: READY_ISTARI_HERO }, instructions: [{ verb: "Pick", pick: READY_ISTARI_HERO }, { verb: "Exhaust", target: { kind: "picked" } }, { verb: "Choose", who: "actor", options: [
    { id: "heal", requires: { kind: "canPick", pick: { type: "character", control: "any", trait: "Easterling", damaged: true } }, instructions: [{ verb: "HealAmong", amount: 5, exact: true, pick: { type: "character", control: "any", trait: "Easterling" } }] },
    { id: "ready", requires: { kind: "canPick", pick: { ...EASTERLING_ALLY, state: "exhausted" } }, instructions: [{ verb: "Each", pick: { ...EASTERLING_ALLY, state: "exhausted" }, upTo: 3, instructions: [{ verb: "Ready", target: "picked" }] }] },
    { id: "cost", instructions: [{ verb: "ReduceNextCost", pick: { type: "card", control: "you", cardType: "ally", trait: "Easterling" }, amount: 3, until: "endOfPhase" }] },
  ] }] },
  // 308007 Blue Staff. Its Action is one Choose: Rods of the Five resolves two of its options (ResolveStaffOptions), so the options stay in this one record.
  { id: "308007:constant:1", cardCode: "308007", lines: ["308007:A:1"], timing: "constant", instructions: [{ verb: "AttachesTo", host: { kind: "hero" }, hosts: [{ type: "hero", control: "any", names: ["Alatar", "Pallando"] }], limitPerHost: true }] },
  { id: "308007:action:1", cardCode: "308007", lines: ["308007:A:2"], timing: "action", cost: { kind: "exhaustSelf" }, instructions: [{ verb: "Choose", who: "actor", options: [
    { id: "search", instructions: [{ verb: "Choose", who: "actor", options: [searchOption("sideQuest", { ...TOP_TEN, cardType: "player-side-quest" }), searchOption("spell", { ...TOP_TEN, trait: "Spell" }), { id: "none", instructions: [] }] }, { verb: "ShuffleDeck" }] },
    { id: "threat", instructions: [{ verb: "ReduceQuestThreat", amount: 3, until: "endOfRound" }] },
    { id: "resource", instructions: [{ verb: "AddResources", amount: 1, to: "host" }] },
  ] }] },
  // 308008 Emissary of the East.
  { id: "308008:constant:1", cardCode: "308008", lines: ["308008:A:1"], timing: "constant", instructions: [{ verb: "AttachesTo", host: { kind: "hero" } }, { verb: "ReduceQuestThreat", amount: { count: { type: "character", control: "you", traits: ["Easterling", "Harad"], committed: false } } }] },
  { id: "308008:response:1", cardCode: "308008", lines: ["308008:A:2"], timing: "response", trigger: "exhausted", subject: { type: "character", control: "any", traits: ["Easterling", "Harad"] }, condition: { kind: "byPlayerCard" }, instructions: [{ verb: "QuestProgress", amount: 1 }] },
  // 308009 You Cannot Pass!
  { id: "308009:action:1", cardCode: "308009", lines: ["308009:A:1"], timing: "action", condition: { kind: "all", conditions: [{ kind: "resources", min: 1 }, { kind: "canPick", pick: ISTARI_CHARACTER }] }, instructions: [{ verb: "SpendResources", amount: 1 }, { verb: "Pick", pick: ISTARI_CHARACTER }, { verb: "ModifyStat", stat: "defense", amount: 3, until: "endOfPhase", target: "picked" }, { verb: "Choose", who: "actor", options: [{ id: "top", requires: { kind: "thenResolves" }, instructions: [{ verb: "PutOnDeck", position: "top", target: "self" }] }, { id: "discard", instructions: [] }] }] },
  { id: "308009:response:1", cardCode: "308009", lines: ["308009:A:2"], timing: "response", trigger: "discardedFromDeck", subject: "self", condition: { kind: "canPick", pick: ISTARI_CHARACTER }, instructions: [{ verb: "Pick", pick: ISTARI_CHARACTER }, { verb: "ModifyStat", stat: "attack", amount: 6, until: "endOfPhase", target: "picked" }] },
  // 308010 Word of Persuasion: X is the printed enemy's highest printed attribute, chosen as the cost is paid (highestPrintedX); the event attaches itself to the enemy and stays as an attachment (Determination, 10172).
  { id: "308010:constant:1", cardCode: "308010", lines: ["308010:A:1"], timing: "constant", instructions: [{ verb: "CountsAs", cardType: "attachment" }, { verb: "GrantTurncoat" }, { verb: "LimitPerTrait", trait: "Istari" }] },
  { id: "308010:action:1", cardCode: "308010", lines: ["308010:A:2"], timing: "action", condition: { kind: "all", conditions: [{ kind: "phase", is: "Planning" }, { kind: "sourceIn", zone: "hand" }, { kind: "canPick", pick: { ...ISTARI_CHARACTER, state: "ready" } }, { kind: "canPick", pick: { type: "enemy", control: "any", engaged: "you", highestPrintedX: true } }] }, instructions: [{ verb: "Pick", pick: { ...ISTARI_CHARACTER, state: "ready" } }, { verb: "Exhaust", target: { kind: "picked" } }, { verb: "Pick", pick: { type: "enemy", control: "any", engaged: "you", highestPrintedX: true } }, { verb: "AttachSelfToPicked" }] },
];

export const REPLACES: readonly string[] = [];
