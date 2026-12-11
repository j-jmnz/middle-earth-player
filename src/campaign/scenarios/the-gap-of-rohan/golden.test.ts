// Rules: rr.setup, rr.winning-the-game, rr.player-elimination, rr.threat-elimination-level, rr.quest-advancement, rr.forced, mec108.time-x, alep.frostbite, ltp.scoring (data/rules/entries.json).
import { describe, expect, it } from "vitest";

import { characters } from "../../../rules/combat/combat.ts";
import type { ScenarioState } from "../../../rules/core/state.ts";

import { REAL_CARDS, ROHAN_GOLDENS, playGolden, rohanWorld, type RohanDecks, type RohanGolden } from "../../../../test/scenarios/the-gap-of-rohan/game.ts";
import { loadAnyScenario, loadCampaign } from "../../../../scripts/data/load-scenarios.ts";
import { goldenSuite } from "../../../../test/harness/golden-suite.ts";

const cycle = loadCampaign("oaths-of-the-rohirrim");
const rohan = loadAnyScenario("the-gap-of-rohan");

const GALMOD = "303084";
const ESCORT = "303085";
const REARGUARD = "303087";
const SNOWBANK = "303088";
const STAGE_1 = "303097";
const STAGE_4 = "303100";
// The Frostbite value of each quest stage (303097:B:1 to 303100:B:1).
const FROSTBITE: Record<string, number> = { "303097": 1, "303098": 2, "303099": 2, "303100": 3 };

const codeOf = (state: ScenarioState, id: string): string => state.cards[id]?.code ?? "";
const cardOf = (state: ScenarioState, code: string) => Object.values(state.cards).find((card) => card.code === code);
const zoneOf = (state: ScenarioState, code: string) => Object.values(state.cards).filter((card) => card.code === code).map((card) => card.zone);
const counters = (state: ScenarioState): number => cardOf(state, GALMOD)?.resources ?? 0;
const stagedSnowbanks = (state: ScenarioState): number => state.staging.filter((id) => codeOf(state, id) === SNOWBANK).length;
const stageProgress = (state: ScenarioState): number => state.cards[state.questStage ?? ""]?.progress ?? 0;
const isSnowbankChoice = (state: ScenarioState): boolean => state.window?.kind === "choose" && state.window.options.length > 1 && state.window.options.every((id) => codeOf(state, id) === SNOWBANK);

// A permanent golden: whole standalone games of The Gap of Rohan played on the scenario's own policy (test/scenarios/the-gap-of-rohan/game.ts) on fixed seeds. A cycle has no Campaign Mode, so a win settles at once with a score and earns nothing.
// The heroes are stand-in heroes of big numbers (a Quest Action of Snowbank places a hero's printed Attack, and the Escort has defense 4), and the decks hold stand-in allies that Frostbite exhausts in place of a hero. The solo win with real cards
// holds the Learn to Play's tactics deck and Archet Alekeeper beside the stand-in allies: a deck of the pack's own three heroes has too little willpower to clear stage 1 against the Snowbanks before Gálmód's counters run out.
// The wins destroy the Escort once stage 4B holds 6 progress and no Snowbank is staged. The losses: the refresh phase removes the last time counter, a Dunlending Rearguard removes it, threat 50, and every hero dead. Update the snapshot only when the change is meant.
describe("The Gap of Rohan golden", () => {
  goldenSuite<RohanGolden, RohanDecks>({
    title: "The Gap of Rohan",
    file: new URL("./golden.json", import.meta.url).pathname,
    campaign: cycle,
    scenario: rohan,
    standalone: true,
    goldens: ROHAN_GOLDENS,
    world: rohanWorld,
    play: (golden, ctx) => playGolden(golden, ctx, { trail: true }),
    opening: {
      title: "starts at Giving Chase with Gálmód holding 7 time counters and a Snowbank for each player in the staging area, the Escort set aside, and the Frostbite choice of round 1 open",
      check(state, golden) {
        expect(state.cards[state.questStage ?? ""]?.code, golden.name).toBe(STAGE_1);
        expect(zoneOf(state, GALMOD), golden.name).toEqual(["staging"]);
        expect(counters(state), golden.name).toBe(7);
        expect(stagedSnowbanks(state), golden.name).toBe(golden.seatCount);
        expect(zoneOf(state, ESCORT), golden.name).toEqual(["setAside"]);
        expect(state.round, golden.name).toBe(1);
      },
    },
    wins: "wins when the Escort is destroyed on stage 4B with 6 progress and Gálmód is free, settles at once with a score and earns nothing",
    won(state, golden) {
      expect(state.cards[state.questStage ?? ""]?.code, golden.name).toBe(STAGE_4);
      expect(zoneOf(state, ESCORT), golden.name).toEqual(["victory"]);
      expect(zoneOf(state, GALMOD), golden.name).toEqual(["staging"]);
      expect(stageProgress(state), golden.name).toBeGreaterThanOrEqual(6);
      expect(stagedSnowbanks(state), golden.name).toBe(0);
    },
    lost(state, golden) {
      const seats = state.seats.slice(0, golden.seatCount);
      if (golden.threat) {
        expect(seats.every((seat) => seat.eliminated && seat.threat >= 50), golden.name).toBe(true);
      } else if (golden.lossReason === "No seats remain") {
        // Every hero is dead: no hero is left to a seat, and no seat was out on threat.
        expect(seats.every((seat) => seat.eliminated && seat.threat < 50 && seat.heroes.length === 0), golden.name).toBe(true);
      } else {
        expect(counters(state), golden.name).toBe(0);
        expect(zoneOf(state, GALMOD), golden.name).toEqual(["staging"]);
      }
    },
    checks({ game, world, opened }) {
      // Frostbite (303097:B:1) opens round 1: each seat chooses X characters to exhaust before the resource phase, with no action window; after the choices each seat holds exactly 1 exhausted character (stage 1's value).
      for (const golden of ROHAN_GOLDENS.filter((one) => one.decks !== "weak")) {
        it(`${golden.name}: Frostbite 1 opens round 1 with a choice for each seat`, () => {
          const played = game(golden);
          expect(opened(golden).round).toBe(1);
          // The second seat's Keep comes first in a two-handed game; the first window of round 1 is then the choice itself.
          const open = [played.kept, ...played.trail!].find((state) => state.round === 1 && state.window?.kind === "choose");
          expect(open?.phase).toBe("Resource");
          const first = played.trail!.findIndex((after) => after.phase === "Planning");
          expect(first).toBeGreaterThanOrEqual(golden.seatCount - 1);
          const after = played.trail![first]!;
          expect(after.round).toBe(1);
          for (let seat = 0; seat < golden.seatCount; seat += 1) {
            expect(characters(after, seat, world(golden).ctx.cards).filter((id) => after.cards[id]?.exhausted), `${golden.name} seat ${seat}`).toHaveLength(1);
          }
        });
      }
      // A stage reached in the middle of a round (quest resolution) applies its Frostbite from the next round: the Planning pass of the flip's own round shows the old stage's value, and the next round's the new stage's.
      // A character a card effect kept exhausted through the refresh phase (a shadow card of Stumble in the Snow) is no part of Frostbite: it counts from the round's first Resource state.
      for (const golden of ROHAN_GOLDENS.filter((one) => one.outcome === "won")) {
        it(`${golden.name}: a stage reached in the middle of a round applies its Frostbite from the next round, not at the flip`, () => {
          const played = game(golden);
          const cards = world(golden).ctx.cards;
          const states = [played.kept, ...played.trail!];
          const exhausted = (state: ScenarioState, seat: number) => characters(state, seat, cards).filter((id) => state.cards[id]?.exhausted).length;
          // What the round's Frostbite exhausted: the first Planning pass less the characters still exhausted when the round opened.
          const taken = (round: number, seat: number) => {
            const opening = states.find((state) => state.round === round && state.phase === "Resource")!;
            const planning = states.find((state) => state.round === round && state.phase === "Planning" && state.window?.kind === "pass")!;
            return { value: FROSTBITE[codeOf(planning, planning.questStage ?? "")] ?? 0, took: exhausted(planning, seat) - exhausted(opening, seat), ready: characters(opening, seat, cards).length - exhausted(opening, seat) };
          };
          const flips = played.trail!.flatMap((after, index) => {
            const before = index === 0 ? played.kept : played.trail![index - 1]!;
            return before.questStage !== after.questStage && before.round === after.round && after.phase !== "Resource" ? [index] : [];
          });
          expect(flips.length, golden.name).toBeGreaterThanOrEqual(2);
          expect(played.stepsBy!.some((steps) => steps.some((step) => step.kind === "exhaust")), `${golden.name}: Frostbite writes exhaust steps`).toBe(true);
          for (const index of flips) {
            const before = index === 0 ? played.kept : played.trail![index - 1]!;
            const round = played.trail![index]!.round;
            // The intent of the flip exhausts no character by Frostbite (a Snowbank's Quest Action may exhaust its hero as a cost): a Frostbite read at the flip would write exhaust steps in this very intent.
            expect((played.stepsBy![index] ?? []).filter((step) => step.kind === "exhaust"), `${golden.name} round ${round} at the flip`).toEqual([]);
            for (let seat = 0; seat < golden.seatCount; seat += 1) {
              const own = taken(round, seat);
              expect(own.took, `${golden.name} round ${round} seat ${seat}`).toBe(Math.min(FROSTBITE[codeOf(before, before.questStage ?? "")] ?? 0, own.ready));
              const next = taken(round + 1, seat);
              expect(next.took, `${golden.name} round ${round + 1} seat ${seat}`).toBe(Math.min(next.value, next.ready));
            }
          }
        });
      }
      // The win: the attack that destroys the Escort comes with stage 4B at 6 progress or more and no Snowbank staged; the game ends at that intent.
      for (const golden of ROHAN_GOLDENS.filter((one) => one.outcome === "won")) {
        it(`${golden.name}: the last attack destroys the Escort with 6 progress on stage 4B and no Snowbank staged`, () => {
          const played = game(golden);
          const last = played.trail!.length - 1;
          const before = played.trail![last - 1]!;
          expect(played.intents[last]!.type).toBe("DeclareAttackers");
          expect(zoneOf(before, ESCORT)).toEqual(["staging"]);
          expect(stageProgress(before)).toBeGreaterThanOrEqual(6);
          expect(stagedSnowbanks(before)).toBe(0);
          expect(zoneOf(played.state, ESCORT)).toEqual(["victory"]);
        });
      }
      // An attack on the Escort with 2 or more Snowbanks staged: its damage is progress on the copies, the player chooses the copy for each point (one question each), a copy with 3 progress leaves, and the Escort keeps its damage.
      for (const golden of ROHAN_GOLDENS.filter((one) => one.name.includes("Snowbanks") || one.name.includes("Easy"))) {
        it(`${golden.name}: attacking the Escort with 2 or more Snowbanks staged asks which copy takes each point`, () => {
          const played = game(golden);
          const attack = played.intents.findIndex((intent, index) => {
            const before = index === 0 ? played.kept : played.trail![index - 1]!;
            return intent.type === "DeclareAttackers" && codeOf(before, intent.enemyId) === ESCORT && stagedSnowbanks(before) >= 2;
          });
          expect(attack).toBeGreaterThan(0);
          const staged = stagedSnowbanks(played.trail![attack - 1]!);
          // The attack's own intents: from the declaration to the next attack declared or declined, so a later attack's questions and damage never count for this one.
          const next = played.intents.findIndex((intent, index) => index > attack && (intent.type === "DeclareAttackers" || intent.type === "DeclineAttack"));
          const window = played.trail!.slice(attack, next < 0 ? undefined : next);
          // The questions follow the attack: each is a choice among Snowbank copies, answered by the policy with a copy of its own, until one copy or none is left to choose from.
          expect(window.filter(isSnowbankChoice).length, golden.name).toBeGreaterThanOrEqual(1);
          expect(window.find((state) => stagedSnowbanks(state) < staged), golden.name).toBeDefined();
          // The conversion: the damage became progress on the copies (their total rose by the points placed), and the Escort kept its damage.
          const before = played.trail![attack - 1]!;
          const progress = (state: ScenarioState) => Object.values(state.cards).filter((card) => card.code === SNOWBANK).reduce((sum, card) => sum + card.progress, 0);
          const end = window.at(-1)!;
          expect(progress(end), golden.name).toBeGreaterThan(progress(before));
          expect(cardOf(end, ESCORT)?.damage ?? 0, golden.name).toBe(cardOf(before, ESCORT)?.damage ?? 0);
        });
      }
      // The real cards: the solo win with real cards plays at least 3 of them (the heroes' resources pay their costs).
      for (const golden of ROHAN_GOLDENS.filter((one) => one.decks === "mixed")) {
        it(`${golden.name}: plays real cards`, () => {
          const played = game(golden);
          const real = played.intents.flatMap((intent) => (intent.type === "PlayCard" && REAL_CARDS.includes(played.state.cards[intent.cardId]?.code ?? "") ? [played.state.cards[intent.cardId]!.code] : []));
          expect(real.length, `${golden.name}: ${real.join(",")}`).toBeGreaterThanOrEqual(3);
        });
      }
      // The Time losses: a refresh-phase loss leaves Gálmód with a counter when the encounter phase ends; a Rearguard loss takes the last counter as the encounter phase ends, with a Rearguard in the staging area, and loses at once.
      for (const golden of ROHAN_GOLDENS.filter((one) => one.lossReason === "The last time counter left Gálmód")) {
        it(`${golden.name}: the last counter leaves ${golden.rearguard ? "at the end of the encounter phase" : "in the refresh phase"}`, () => {
          const played = game(golden);
          const trail = played.trail!;
          const ended = trail.findLastIndex((state, index) => state.phase !== "Encounter" && (index === 0 ? played.kept : trail[index - 1]!).phase === "Encounter");
          expect(ended).toBeGreaterThan(0);
          if (golden.rearguard) {
            expect(ended, golden.name).toBe(trail.length - 1);
            expect(counters(trail[ended - 1]!), golden.name).toBeGreaterThanOrEqual(1);
            expect(trail[ended - 1]!.staging.some((id) => codeOf(trail[ended - 1]!, id) === REARGUARD), golden.name).toBe(true);
            expect(counters(played.state), golden.name).toBe(0);
          } else {
            expect(played.state.phase, golden.name).toBe("End of round");
            expect(counters(trail[ended]!), golden.name).toBeGreaterThanOrEqual(1);
            expect(counters(played.state), golden.name).toBe(0);
          }
        });
      }
    },
  });
});
