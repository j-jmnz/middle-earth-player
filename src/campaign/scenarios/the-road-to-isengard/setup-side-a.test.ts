// Rules: rr.setup, rr.constant-ability, rr.quest-cards-quest-deck (data/rules/entries.json); ledger lines 143078:B:1, 12001:A:1, 17028:A:2.
// Stage 1 shows side A through Setup and is flipped once its Setup instructions are done (rr.setup, step 7), so the text of side 1B ("Players cannot draw
// cards or gain resources.") does not work on a Setup line of a hero. See docs/scenarios/the-two-towers/the-road-to-isengard.md, The Road to Isengard, for the reading.
import { beforeAll, describe, expect, it } from "vitest";

import { EFFECTS } from "../../../effects/index.ts";
import { definePrinted, type PrintedCard } from "../../../rules/core/printed.ts";
import { flagged, type ScenarioState } from "../../../rules/core/state.ts";
import { codes, expectOk, fixtureDefinition } from "../../../rules/core/test-fixture.ts";
import { reduce, startScenario, type ReduceContext } from "../../../rules/engine/reduce.ts";
import { loadPrinted } from "../../../../test/harness/catalog.ts";

const ROUSE_THE_ENTS = "143078";
const DENETHOR = "12001";
const THURINDIR = "17028";
// Gather Information and Scout Ahead: player side quests.
const SIDE_QUESTS = ["09014", "10034"];
const BARS = ["cannotDraw", "cannotGainResources", "cannotCommit", "skipStaging"] as const;
const filler = codes("f", 20);

let ctx: ReduceContext;

beforeAll(async () => {
  const cards = new Map<string, PrintedCard>(await loadPrinted([ROUSE_THE_ENTS, DENETHOR, THURINDIR, ...SIDE_QUESTS]));
  for (const code of filler) cards.set(code, definePrinted({ code, name: code, type: "event", sphere: "neutral", cost: 0 }));
  ctx = { effects: EFFECTS, cards };
});

// A game on stage 1 alone, at its mulligan: the stage shows side A.
function dealt(heroes: readonly string[], deck: readonly string[] = filler): ScenarioState {
  return startScenario({ seatCount: 1, seed: 5, threatModifier: 0, definition: fixtureDefinition([ROUSE_THE_ENTS]), seats: [{ heroes, deck }], encounterDeck: [], questDeck: [ROUSE_THE_ENTS] }, ctx);
}

// The opening hand is kept: the Setup lines of the heroes resolve, the stage is flipped and the first round begins.
function kept(state: ScenarioState): ScenarioState {
  return expectOk(reduce(state, { type: "Keep" }, ctx)).state;
}

// The Setup's question is answered with the first card it offers.
function answered(state: ScenarioState): ScenarioState {
  const optionId = state.window?.kind === "choose" ? (state.window.options[0] ?? "") : "";
  return expectOk(reduce(state, { type: "Choose", optionId }, ctx)).state;
}

const heroOf = (state: ScenarioState, code: string) => Object.values(state.cards).find((card) => card.code === code && card.zone === "heroes");

describe("143078 Rouse the Ents: side 1B does not work during Setup", () => {
  it("12001:A:1 Denethor's Setup adds his 2 resources before the stage is flipped, and 1B then bars the resource phase", () => {
    const state = kept(dealt([DENETHOR]));
    expect(state.cards[state.questStage ?? ""]?.face).toBe("B");
    expect(state.round).toBe(1);
    // 2 from the Setup; the collection of the first resource phase is barred (143078:B:1).
    expect(heroOf(state, DENETHOR)?.resources).toBe(2);
    expect(state.seats[0]?.hand).toHaveLength(6);
  });

  it("17028:A:2 while Thurindir's Setup asks which side quest to take, the stage shows side A and no bar of side 1B holds; they hold once it is flipped", () => {
    // Two side quests in the deck: the Setup asks, so the game waits before the flip. Seed 5 leaves both in the deck after the opening hand.
    const asked = kept(dealt([THURINDIR], [...SIDE_QUESTS, ...filler]));
    expect(asked.window).toMatchObject({ kind: "choose", seat: 0 });
    expect(asked.cards[asked.questStage ?? ""]?.face).toBe("A");
    for (const stat of BARS) expect(flagged(asked, "table", stat)).toBe(false);
    const state = answered(asked);
    expect(state.cards[state.questStage ?? ""]?.face).toBe("B");
    for (const stat of BARS) expect(flagged(state, "table", stat)).toBe(true);
  });
});
