// Rules: rr.setup, rr.constant-ability, rr.quest-cards-quest-deck (data/rules/entries.json); ledger lines 143078:B:1, 12001:A:1, 145002:A:1.
// Stage 1 shows side A through Setup and is flipped once its Setup instructions are done (rr.setup, step 7), so the text of side 1B ("Players cannot draw
// cards or gain resources.") does not work on a Setup line of a hero. See docs/scenarios/the-two-towers/the-road-to-isengard.md, The Road to Isengard.
import { beforeAll, describe, expect, it } from "vitest";

import { EFFECTS } from "../../../effects/index.ts";
import { definePrinted, type PrintedCard } from "../../../rules/core/printed.ts";
import { flagged, type ScenarioState } from "../../../rules/core/state.ts";
import { codes, expectOk, fixtureDefinition } from "../../../rules/core/test-fixture.ts";
import { reduce, startScenario, type ReduceContext } from "../../../rules/engine/reduce.ts";
import { loadPrinted } from "../../../../test/harness/catalog.ts";

const ROUSE_THE_ENTS = "143078";
const DENETHOR = "12001";
const EOWYN = "145002";
const filler = codes("f", 20);

let ctx: ReduceContext;

beforeAll(async () => {
  const cards = new Map<string, PrintedCard>(await loadPrinted([ROUSE_THE_ENTS, DENETHOR, EOWYN]));
  for (const code of filler) cards.set(code, definePrinted({ code, name: code, type: "event", sphere: "neutral", cost: 0 }));
  ctx = { effects: EFFECTS, cards };
});

// A game on stage 1 alone, at its mulligan: the stage shows side A.
function dealt(heroes: readonly string[]): ScenarioState {
  return startScenario({ seatCount: 1, seed: 5, threatModifier: 0, definition: fixtureDefinition([ROUSE_THE_ENTS]), seats: [{ heroes, deck: filler }], encounterDeck: [], questDeck: [ROUSE_THE_ENTS] }, ctx);
}

// The opening hand is kept: the Setup lines of the heroes resolve, the stage is flipped and the first round begins.
function kept(state: ScenarioState): ScenarioState {
  return expectOk(reduce(state, { type: "Keep" }, ctx)).state;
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

  it("145002:A:1 Éowyn's Setup lowers the threat, and no bar of side 1B holds while the stage shows side A", () => {
    const before = dealt([EOWYN]);
    expect(before.cards[before.questStage ?? ""]?.face).toBe("A");
    const state = kept(before);
    // Éowyn's threat cost is 9.
    expect(state.seats[0]?.threat).toBe(9 - 3);
    for (const stat of ["cannotDraw", "cannotGainResources", "cannotCommit", "skipStaging"] as const) expect(flagged(state, "table", stat)).toBe(true);
  });
});
