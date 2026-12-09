// Rules: rr.setup, rr.winning-the-game, rr.player-elimination, rr.threat-elimination-level, rr.quest-advancement, rr.response, alep.steeds, alep.wild-steeds, alep.capturing-steeds, ltp.scoring (data/rules/entries.json).
import { describe, expect, it } from "vitest";

import { heldAmount } from "../../../rules/core/state.ts";
import type { ScenarioState } from "../../../rules/core/state.ts";
import { VERDICT_LOSS } from "../../../rules/families/eorl/steeds-verdict.ts";

import { EASTEMNET_GOLDENS, REAL_CARDS, eastemnetWorld, playGolden, type EastemnetDecks, type EastemnetGolden } from "../../../../test/scenarios/fire-on-the-eastemnet/game.ts";
import { loadAnyScenario, loadCampaign } from "../../../../scripts/data/load-scenarios.ts";
import { goldenSuite } from "../../../../test/harness/golden-suite.ts";

const cycle = loadCampaign("oaths-of-the-rohirrim");
const eastemnet = loadAnyScenario("fire-on-the-eastemnet");

const WILD = "302052";
const CAPTURED = "302053";
const MORGAHK = "302054";
const RELENTLESS = "302069";
const SHORES = "302055";
const cardOf = (state: ScenarioState, code: string) => Object.values(state.cards).find((card) => card.code === code && ["staging", "engaged", "activeLocation", "quest"].includes(card.zone));
const steedsOn = (state: ScenarioState, code: string) => {
  const card = cardOf(state, code);
  return card ? heldAmount(state, card.id, "steeds") : 0;
};
const stageSteeds = (state: ScenarioState) => heldAmount(state, state.questStage ?? "", "steeds");
const zoneOf = (state: ScenarioState, code: string) => Object.values(state.cards).filter((card) => card.code === code).map((card) => card.zone);

// A permanent golden: whole standalone games of Fire on the Eastemnet played on the scenario's own policy (test/scenarios/fire-on-the-eastemnet/game.ts) on fixed seeds. A cycle has no Campaign Mode, so a win settles at once with a score and earns nothing.
// The wins defeat Morgahk on stage 3B with more steeds on Wild Steeds than on Captured Steeds. The solo win and the Easy win hold real cards (the Learn to Play's tactics allies and events, this pack's Grip, Fang and Wolf) beside the stand-in allies: the heroes are stand-in
// heroes of big numbers, because a deck of the real heroes of the boxes has too little willpower and defense to hold the table (it lost every game in four rounds or less). One win has the second player eliminated, and shows Per Player counting one player.
// The losses are Wild Steeds empty at the end of a round, Morgahk destroyed with as many steeds captured as free, and every seat eliminated. Update the snapshot only when the change is meant.
describe("Fire on the Eastemnet golden", () => {
  goldenSuite<EastemnetGolden, EastemnetDecks>({
    title: "Fire on the Eastemnet",
    file: new URL("./golden.json", import.meta.url).pathname,
    campaign: cycle,
    scenario: eastemnet,
    standalone: true,
    goldens: EASTEMNET_GOLDENS,
    world: eastemnetWorld,
    play: (golden, ctx) => playGolden(golden, ctx, { trail: true }),
    opening: {
      title: "starts at Poachers in the Night with Wild Steeds, Captured Steeds and Eastemnet Pasture in the staging area, a copy of Pillaged Stables active, Shores of Anduin and Morgahk set aside, and 1 plus 3 Per Player steeds placed",
      check(state, golden) {
        const players = golden.seatCount;
        expect(state.cards[state.questStage ?? ""]?.code, golden.name).toBe("302068");
        expect(zoneOf(state, WILD), golden.name).toEqual(["staging"]);
        expect(zoneOf(state, CAPTURED), golden.name).toEqual(["staging"]);
        expect(zoneOf(state, "302062").filter((zone) => zone === "activeLocation"), golden.name).toHaveLength(1);
        for (const code of [SHORES, MORGAHK, "300041"]) expect(zoneOf(state, code), `${golden.name} ${code}`).toEqual(["setAside"]);
        // Wild Steeds holds 1 plus 3 Per Player steeds, less one for each enemy the Setup search added (each took one as it entered play); Eastemnet Pasture holds 1 Per Player; stage 1 holds 3 Per Player.
        expect(steedsOn(state, WILD), golden.name).toBe(1 + 3 * players - players);
        expect(steedsOn(state, "302061"), golden.name).toBe(players);
        expect(stageSteeds(state), golden.name).toBe(3 * players);
      },
    },
    wins: "wins when Morgahk is destroyed with more steeds on Wild Steeds than on Captured Steeds, settles at once with a score and earns nothing",
    won(state, golden) {
      expect(state.cards[state.questStage ?? ""]?.code, golden.name).toBe("302070");
      expect(zoneOf(state, MORGAHK), golden.name).toEqual(["victory"]);
      expect(steedsOn(state, WILD), golden.name).toBeGreaterThan(steedsOn(state, CAPTURED));
    },
    lost(state, golden) {
      if (golden.lossReason === VERDICT_LOSS) {
        // Stage 3B's verdict: Morgahk is destroyed and Captured Steeds holds as many steeds as Wild Steeds or more.
        expect(zoneOf(state, MORGAHK), golden.name).toEqual(["victory"]);
        expect(steedsOn(state, CAPTURED), golden.name).toBeGreaterThanOrEqual(steedsOn(state, WILD));
      } else if (golden.lossReason === "No steeds ran free") {
        expect(steedsOn(state, WILD), golden.name).toBe(0);
        expect(state.seats.slice(0, golden.seatCount).some((seat) => !seat.eliminated), golden.name).toBe(true);
      } else {
        expect(state.seats.slice(0, golden.seatCount).every((seat) => seat.eliminated), golden.name).toBe(true);
      }
    },
    checks({ game, opened }) {
      // Shores of Anduin's Response (302055:A:2, from the victory display): a golden that uses it moves steeds from Captured Steeds to Wild Steeds as many as the destroyed enemy's printed Threat.
      for (const golden of EASTEMNET_GOLDENS.filter((one) => one.shores)) {
        it(`${golden.name}: Shores of Anduin is in the victory display and its Response moves steeds from Captured Steeds to Wild Steeds`, () => {
          const played = game(golden);
          const used = played.intents.flatMap((intent, index) => (intent.type === "Trigger" && intent.effectId === "302055:response:1" ? [index] : []));
          expect(used.length, golden.name).toBeGreaterThanOrEqual(1);
          expect(zoneOf(played.state, SHORES), golden.name).toEqual(["victory"]);
          for (const index of used) {
            const before = played.trail![index - 1] ?? played.kept;
            const after = played.trail![index]!;
            const moved = steedsOn(after, WILD) - steedsOn(before, WILD);
            expect(moved, `${golden.name} intent ${index}`).toBeGreaterThanOrEqual(1);
            expect(steedsOn(before, CAPTURED) - steedsOn(after, CAPTURED), `${golden.name} intent ${index}`).toBe(moved);
          }
        });
      }
      // The goldens with real cards in the deck play them: each plays at least one costed real card (the player's resources pay its cost).
      for (const golden of EASTEMNET_GOLDENS.filter((one) => one.decks === "mixed")) {
        it(`${golden.name}: plays real cards`, () => {
          const played = game(golden);
          const real = played.intents.flatMap((intent) => (intent.type === "PlayCard" && REAL_CARDS.includes(played.state.cards[intent.cardId]?.code ?? "") ? [played.state.cards[intent.cardId]!.code] : []));
          expect(real.length, `${golden.name}: ${real.join(",")}`).toBeGreaterThanOrEqual(3);
        });
      }
      // "Per Player" is read when the card enters play: the second seat was eliminated before Relentless Forces was revealed, so its 3 Per Player steeds count one player; the first stage held 3 Per Player of two players.
      for (const golden of EASTEMNET_GOLDENS.filter((one) => one.eliminated)) {
        it(`${golden.name}: Relentless Forces enters play with 3 steeds`, () => {
          const played = game(golden);
          const entered = played.trail!.findIndex((state) => state.cards[state.questStage ?? ""]?.code === RELENTLESS);
          expect(entered).toBeGreaterThan(0);
          const state = played.trail![entered]!;
          expect(state.seats.map((seat) => seat.eliminated)).toEqual([false, true]);
          expect(stageSteeds(opened(golden))).toBe(6);
          expect(stageSteeds(state)).toBe(3);
          expect(played.state.seats.map((seat) => seat.eliminated)).toEqual([false, true]);
        });
      }
    },
  });
});
