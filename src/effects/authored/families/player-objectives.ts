import type { Effect } from "../../../catalog/boundary.ts";

// Side A of the four Player Objectives of A Long-extended Party (alep.faq-player-objectives; docs/scenarios/alep-player-cards.md, Card types): each player in turn order may opt in, paying the cost the card prints, then the card is flipped. The
// card is put into play at the end of Setup (families/player-objectives/place.ts), so these Setup lines resolve after every other Setup effect. Side B lines are written with the packs that print them: they carry `anyPlayer`, and the family
// bars a player that did not opt in from using them.
type Instruction = Effect["instructions"][number];
type Raise = Extract<Instruction, { verb: "RaiseThreat" }>;
type EachPlayer = Extract<Instruction, { verb: "ForEachPlayer" }>;

// "Each player may <cost> to opt in": a Choose for each player, first player first. `requires` is the condition on the player's own choice.
const optInEach = (cost: readonly Raise[], requires?: Effect["condition"]): EachPlayer => ({
  verb: "ForEachPlayer",
  order: "firstFirst",
  instructions: [{ verb: "Choose", who: "actor", options: [{ id: "optIn", ...(requires ? { requires } : {}), instructions: [...cost, { verb: "OptIn" }] }, { id: "stayOut", instructions: [] }] }],
});

const raiseBy = (trait: string, from: number): Raise => ({ verb: "RaiseThreat", amount: { count: { type: "hero", control: "any", trait }, times: -1, plus: from } });
const WOODLAND = ["Woodman", "Ranger", "Wose"];

const STAFF_READY = { type: "attachment", control: "you", trait: "Staff", state: "ready", hostWith: { trait: "Istari" } } as const;
const STAFF_ON_READY_ISTARI = { type: "attachment", control: "you", trait: "Staff", state: "ready", hostWith: { trait: "Istari", state: "ready" } } as const;

export const RECORDS: readonly Effect[] = [
  // Keep It Secret. Side A: "Setup: Each player may place 1 threat token on Keep It Secret to opt in. Flip this card over." The threat token is the opt-in mark the card holds for the player (the modifier `optedIn`).
  { id: "307021:setup:1", cardCode: "307021", lines: ["307021:A:1"], timing: "setup", instructions: [optInEach([]), { verb: "FlipCard" }] },
  // Keep It Secret. Side B Action: "Raise your secrecy level by 1 for the remainder of the game and reduce your threat elimination level by 2 for the remainder of the game." Any player that opted in may use it (the family bars the others), as often as they like:
  // the card prints no limit. Both numbers belong to the acting player's seat.
  { id: "307021:action:1", cardCode: "307021", lines: ["307021:B:1"], timing: "action", anyPlayer: true, instructions: [{ verb: "ModifyStat", stat: "secrecyRaise", amount: 1, until: "endOfGame", target: "actorSeat" }, { verb: "ModifyStat", stat: "eliminationReduction", amount: 2, until: "endOfGame", target: "actorSeat" }] },
  // Side B Response: "At the beginning of the planning phase, if there are at least 3 players in the game and each player is in secrecy, the next card you play this round gains secrecy 1." With fewer than 3 players it is never offered.
  { id: "307021:response:1", cardCode: "307021", lines: ["307021:B:2"], timing: "response", trigger: "beginningOfPhase", anyPlayer: true, condition: { kind: "all", conditions: [{ kind: "phase", is: "Planning" }, { kind: "eachInSecrecy", min: 3 }] }, instructions: [{ verb: "GrantNextSecrecy", amount: 1, until: "endOfRound" }] },
  // Rods of the Five. Side A: "Each player may raise their threat by X to opt in. X is 5 minus the number of Istari heroes the players control."
  { id: "308011:setup:1", cardCode: "308011", lines: ["308011:A:1"], timing: "setup", instructions: [optInEach([raiseBy("Istari", 5)]), { verb: "FlipCard" }] },
  // Rods of the Five. Side B Actions: the Staff attachment on an Istari character is exhausted to ready that character; or the Istari character and its Staff attachment are exhausted to resolve 2 different options of the Staff's Action (fellsummer family).
  { id: "308011:action:1", cardCode: "308011", lines: ["308011:B:1"], timing: "action", anyPlayer: true, condition: { kind: "canPick", pick: STAFF_READY }, instructions: [{ verb: "Pick", pick: STAFF_READY }, { verb: "Exhaust", target: { kind: "picked" } }, { verb: "HostOfPicked", act: "ready" }] },
  { id: "308011:action:2", cardCode: "308011", lines: ["308011:B:2"], timing: "action", anyPlayer: true, condition: { kind: "canPick", pick: STAFF_ON_READY_ISTARI }, instructions: [{ verb: "Pick", pick: STAFF_ON_READY_ISTARI }, { verb: "Exhaust", target: { kind: "picked" } }, { verb: "HostOfPicked", act: "exhaust" }, { verb: "ResolveStaffOptions", count: 2 }] },
  // Tower of Orthanc. Side A: "X is 3 minus the number of Isengard heroes the players control."
  { id: "309050:setup:1", cardCode: "309050", lines: ["309050:A:1"], timing: "setup", instructions: [optInEach([raiseBy("Isengard", 3)]), { verb: "FlipCard" }] },
  // Masters of the Forest. Side A: a player with at least 1 hero with the Woodman, Ranger or Wose trait may opt in by raising their threat by 2 plus 2 for each hero they control without one of those traits; each player that opted in draws 1 card for each other player that opted in.
  {
    id: "310084:setup:1",
    cardCode: "310084",
    lines: ["310084:A:1"],
    timing: "setup",
    instructions: [
      optInEach([{ verb: "RaiseThreat", amount: { count: { type: "hero", control: "you", notTraits: WOODLAND }, times: 2, plus: 2 } }], { kind: "canPick", pick: { type: "hero", control: "you", traits: WOODLAND } }),
      { verb: "ForEachPlayer", order: "firstFirst", instructions: [{ verb: "DrawForOptedIn" }] },
      { verb: "FlipCard" },
    ],
  },
  // Masters of the Forest. Side B: a marker the engine reads. A seat that opted in, and the cards it controls, ignore "immune to player card effects", "cannot have attachments", "cannot have player card attachments" and "cannot have non-X attachments" (X a Trait or a card type) on non-unique enemies and locations:
  // playerCardEffectCanChoose and attachBlocked ask families/player-objectives/immunity.ts for each effect and each attachment.
  { id: "310084:constant:1", cardCode: "310084", lines: ["310084:B:1", "310084:B:2", "310084:B:3", "310084:B:4", "310084:B:5"], timing: "constant", instructions: [{ verb: "IgnoreTextOfOthers" }] },
  // Tower of Orthanc. Side B Response: heard by the family when a player card's Doomed X is raised (families/player-objectives/shield.ts), as an optional question before the raise; the player that opted in may choose to shield every other player and the cards they control from that card until its ability has resolved.
  { id: "309050:response:1", cardCode: "309050", lines: ["309050:B:1"], timing: "response", trigger: "doomedTriggered", anyPlayer: true, instructions: [{ verb: "ShieldOthers" }] },
];

export const REPLACES: readonly string[] = [];
