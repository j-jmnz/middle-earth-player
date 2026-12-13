import type { Effect, Instruction } from "../../../catalog/boundary.ts";

// The eight locations of The Nine are Abroad (501035 to 501042). Readings: docs/scenarios/alep-standalone-scenarios/the-nine-are-abroad.md (Readings). The first line of each is a Forced effect after the card enters play
// (it is placed by it, alep.faq-the-nine-are-abroad-revealing); the last prints "investigates rumors" after the location is explored, which resolves once the location has left play (rr.explored). Easy Mode: before that, each player may ready a character (alep.modes-the-nine-are-abroad).
const BLUE_MOUNTAINS = "501001";
const RHOVANION = "501003";
const MIRKWOOD = "501006";
const ROHAN = "501008";
const THE_OUTLANDS = "501009";
const STAGE_ONE = { kind: "stageIsCurrent", code: "501011" } as const;
const EACH_PLAYER = (instructions: Extract<Instruction, { verb: "ForEachPlayer" }>["instructions"]): Instruction => ({ verb: "ForEachPlayer", order: "firstFirst", instructions });
const entered = (code: string, instructions: Instruction[]): Effect => ({ id: `${code}:forced:1`, cardCode: code, lines: [`${code}:A:1`], timing: "forced", trigger: "addedToStaging", subject: "self", instructions });
// Easy Mode (alep.modes-the-nine-are-abroad): after a location is explored, before its Forced effect, each player may ready a character.
const EASY_READY: Instruction = { verb: "ForEachPlayer", order: "firstFirst", instructions: [{ verb: "Choose", who: "actor", options: [{ id: "ready", requires: { kind: "all", conditions: [{ kind: "mapEasy" }, { kind: "canPick", pick: { type: "character", control: "you", state: "exhausted" } }] }, instructions: [{ verb: "Pick", pick: { type: "character", control: "you", state: "exhausted" } }, { verb: "Ready", target: "picked" }] }, { id: "skip", instructions: [] }] }] };
const explored = (code: string, line: string, instructions: Instruction[]): Effect => ({ id: `${code}:forced:2`, cardCode: code, lines: [line], timing: "forced", trigger: "leftPlay", subject: "self", condition: { kind: "subjectExplored" }, instructions: [EASY_READY, ...instructions] });
const INVESTIGATE: Instruction = { verb: "InvestigateRumors" };
// "The first player ...": a leave-play event names no player, so the first player is the actor of what follows.
const AS_FIRST_PLAYER: Instruction[] = [{ verb: "Pick", pick: { type: "player", control: "any", who: "firstPlayer" } }, { verb: "SwitchActor", to: "picked" }];
const onRegion = (where: { code: string } | { trait: string }): Instruction => ({ verb: "PlaceOnRegion", where });

export const LOCATION_RECORDS: readonly Effect[] = [
  // 501035 Gladden Fields. A:1 it lies on Mirkwood; each player raises their threat by 2. A:2 explored: with the players on stage 1, a token goes on Mirkwood; the group investigates rumors.
  entered("501035", [onRegion({ code: MIRKWOOD }), { verb: "RaiseThreat", amount: 2, who: "eachSeat" }]),
  explored("501035", "501035:A:2", [{ verb: "PlaceRegionTokens", amount: 1, where: { code: MIRKWOOD }, when: STAGE_ONE }, INVESTIGATE]),

  // 501036 Icebay of Forochel. A:1 it lies on The Blue Mountains; the first player discards the highest cost attachment they control. A:2 explored: each player's threat falls by 5; investigate.
  entered("501036", [onRegion({ code: BLUE_MOUNTAINS }), { verb: "Pick", pick: { type: "attachment", control: "you", who: "firstPlayer", highestCost: true } }, { verb: "Discard", target: { kind: "picked" } }]),
  explored("501036", "501036:A:2", [{ verb: "LowerThreat", amount: 5, who: "eachSeat" }, INVESTIGATE]),

  // 501037 The Carrock. A:1 it lies on Rhovanion; each player exhausts 1 non-Creature character they control. A:2 explored: the group may move to any other region; investigate.
  entered("501037", [onRegion({ code: RHOVANION }), EACH_PLAYER([{ verb: "Pick", pick: { type: "character", control: "you", state: "ready", notTraits: ["Creature"] } }, { verb: "Exhaust", target: { kind: "picked" } }])]),
  explored("501037", "501037:A:2", [{ verb: "MoveCurrentRegion", to: "any" }, INVESTIGATE]),

  // 501038 Old Púkel Land. A:1 it lies on The Outlands; each hero in play loses 1 resource. A:2 explored: 6 progress for each player go on the main quest (the active location takes none); investigate.
  entered("501038", [onRegion({ code: THE_OUTLANDS }), { verb: "Each", pick: { type: "hero", control: "any" }, instructions: [{ verb: "DiscardResources", amount: 1, target: "picked" }] }]),
  explored("501038", "501038:A:2", [{ verb: "MainQuestProgress", amount: { players: true, times: 6 } }, INVESTIGATE]),

  // 501039 Paths of the Dead. A:1 it lies on Rohan; for each non-Noble hero its controller exhausts it or deals it 1 damage. A:2 explored: 2 damage to each enemy engaged with the players; investigate.
  entered("501039", [
    onRegion({ code: ROHAN }),
    EACH_PLAYER([{ verb: "Each", pick: { type: "hero", control: "you", notTraits: ["Noble"] }, instructions: [{ verb: "Choose", who: "actor", options: [{ id: "exhaust", instructions: [{ verb: "Exhaust", target: { kind: "picked" } }] }, { id: "damage", instructions: [{ verb: "DamageCard", amount: 1, target: "picked" }] }] }] }]),
  ]),
  explored("501039", "501039:A:2", [...AS_FIRST_PLAYER, { verb: "DamageEach", amount: 2, pick: { type: "enemy", control: "any", engaged: "you" } }, { verb: "DamageEach", amount: 2, pick: { type: "enemy", control: "any", engaged: "other", notTraits: ["Nazgûl"] } }, INVESTIGATE]),

  // 501040 The Anduin River, 501041 Shores of Belegaer and 501042 Old North-South Road. A:1 each lies on a River, Coastland or Road region without a copy of it (the first player chooses). A:2 explored: the first player shuffles up to 2 cards from their discard pile into their deck;
  // lowers their threat by 2; discards the top 2 cards of their deck and may add 1 of them to their hand. Then the group investigates rumors (the errata makes 501040 "investigates", alep.errata.501040).
  entered("501040", [onRegion({ trait: "River" })]),
  explored("501040", "501040:A:2", [{ verb: "Each", pick: { type: "card", control: "you", who: "firstPlayer", from: "discard" }, upTo: 2, instructions: [{ verb: "PutOnDeck", position: "shuffle", target: "picked" }] }, INVESTIGATE]),
  entered("501041", [onRegion({ trait: "Coastland" })]),
  explored("501041", "501041:A:2", [...AS_FIRST_PLAYER, { verb: "LowerThreat", amount: 2, who: "actor" }, INVESTIGATE]),
  entered("501042", [onRegion({ trait: "Road" })]),
  explored("501042", "501042:A:2", [...AS_FIRST_PLAYER, { verb: "DiscardFromDeck", amount: 2 }, { verb: "Each", pick: { type: "card", control: "you", from: "discard", looked: true }, upTo: 1, instructions: [{ verb: "TakeIntoHand", card: "picked" }] }, { ...INVESTIGATE, when: { kind: "thenResolves" } }]),
];
