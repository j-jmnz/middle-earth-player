// Rules: rr.setup, rr.winning-the-game, rr.player-elimination, rr.threat-elimination-level, mec108.time-x, hrd.current-quest, ltp.scoring (data/rules/entries.json).
import { describe, expect } from "vitest";

import type { ScenarioState } from "../../../rules/core/state.ts";

import { BEACON_GOLDENS, playGolden, beaconWorld, type BeaconDecks, type BeaconGolden } from "../../../../test/scenarios/the-battle-for-the-beacon/game.ts";
import { loadAnyScenario, loadCampaign } from "../../../../scripts/data/load-scenarios.ts";
import { goldenSuite } from "../../../../test/harness/golden-suite.ts";

const cycle = loadCampaign("oaths-of-the-rohirrim");
const beacon = loadAnyScenario("the-battle-for-the-beacon");
const zoneOf = (state: ScenarioState, code: string) => Object.values(state.cards).filter((card) => card.code === code).map((card) => card.zone);

// A permanent golden: whole standalone games of The Battle for the Beacon played by the auto-player (test/scenarios/the-battle-for-the-beacon/game.ts) on fixed seeds. A cycle has no Campaign Mode, so a win settles at once with a score and nothing earned.
// The wins are one true solo game and two-handed games on Normal and Easy: the players quest on Reclaim the Beacon until it flips to Defend the Beacon, advance the stages with the cancel Response keeping the Beacon alive, and hold the beacon
// at the end of a round on stage 3B. The losses are the Beacon taking damage up to its hit points (solo and two-handed), the Dunlendings retaking the beacon on stage 2B, the Dunlendings holding it at the end of a round on stage 3B, every player's
// threat at 50 (heroes too small to quest) and every hero dead (heroes too brittle to survive the attacks), each true solo and two-handed where the game allows. The opening, the causes, a replay and the scoring are checked for each. Update the snapshot only when the change is meant.
describe("The Battle for the Beacon golden", () => {
  goldenSuite<BeaconGolden, BeaconDecks>({
    title: "The Battle for the Beacon",
    file: new URL("./golden.json", import.meta.url).pathname,
    campaign: cycle,
    scenario: beacon,
    standalone: true,
    goldens: BEACON_GOLDENS,
    world: beaconWorld,
    play: playGolden,
    opening: {
      title: "starts at Battle for the Hill with Erelas Beacon, the side quest on Reclaim the Beacon, an Enraged Dunlending for each player and Surrounding Grassland in the staging area, Host of Rohan set aside and no damage on the Beacon",
      check(state, golden) {
        expect(state.cards[state.questStage ?? ""]?.code, golden.name).toBe("300088");
        expect(zoneOf(state, "300060"), golden.name).toEqual(["setAside"]);
        expect(zoneOf(state, "300059"), golden.name).toEqual(["staging"]);
        expect(zoneOf(state, "300070"), golden.name).toEqual(["staging"]);
        expect(Object.values(state.cards).find((card) => card.code === "300070")?.face, golden.name).not.toBe("B");
        expect(Object.values(state.cards).find((card) => card.code === "300059")?.damage ?? 0, golden.name).toBe(0);
        expect(zoneOf(state, "300061").filter((zone) => zone === "staging").length, golden.name).toBe(golden.seatCount);
      },
    },
    wins: "ends at the end of a round on Battle for the Beacon's third stage with Defend the Beacon showing, settles at once with a score and earns nothing",
    won(state, golden) {
      expect(state.cards[state.questStage ?? ""]?.code, golden.name).toBe("300090");
      expect(Object.values(state.cards).find((card) => card.code === "300070")?.face, golden.name).toBe("B");
      const damage = Object.values(state.cards).find((card) => card.code === "300059")?.damage ?? 0;
      expect(damage, golden.name).toBeLessThan(2 + 3 * golden.seatCount);
      expect(state.seats.slice(0, golden.seatCount).some((seat) => !seat.eliminated), golden.name).toBe(true);
    },
    lost(state, golden) {
      const side = Object.values(state.cards).find((card) => card.code === "300070");
      const damage = Object.values(state.cards).find((card) => card.code === "300059")?.damage ?? 0;
      if (golden.lossReason === "Erelas Beacon has no hit points remaining") {
        expect(damage, golden.name).toBeGreaterThanOrEqual(2 + 3 * golden.seatCount);
        return;
      }
      if (golden.lossReason === "The Dunlendings control the beacon") {
        expect(side?.face, golden.name).not.toBe("B");
        expect(["300089", "300090"], golden.name).toContain(state.cards[state.questStage ?? ""]?.code);
        expect(damage, golden.name).toBeLessThan(2 + 3 * golden.seatCount);
        return;
      }
      const seats = state.seats.slice(0, golden.seatCount);
      expect(seats.every((seat) => seat.eliminated), golden.name).toBe(true);
      // Threat at 50 for every seat, or every hero dead: the stand-in heroes' deck says which.
      const heroes = Object.values(state.cards).filter((card) => card.zone === "heroes");
      expect(golden.decks === "weak" ? seats.every((seat) => seat.threat >= 50) && heroes.length > 0 : heroes.length === 0, golden.name).toBe(true);
    },
  });
});
