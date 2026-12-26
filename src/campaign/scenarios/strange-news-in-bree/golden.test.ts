// Rules: rr.setup, rr.winning-the-game, rr.player-elimination, rr.threat-elimination-level, ltp.scoring, docs/scenarios/fell-summer/strange-news-in-bree.md (data/rules/entries.json).
import { describe, expect } from "vitest";

import { BREE_GOLDENS, playGolden, breeWorld, type BreeDecks, type BreeGolden } from "../../../../test/scenarios/strange-news-in-bree/game.ts";
import { loadAnyScenario, loadCampaign } from "../../../../scripts/data/load-scenarios.ts";
import { goldenSuite } from "../../../../test/harness/golden-suite.ts";
import type { ScenarioState } from "../../../rules/engine/reduce.ts";

const cycle = loadCampaign("fell-summer");
const bree = loadAnyScenario("strange-news-in-bree");

const SCHEMES = ["308012", "308013", "308014", "308015", "308016", "308017"];
const cardsOf = (state: ScenarioState, code: string) => Object.values(state.cards).filter((card) => card.code === code);
const zoneOf = (state: ScenarioState, code: string): string | undefined => cardsOf(state, code)[0]?.zone;
const codeOf = (state: ScenarioState, id: string | null | undefined): string | undefined => (id ? state.cards[id]?.code : undefined);

// A permanent golden: whole standalone games of Strange News in Bree played by the scenario's policy (test/scenarios/strange-news-in-bree/game.ts) on fixed seeds, through a win and through each way to lose.
// A cycle has no Campaign Mode, so a win settles at once with a score and nothing earned. The wins are true solo and two-handed, from the Setup through the three Scheme side quests, Tribute to Gaur and the Response that gives Bree the town back;
// the losses are every player reaching the threat limit, every hero dead and Wolfsbane Jack leaving play. Update the snapshot only when the change is meant.
describe("Strange News in Bree golden", () => {
  goldenSuite<BreeGolden, BreeDecks>({
    title: "Strange News in Bree",
    file: new URL("./golden.json", import.meta.url).pathname,
    campaign: cycle,
    scenario: bree,
    standalone: true,
    goldens: BREE_GOLDENS,
    world: breeWorld,
    play: playGolden,
    opening: {
      title: "starts on Something's Amiss with The Prancing Pony active, Bree Crowd and Control the Town (6 progress, Bree side) staged, six Scheme side quests in the Scheme Deck and Susie, Orc-eyes and Tribute to Gaur set aside",
      check(state, golden) {
        expect(codeOf(state, state.questStage), golden.name).toBe("308034");
        expect(codeOf(state, state.activeLocation), golden.name).toBe("308021");
        expect(zoneOf(state, "308022"), golden.name).toBe("staging");
        expect(cardsOf(state, "308023")[0], golden.name).toMatchObject({ zone: "staging", progress: 6 });
        expect(state.piles?.sideQuestDeck?.map((id) => codeOf(state, id)).sort(), golden.name).toEqual(SCHEMES);
        for (const code of ["308018", "308019", "308020"]) expect(zoneOf(state, code), `${golden.name}: ${code}`).toBe("setAside");
      },
    },
    wins: "wins on The Final Plot once Tribute to Gaur has turned into Wolfsbane Jack and the Response gives Bree the town back, settles with a score and earns nothing",
    won(state, golden) {
      expect(state.stageCleared, golden.name).toBe(true);
      expect(codeOf(state, state.questStage), golden.name).toBe("308036");
      expect(SCHEMES.filter((code) => zoneOf(state, code) === "victory"), golden.name).toHaveLength(3);
      expect(zoneOf(state, "308020~back"), golden.name).toBe("play");
      // The Town is back on its Bree side, which arrives with 6 progress.
      expect(cardsOf(state, "308023")[0], golden.name).toMatchObject({ zone: "staging", progress: 6 });
      expect(cardsOf(state, "308022"), golden.name).toHaveLength(1);
    },
    lost(state, golden) {
      if (golden.decks === "weak") for (const seat of state.seats.slice(0, golden.seatCount)) expect(seat.threat, golden.name).toBeGreaterThanOrEqual(50);
      if (golden.decks === "brittle") expect(state.seats.flatMap((seat) => seat.heroes), golden.name).toEqual([]);
      if (golden.lossReason === "Wolfsbane Jack left play") expect(zoneOf(state, "308020~back"), golden.name).toBe("encounterDiscard");
    },
  });
});
