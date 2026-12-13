import type { Effect, Instruction, PickSpec } from "../../../catalog/boundary.ts";

// The nine Riders of The Nine are Abroad (501018 to 501026, Nazgûl enemies of the encounter deck). Readings: docs/scenarios/alep-standalone-scenarios/the-nine-are-abroad.md (Readings). When revealed each gains surge and is discarded, so the Riders pile up
// in the encounter discard pile for stage 1B; when chosen by "investigate rumors" its Rumor effect has each player trigger the card's shadow effect, then the group (the first player chooses) places 1 resource token on a region next to its current region (the two directions its text names), or on the current region.
type Direction = "north" | "south" | "east" | "west" | "northeast" | "southeast" | "southwest" | "northwest";
const MY_HERO: PickSpec = { type: "hero", control: "you" };
const MY_CHARACTER: PickSpec = { type: "character", control: "you" };
const SELF_SHADOW = { verb: "ResolveShadowEffect", of: "self", by: "actor" } as const;
const EACH_PLAYER = (instructions: Extract<Instruction, { verb: "ForEachPlayer" }>["instructions"]): Instruction => ({ verb: "ForEachPlayer", order: "firstFirst", instructions });

const placeToken = (where: readonly Direction[] | "current"): Extract<Instruction, { verb: "PlaceRegionTokens" }> => (where === "current" ? { verb: "PlaceRegionTokens", amount: 1, where: "current" } : { verb: "PlaceRegionTokens", amount: 1, where: { oneOf: [...where] } });
// One Rider: the When Revealed line (A:1), the Rumor line (A:2: each player triggers the shadow effect, then the group places one token) and the Shadow line (A:3).
function rider(code: string, where: readonly Direction[] | "current", shadow: readonly Instruction[]): Effect[] {
  const place = placeToken(where);
  return [
    { id: `${code}:whenRevealed:1`, cardCode: code, lines: [`${code}:A:1`], timing: "whenRevealed", instructions: [{ verb: "GainSurge" }, { verb: "Discard", target: { kind: "self" } }] },
    { id: `${code}:triggered:1`, cardCode: code, lines: [`${code}:A:2`], timing: "triggered", trigger: "rumorChosen", instructions: [EACH_PLAYER([SELF_SHADOW]), place] },
    { id: `${code}:shadow:1`, cardCode: code, lines: [`${code}:A:3`], timing: "shadow", instructions: [...shadow] },
  ];
}

export const RIDER_RECORDS: readonly Effect[] = [
  // 501018 Shadow: raise your threat by 1. 501019: discard 1 resource from each hero you control. 501020: exhaust 1 hero you control. 501021: discard 1 card at random from your hand. 501022: deal 2 damage to a character you control.
  ...rider("501018", ["east", "west"], [{ verb: "RaiseThreat", amount: 1, who: "actor" }]),
  ...rider("501019", ["north", "south"], [{ verb: "Each", pick: MY_HERO, instructions: [{ verb: "DiscardResources", amount: 1, target: "picked" }] }]),
  ...rider("501020", ["northeast", "southwest"], [{ verb: "Pick", pick: { ...MY_HERO, state: "ready" } }, { verb: "Exhaust", target: { kind: "picked" } }]),
  ...rider("501021", ["southeast", "northwest"], [{ verb: "DiscardRandomFromHand" }]),
  ...rider("501022", ["north", "south"], [{ verb: "Pick", pick: MY_CHARACTER }, { verb: "DamageCard", amount: 2, target: "picked" }]),
  // 501023 discard an attachment you control. 501024 choose 1 ready ally you control, exhaust it and deal 1 damage to it. 501025 discard the top card of your deck, then 1 copy of it from play. 501026 discard the top card of the encounter deck; a non-unique enemy is engaged.
  ...rider("501023", ["east", "west"], [{ verb: "Pick", pick: { type: "attachment", control: "you" } }, { verb: "Discard", target: { kind: "picked" } }]),
  ...rider("501024", ["northeast", "southwest"], [{ verb: "Pick", pick: { type: "ally", control: "you", state: "ready" } }, { verb: "Exhaust", target: { kind: "picked" } }, { verb: "DamageCard", amount: 1, target: "picked" }]),
  ...rider("501025", ["southeast", "northwest"], [{ verb: "DiscardFromDeck", amount: 1 }, { verb: "DiscardCopiesOfDiscarded", one: true }]),
  ...rider("501026", "current", [
    { verb: "DiscardEncounterTop", count: 1 },
    { verb: "Pick", pick: { type: "enemy", control: "any", from: "encounterDiscard", looked: true, topmost: true, nonUnique: true } },
    { verb: "MoveEncounterCard", card: "picked", to: "engaged" },
  ]),
];
