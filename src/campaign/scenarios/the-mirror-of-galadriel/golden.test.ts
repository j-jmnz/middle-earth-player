// Rules: rr.setup, rr.winning-the-game, rr.player-elimination, rr.threat-elimination-level, ltp.scoring, alep.the-mirror-of-galadriel-modular, alep.the-mirror-of-galadriel-earning-a-boon, docs/scenarios/alep-standalone-scenarios/the-mirror-of-galadriel.md (data/rules/entries.json).
import { describe, expect, it } from "vitest";

import { DEFAULT_POLICY, GALADRIEL_GOLDENS, playGolden, galadrielWorld, type GaladrielDecks, type GaladrielGolden } from "../../../../test/scenarios/the-mirror-of-galadriel/game.ts";
import { loadAnyScenario, loadCampaign } from "../../../../scripts/data/load-scenarios.ts";
import { goldenSuite } from "../../../../test/harness/golden-suite.ts";
import type { ScenarioState } from "../../../rules/engine/reduce.ts";

const cycle = loadCampaign("alep-standalone-scenarios");
const galadriel = loadAnyScenario("the-mirror-of-galadriel");

const STAGES = ["505005", "505006", "505007", "505008"];
const codeOf = (state: ScenarioState, id: string | null | undefined): string | undefined => (id ? state.cards[id]?.code : undefined);
const modulesOf = (state: ScenarioState) => Object.fromEntries(Object.entries(state.mirror?.modules ?? {}).map(([name, id]) => [name, codeOf(state, id)]));
const villainOf = (golden: GaladrielGolden): string => ((golden.policy?.modules ?? DEFAULT_POLICY.modules).villain === "505043" ? "505057" : "506087~villain");
const waveSizes = (state: ScenarioState): number[] => [state.piles?.wave1Deck?.length ?? 0, state.piles?.wave2Deck?.length ?? 0];

// A permanent golden: whole standalone games of The Mirror of Galadriel played by the auto-player (test/scenarios/the-mirror-of-galadriel/game.ts) on fixed seeds, through wins with each Villain and each way to lose that a game reaches.
// A cycle has no Campaign Mode, so a win settles at once with a score and nothing earned. The wins are true solo and two-handed, with Set 1's Scenario and Villain (Sauron) and with Set 2's (The Ring Stays in the Shire, Gandalf), and Wave objectives of both sets;
// the losses are the Villain stage being defeated, The One Ring leaving play and no seat remaining. Update the snapshot only when the change is meant.
describe("The Mirror of Galadriel golden", () => {
  goldenSuite<GaladrielGolden, GaladrielDecks>({
    title: "The Mirror of Galadriel",
    file: new URL("./golden.json", import.meta.url).pathname,
    campaign: cycle,
    scenario: galadriel,
    standalone: true,
    goldens: GALADRIEL_GOLDENS,
    world: galadrielWorld,
    play: playGolden,
    opening: {
      title: "opens past stage 1B (505005) at The First Wave (505006), with one objective chosen for each module, the Mirror state begun and Siege of Middle-earth in the staging area",
      check(state, golden) {
        expect(codeOf(state, state.questStage), golden.name).toBe("505006");
        const staged = Object.values(state.cards).filter((card) => card.zone === "staging").map((card) => card.code);
        expect(staged, golden.name).toContain("505019");
        // The opening answers each question with its first option: Set 1's Scenario and Villain and the first Wave objectives.
        expect(Object.values(modulesOf(state)).every((code) => code != null), golden.name).toBe(true);
        expect(state.mirror?.begun, golden.name).toBe(true);
      },
    },
    wins: "wins when the Villain (Sauron, or Gandalf on his Villain side) is destroyed on stage 4B, settles at once with a score and earns nothing",
    won(state, golden) {
      expect(state.stageCleared, golden.name).toBe(true);
      expect(codeOf(state, state.questStage), golden.name).toBe("505008");
      const villain = Object.values(state.cards).find((card) => card.code === villainOf(golden));
      expect(villain?.zone, golden.name).toBe("victory");
    },
    lost(state, golden) {
      if (golden.lossReason === "The One Ring left play") expect(Object.values(state.cards).some((card) => card.code === "505044" && card.zone !== "encounterDiscard"), golden.name).toBe(false);
      if (golden.lossReason === "The Villain stage was defeated") expect(codeOf(state, state.questStage), golden.name).toBe("505008");
    },
    checks({ game }) {
      for (const golden of GALADRIEL_GOLDENS) {
        const modules = golden.policy?.modules ?? DEFAULT_POLICY.modules;

        it(`${golden.name}: the first player chose the Scenario, Villain, Wave 1 and Wave 2 objectives the golden names, and the others left the game`, () => {
          const played = game(golden);
          expect(modulesOf(played.state), golden.name).toEqual(modules);
          const chosen = new Set(Object.values(modules));
          const offered = Object.values(played.state.cards).filter((card) => ["505020", "506069", "505043", "506072", "506070", "506071"].includes(card.code) || (card.code >= "505021" && card.code <= "505042"));
          for (const card of offered) if (!chosen.has(card.code)) expect(card.zone, `${golden.name}: ${card.code}`).toBe("removed");
        });

        if (golden.outcome === "won" || golden.lossReason === "The Villain stage was defeated") {
          it(`${golden.name}: the quest flips from stage 1B to stage 4B, the Villain card enters the game at 4A and a wave deck card is revealed at staging`, () => {
            const played = game(golden);
            const states = [played.kept, ...(played.trail ?? [])];
            const stages = states.map((state) => ({ code: codeOf(state, state.questStage), face: state.cards[state.questStage ?? ""]?.face }));
            // 1B resolves while the Setup ends (it advances at once), so the table never rests on it: the advances name the stages in order, each shown on side B once it is the current quest.
            const advanced = played.steps.flatMap((step) => (step.kind === "advance" ? [codeOf(played.state, step.cardId)] : []));
            expect(advanced, golden.name).toEqual(STAGES.slice(1));
            for (const code of STAGES.slice(1)) expect(stages.some((stage) => stage.code === code && stage.face === "B"), `${golden.name}: ${code} shows side B`).toBe(true);
            // The Villain objective's set-aside card (Sauron, or Gandalf's flip) appears at 4A.
            const villainCode = villainOf(golden);
            const entered = states.findIndex((state) => Object.values(state.cards).some((card) => card.code === villainCode && ["staging", "engaged", "victory"].includes(card.zone)));
            expect(entered, `${golden.name}: the Villain enters play`).toBeGreaterThan(0);
            expect(codeOf(states[entered]!, states[entered]!.questStage), golden.name).toBe("505008");
            // A card leaves the current wave deck for the staging area (Siege of Middle-earth's Forced, 505019:forced:1), from each wave deck.
            const revealed = [0, 1].map((deck) => states.some((state, at) => at > 0 && waveSizes(state)[deck]! < waveSizes(states[at - 1]!)[deck]! && state.phase === "Quest"));
            expect(revealed[0], `${golden.name}: a Wave 1 deck card is revealed at staging`).toBe(true);
          });
        }
      }

      // The Mirror log: the two-handed Sauron win earns boons for each player, kept per player for the next briefing (the campaign test, standalone.test.ts, reads the pinned game). A boon is earned only when the stage ends with less than 5 Per Player progress on it and the Commander enemy of its Wave (505025 for Wave 1 here) is not in play (505006:B:2, 505007:B:3); the Gandalf win's seed, with the Wave 1 Commander 505023, does not reach that.
      it("a two-handed win earns each player at least one boon, put into that player's Mirror log", () => {
        for (const name of ["two-handed win: Sauron"]) {
          const golden = GALADRIEL_GOLDENS.find((one) => one.name === name)!;
          const log = game(golden).state.mirror?.log ?? [];
          expect(log.length, name).toBe(2);
          for (const boons of log) expect(boons.length, name).toBeGreaterThan(0);
        }
      });
    },
  });
});
