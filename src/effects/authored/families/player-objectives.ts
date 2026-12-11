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

export const RECORDS: readonly Effect[] = [
  // Keep It Secret. Side A: "Setup: Each player may place 1 threat token on Keep It Secret to opt in. Flip this card over." The threat token is the opt-in mark the card holds for the player (the modifier `optedIn`).
  { id: "307021:setup:1", cardCode: "307021", lines: ["307021:A:1"], timing: "setup", instructions: [optInEach([]), { verb: "FlipCard" }] },
  // Rods of the Five. Side A: "Each player may raise their threat by X to opt in. X is 5 minus the number of Istari heroes the players control."
  { id: "308011:setup:1", cardCode: "308011", lines: ["308011:A:1"], timing: "setup", instructions: [optInEach([raiseBy("Istari", 5)]), { verb: "FlipCard" }] },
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
];

export const REPLACES: readonly string[] = [];
