// Rules: alep.caves-map-setup, alep.clues, alep.search-this-cave, alep.caves-movement, rr.setup, rr.winning-the-game, rr.player-elimination, rr.threat-elimination-level, rr.quest-advancement, ltp.scoring (data/rules/entries.json).
import { describe, expect, it } from "vitest";

import type { ScenarioState } from "../../../rules/core/state.ts";
import { legalIntents } from "../../../rules/engine/reduce.ts";

import { GLITTERING_GOLDENS, playGolden, glitteringWorld, type GlitteringDecks, type GlitteringGolden } from "../../../../test/scenarios/the-glittering-caves/game.ts";
import { loadAnyScenario, loadCampaign } from "../../../../scripts/data/load-scenarios.ts";
import { goldenSuite } from "../../../../test/harness/golden-suite.ts";

const cycle = loadCampaign("oaths-of-the-rohirrim");
const glittering = loadAnyScenario("the-glittering-caves");

const HELM = "304112";
const HORN = "304111";
const STAGE_1 = "304142";
const STAGE_2 = "304143";
const CAVES = Array.from({ length: 12 }, (_, at) => String(304130 + at));

const codeOf = (state: ScenarioState, id: string | null | undefined): string => state.cards[id ?? ""]?.code ?? "";
const cardOf = (state: ScenarioState, code: string) => Object.values(state.cards).find((card) => card.code === code);
const undamaged = (state: ScenarioState): string[] => (state.caves?.cells ?? []).filter((id) => (state.cards[id]?.damage ?? 0) === 0);
const cluesUnder = (state: ScenarioState): number => Object.values(state.cards).filter((card) => card.zone === "under" && CAVES.includes(codeOf(state, card.host))).length;

// A permanent golden: whole standalone games of The Glittering Caves played on the scenario's own policy (test/scenarios/the-glittering-caves/game.ts) on fixed seeds. A cycle has no Campaign Mode, so a win settles at once with a score and earns nothing.
// The players answer the Setup's swap turns with the swaps that connect the map (or pass and take the new deal), quest with one hero, walk the connected caves with the Travel Action of the stage and search each clue with the Travel Action of its
// cave until one undamaged cave is left, search that cave with every player there (the Horn), and attack Helm in the combat phase until he is destroyed. The losses: every seat out on threat 50 and every hero dead (two-handed).
// Update the snapshot only when the change is meant.
describe("The Glittering Caves golden", () => {
  goldenSuite<GlitteringGolden, GlitteringDecks>({
    title: "The Glittering Caves",
    file: new URL("./golden.json", import.meta.url).pathname,
    campaign: cycle,
    scenario: glittering,
    standalone: true,
    goldens: GLITTERING_GOLDENS,
    world: glitteringWorld,
    play: (golden, ctx) => playGolden(golden, ctx, { trail: true }),
    // The Setup's swap turns are answered with a pass here, so each deal that does not connect costs 1 threat and is dealt again: allow every deal.
    pick: (options) => (options.includes("pass") ? "pass" : (options[0] ?? "")),
    guard: 80,
    opening: {
      title: "starts at Search the Caves with the twelve caves in a grid, a token for each seat, Helm Stalking in the staging area, the Horn set aside and the clues attached facedown to the caves",
      check(state, golden) {
        expect(codeOf(state, state.questStage), golden.name).toBe(STAGE_1);
        expect(state.caves?.cells.map((id) => codeOf(state, id)).sort(), golden.name).toEqual(CAVES);
        expect(state.caves?.at.slice(0, golden.seatCount).every((id) => id != null && state.caves?.cells.includes(id)), golden.name).toBe(true);
        expect(cardOf(state, HELM)?.zone, golden.name).toBe("staging");
        expect(cardOf(state, HELM)?.face, golden.name).not.toBe("B");
        expect(state.caves?.helm, golden.name).toBeTruthy();
        expect(cardOf(state, HORN)?.zone, golden.name).toBe("setAside");
        // 2 clues for each player lie facedown under the caves with a token; the others are damage tokens and the encounter deck.
        expect(cluesUnder(state), golden.name).toBe(2 * golden.seatCount);
        expect(undamaged(state).length, golden.name).toBe(1 + 2 * golden.seatCount);
      },
    },
    wins: "wins when Helm Hammerhand is destroyed on side B with the Horn found, settles at once with a score and earns nothing",
    won(state, golden, world) {
      // The verdict is at once: no window is open and the engine offers no intent.
      expect(legalIntents(state, world.ctx), golden.name).toEqual([]);
      expect(codeOf(state, state.questStage), golden.name).toBe(STAGE_2);
      expect(cardOf(state, HELM)?.zone, golden.name).toBe("victory");
      expect(cardOf(state, HELM)?.face, golden.name).toBe("B");
      expect(cardOf(state, HORN)?.zone, golden.name).toBe("staging");
      // Every cave but the Horn's carries a damage token, and every living player stands on the Horn's cave.
      expect(undamaged(state), golden.name).toHaveLength(1);
      const horn = undamaged(state)[0];
      expect(state.caves?.at.slice(0, golden.seatCount).every((at) => at === horn), golden.name).toBe(true);
    },
    lost(state, golden, world) {
      expect(legalIntents(state, world.ctx), golden.name).toEqual([]);
      const seats = state.seats.slice(0, golden.seatCount);
      if (golden.decks === "weak") expect(seats.every((seat) => seat.eliminated && seat.threat >= 50), golden.name).toBe(true);
      else expect(seats.every((seat) => seat.eliminated && seat.threat < 50 && seat.heroes.length === 0), golden.name).toBe(true);
      expect(state.window, golden.name).toBeNull();
    },
    checks({ game }) {
      const wins = GLITTERING_GOLDENS.filter((golden) => golden.outcome === "won");
      for (const golden of wins) {
        it(`${golden.name}: the Setup asks the first player to swap or pass, and only searches advance the stage`, () => {
          const played = game(golden);
          // The first question after the opening hand: 17 pairs of adjacent caves and a pass.
          const first = [played.kept, ...played.trail!].map((state) => state.window).find((window) => window?.kind === "choose");
          const options = first?.kind === "choose" ? first.options : [];
          expect(options.filter((option) => option.startsWith("swap:"))).toHaveLength(17);
          expect(options.at(-1)).toBe("pass");
          // The stage changes once, in the intent in which the last search puts the second-to-last damage token.
          const states = [played.kept, ...played.trail!];
          const flips = states.flatMap((after, index) => (index > 0 && states[index - 1]!.questStage !== after.questStage ? [index] : []));
          expect(flips, golden.name).toHaveLength(1);
          const at = flips[0]!;
          expect(codeOf(states[at - 1]!, states[at - 1]!.questStage), golden.name).toBe(STAGE_1);
          expect(undamaged(states[at]!), golden.name).toHaveLength(1);
          expect(undamaged(states[at - 1]!).length, golden.name).toBe(2);
        });
        it(`${golden.name}: the Horn's search flips Helm, no token moves after it, and real attacks destroy him`, () => {
          const played = game(golden);
          const states = [played.kept, ...played.trail!];
          const found = states.findIndex((state) => cardOf(state, HORN)?.zone === "staging");
          expect(found, golden.name).toBeGreaterThan(0);
          expect(cardOf(states[found - 1]!, HORN)?.zone, golden.name).toBe("under");
          expect(cardOf(states[found - 1]!, HELM)?.face, golden.name).not.toBe("B");
          expect(cardOf(states[found]!, HELM)?.face, golden.name).toBe("B");
          // "Player tokens cannot move" while the Horn is in play.
          for (const state of states.slice(found)) expect(state.caves?.at, golden.name).toEqual(states[found]!.caves?.at);
          // Helm dies to a declared attack of the players, in the combat phase.
          const last = played.intents.at(-1)!;
          expect(last.type, golden.name).toBe("DeclareAttackers");
          expect(codeOf(states.at(-2)!, last.type === "DeclareAttackers" ? last.enemyId : null), golden.name).toBe(HELM);
          expect(states.at(-2)!.phase, golden.name).toBe("Combat");
        });
      }
    },
  });
});
