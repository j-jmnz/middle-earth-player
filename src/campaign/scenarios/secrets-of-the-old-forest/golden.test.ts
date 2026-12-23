// Rules: rr.setup, rr.winning-the-game, rr.player-elimination, rr.threat-elimination-level, rr.quest-advancement, ltp.scoring, alep.setup-secrets-of-the-old-forest, alep.faq-secrets-of-the-old-forest; docs/scenarios/fell-summer/secrets-of-the-old-forest.md (data/rules/entries.json).
import { describe, expect, it } from "vitest";

import { cardsUnder } from "../../../rules/core/under.ts";
import type { ScenarioState } from "../../../rules/core/state.ts";
import { OLD_ALLY, OLD_GOLDENS, playGolden, oldWorld, type OldDecks, type OldGolden } from "../../../../test/scenarios/secrets-of-the-old-forest/game.ts";
import { loadAnyScenario, loadCampaign } from "../../../../scripts/data/load-scenarios.ts";
import { goldenSuite } from "../../../../test/harness/golden-suite.ts";

const cycle = loadCampaign("fell-summer");
const old = loadAnyScenario("secrets-of-the-old-forest");

const POPLAR = "307080";
const LIVING_WOODS = "307081";
const WILLOW = "307083";
const LOCATIONS = ["307083", "307084", "307085", "307086", "307087", "307088", "307089", "307090", "307091"];
const codeOf = (state: ScenarioState, id: string | null | undefined) => state.cards[id ?? ""]?.code ?? "";
const codesOf = (state: ScenarioState, ids: readonly string[]) => ids.map((id) => codeOf(state, id));

// A permanent golden: whole standalone games of Secrets of the Old Forest played by the auto-player (test/scenarios/secrets-of-the-old-forest/game.ts) on fixed seeds. A cycle has no Campaign Mode, so a win settles at once
// with a score and nothing earned. The wins explore Grey Lady Poplar, true solo and two-handed; the losses are threat 50 and every hero destroyed. Update the snapshot only when the change is meant.
describe("Secrets of the Old Forest golden", () => {
  goldenSuite<OldGolden, OldDecks>({
    title: "Secrets of the Old Forest",
    file: new URL("./golden.json", import.meta.url).pathname,
    campaign: cycle,
    scenario: old,
    standalone: true,
    goldens: OLD_GOLDENS,
    world: oldWorld,
    play: playGolden,
    opening: {
      title: "opens on stage 1 with The Living Woods and a location for each player in the staging area and Grey Lady Poplar set aside",
      check(state, golden) {
        expect(codeOf(state, state.questStage), golden.name).toBe("307103");
        expect(codesOf(state, state.staging), golden.name).toContain(LIVING_WOODS);
        expect(codesOf(state, state.staging).filter((code) => LOCATIONS.includes(code)), golden.name).toHaveLength(golden.seatCount);
        expect(codesOf(state, state.setAside), golden.name).toContain(POPLAR);
      },
    },
    wins: "wins when Grey Lady Poplar is explored, settles at once with a score and earns nothing",
    won(state, golden) {
      expect(codeOf(state, state.questStage), golden.name).toBe("307105");
      expect(Object.values(state.cards).find((card) => card.code === POPLAR)?.progress, golden.name).toBeGreaterThanOrEqual(20 * golden.seatCount);
    },
    lost(state, golden) {
      const seats = state.seats.slice(0, golden.seatCount);
      expect(golden.decks === "weak" ? seats.every((seat) => seat.threat >= 50) : seats.every((seat) => seat.heroes.length === 0), golden.name).toBe(true);
    },
    checks({ game }) {
      it("attacks locations in the games that hunt them", () => {
        for (const golden of OLD_GOLDENS.filter((item) => item.policy?.hunt)) {
          const { intents, trail = [], kept } = game(golden);
          const attacked = intents.some((intent, index) => intent.type === "DeclareAttackers" && LOCATIONS.includes(codeOf(trail[index - 1] ?? kept, intent.enemyId)));
          expect(attacked, golden.name).toBe(true);
        }
      });
      it("lets Old Man Willow hold an ally and give it back when he is explored", () => {
        for (const golden of OLD_GOLDENS.filter((item) => item.policy?.allies)) {
          const { trail = [] } = game(golden);
          const held = new Set<string>();
          let returned = false;
          for (const state of trail) {
            const willow = Object.values(state.cards).find((card) => card.code === WILLOW);
            for (const id of willow ? cardsUnder(state, willow.id) : []) if (codeOf(state, id) === OLD_ALLY) held.add(id);
            returned ||= [...held].some((id) => state.cards[id]?.zone === "play");
          }
          expect(returned, golden.name).toBe(true);
        }
      });
    },
  });
});
