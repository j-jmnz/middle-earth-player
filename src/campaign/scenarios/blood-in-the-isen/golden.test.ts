// Rules: rr.setup, rr.winning-the-game, rr.player-elimination, rr.threat-elimination-level, rr.quest-advancement, rr.engaged, rr.cannot, rr.search, rr.replacement-effects, ltp.scoring (data/rules/entries.json).
import { describe, expect, it } from "vitest";

import type { EngineStep } from "../../../rules/core/intents.ts";
import type { ScenarioState } from "../../../rules/core/state.ts";
import { legalIntents } from "../../../rules/engine/reduce.ts";

import { BLOODISEN_GOLDENS, playGolden, bloodisenWorld, type BloodisenDecks, type BloodisenGolden } from "../../../../test/scenarios/blood-in-the-isen/game.ts";
import { loadAnyScenario, loadCampaign } from "../../../../scripts/data/load-scenarios.ts";
import { goldenSuite } from "../../../../test/harness/golden-suite.ts";

const cycle = loadCampaign("oaths-of-the-rohirrim");
const bloodisen = loadAnyScenario("blood-in-the-isen");

const EALDWULF = "306192";
const FORDS = "306193";
const GRIMREDE = "306194";
const WEST_BANK = "306195";
const RENEGADE = "306196";
const CHAOS = "306206";
const STAGE_1 = "306207";
const STAGE_2 = "306208";
const STAGE_3 = "306209";

const codeOf = (state: ScenarioState, id: string | null | undefined): string => state.cards[id ?? ""]?.code ?? "";
const cardOf = (state: ScenarioState, code: string) => Object.values(state.cards).find((card) => card.code === code);
const stageOf = (state: ScenarioState): string => codeOf(state, state.questStage);
const progressOf = (state: ScenarioState): number => state.cards[state.questStage ?? ""]?.progress ?? 0;
const fordsSteps = (steps: readonly EngineStep[]) => steps.flatMap((step) => (step.kind === "fordsTokens" ? [step] : []));
const heroSeat = (state: ScenarioState, id: string): number => state.seats.findIndex((seat) => seat.heroes.includes(id));

// A permanent golden: whole standalone games of Blood in the Isen played on the scenario's own policy (test/scenarios/blood-in-the-isen/game.ts) on fixed seeds. A cycle has no Campaign Mode, so a win settles at once with a score and
// earns nothing. The wins keep West Bank out of reach until the Fords objective holds its 10 tokens (the cap is reached and the placements after it are cut), answer Grimrede's tax both ways, destroy Grimrede with the last quest point of
// stage 2B, flip the Fords on stage 3, and win by destroying Ealdwulf in the combat phase. The losses: every seat out on threat 50 and every hero dead (two-handed). Update the snapshot only when the change is meant.
describe("Blood in the Isen golden", () => {
  goldenSuite<BloodisenGolden, BloodisenDecks>({
    title: "Blood in the Isen",
    file: new URL("./golden.json", import.meta.url).pathname,
    campaign: cycle,
    scenario: bloodisen,
    standalone: true,
    goldens: BLOODISEN_GOLDENS,
    world: bloodisenWorld,
    play: (golden, ctx) => playGolden(golden, ctx, { trail: true }),
    guard: 80,
    opening: {
      title: "starts at Crossing the Fords with the Fords objective, Grimrede and West Bank in the staging area, Ealdwulf set aside, and each other player's searched enemy in the staging area",
      check(state, golden) {
        expect(stageOf(state), golden.name).toBe(STAGE_1);
        expect(cardOf(state, FORDS)?.zone, golden.name).toBe("staging");
        expect(cardOf(state, FORDS)?.face, golden.name).not.toBe("B");
        expect(cardOf(state, FORDS)?.resources, golden.name).toBe(0);
        expect(cardOf(state, GRIMREDE)?.zone, golden.name).toBe("staging");
        expect(cardOf(state, WEST_BANK)?.zone, golden.name).toBe("staging");
        expect(cardOf(state, EALDWULF)?.zone, golden.name).toBe("setAside");
        // Alone there is no search; each other player adds one enemy (the encounter deck is then shuffled).
        const enemies = state.staging.filter((id) => ![FORDS, GRIMREDE, WEST_BANK].includes(codeOf(state, id)));
        expect(enemies, golden.name).toHaveLength(golden.seatCount - 1);
      },
    },
    wins: "wins when Ealdwulf is destroyed on stage 3B, settles at once with a score and earns nothing",
    won(state, golden, world) {
      // The verdict is at once: no window is open and the engine offers no intent.
      expect(legalIntents(state, world.ctx), golden.name).toEqual([]);
      expect(stageOf(state), golden.name).toBe(STAGE_3);
      expect(cardOf(state, EALDWULF)?.zone, golden.name).toBe("victory");
      expect(cardOf(state, GRIMREDE)?.zone, golden.name).toBe("victory");
      expect(cardOf(state, FORDS)?.face, golden.name).toBe("B");
      expect(state.window, golden.name).toBeNull();
    },
    lost(state, golden, world) {
      expect(legalIntents(state, world.ctx), golden.name).toEqual([]);
      const seats = state.seats.slice(0, golden.seatCount);
      if (golden.decks === "weak") expect(seats.every((seat) => seat.eliminated && seat.threat >= 50), golden.name).toBe(true);
      else expect(seats.every((seat) => seat.eliminated && seat.threat < 50 && seat.heroes.length === 0), golden.name).toBe(true);
      expect(state.window, golden.name).toBeNull();
    },
    checks({ game }) {
      const wins = BLOODISEN_GOLDENS.filter((golden) => golden.outcome === "won");
      const parts = (golden: BloodisenGolden) => {
        const played = game(golden);
        return { played, states: [played.kept, ...played.trail!], steps: played.stepsBy! };
      };

      for (const golden of wins) {
        it(`${golden.name}: the Fords cap holds, the placements after it are cut, and the tax is answered both ways`, () => {
          const { played, states, steps } = parts(golden);
          const placed = steps.flatMap((one, at) => fordsSteps(one).flatMap((step) => (step.how === "placed" ? [{ at, step }] : [])));
          // West Bank's cap of 10 and, once it is explored, stage 2B's cap of 15 never let the objective on side A hold more.
          for (const { at, step } of placed) {
            const fords = states[at + 1]!.cards[step.cardId]!;
            if (fords.face !== "B") expect(fords.resources, golden.name).toBeLessThanOrEqual(stageOf(states[at]!) === STAGE_2 ? 15 : 10);
          }
          const capped = placed.filter(({ step }) => step.cap != null);
          expect(capped.some(({ step }) => step.cap === 10 && step.amount < (step.asked ?? 0)), golden.name).toBe(true);
          if (golden.seatCount === 1 && golden.seed === 2 && golden.difficulty === "Normal") expect(capped.some(({ step }) => step.cap === 15), golden.name).toBe(true);
          // The tax: "pay" puts 1 damage on an undamaged character of each player and then places the 3 tokens; "reduce" places 1 fewer.
          const pays = played.intents.flatMap((intent, at) => (intent.type === "Choose" && intent.optionId === "pay" ? [at] : []));
          const reduces = played.intents.flatMap((intent, at) => (intent.type === "Choose" && intent.optionId === "reduce" ? [at] : []));
          expect(pays.length, golden.name).toBeGreaterThan(0);
          expect(reduces.length, golden.name).toBeGreaterThan(0);
          for (const at of pays) {
            const next = steps.findIndex((one, index) => index >= at && fordsSteps(one).some((step) => step.how === "placed"));
            const placedStep = fordsSteps(steps[next]!).find((step) => step.how === "placed")!;
            expect(placedStep.reduced, golden.name).toBeUndefined();
            expect(placedStep.asked, golden.name).toBe(3);
            const hurt = new Set(steps.slice(at, next + 1).flatMap((one) => one.flatMap((step) => (step.kind === "damage" && step.amount === 1 ? [heroSeat(states[at]!, step.targetId)] : []))));
            hurt.delete(-1);
            expect([...hurt].sort(), golden.name).toEqual(Array.from({ length: golden.seatCount }, (_, seat) => seat));
          }
          for (const at of reduces) {
            const step = fordsSteps(steps[at]!).find((one) => one.how === "placed");
            expect(step?.reduced, golden.name).toBe(true);
            expect(step?.asked, golden.name).toBe(3);
          }
        });

        it(`${golden.name}: Grimrede is destroyed with the last quest point of stage 2B and the stage advances`, () => {
          const { states, steps } = parts(golden);
          const dies = states.findIndex((state, at) => at > 0 && cardOf(state, GRIMREDE)?.zone === "victory" && cardOf(states[at - 1]!, GRIMREDE)?.zone !== "victory");
          expect(dies, golden.name).toBeGreaterThan(0);
          const before = states[dies - 1]!;
          expect(stageOf(before), golden.name).toBe(STAGE_2);
          expect(cardOf(before, GRIMREDE)?.zone, golden.name).toBe("engaged");
          // His damage built up past his 6 hit points while the stage had quest points left (he is not destroyed then); the last quest point destroys him.
          expect(cardOf(before, GRIMREDE)!.damage, golden.name).toBeGreaterThanOrEqual(6);
          expect(progressOf(before), golden.name).toBeLessThan(10);
          expect(steps[dies - 1]!.some((step) => step.kind === "destroy" && step.targetId === cardOf(before, GRIMREDE)!.id), golden.name).toBe(true);
          for (const state of states.slice(0, dies)) expect(cardOf(state, GRIMREDE)?.zone, golden.name).not.toBe("victory");
          // The stage advances in the same intent, or once the response window that quest resolution opens is closed.
          const advanced = states.findIndex((state, at) => at >= dies && stageOf(state) === STAGE_3);
          expect(advanced - dies, golden.name).toBeLessThanOrEqual(1);
        });

        it(`${golden.name}: stage 3 reveals Ealdwulf and flips the Fords with their tokens, the tokens move to Ealdwulf and he is attacked down`, () => {
          const { played, states, steps } = parts(golden);
          const at = states.findIndex((state, index) => index > 0 && stageOf(state) === STAGE_3 && stageOf(states[index - 1]!) !== STAGE_3);
          expect(at, golden.name).toBeGreaterThan(0);
          const before = states[at - 1]!;
          const after = states[at]!;
          // The reveal ends the quest phase, adds Ealdwulf to the staging area (not revealed) and turns the Fords over, keeping every token.
          expect(before.phase, golden.name).toBe("Quest");
          expect(after.phase, golden.name).toBe("Travel");
          expect(cardOf(before, EALDWULF)?.zone, golden.name).toBe("setAside");
          expect(cardOf(after, EALDWULF)?.zone, golden.name).toBe("staging");
          expect(cardOf(before, FORDS)?.face, golden.name).not.toBe("B");
          expect(cardOf(after, FORDS)?.face, golden.name).toBe("B");
          expect(cardOf(after, FORDS)?.resources, golden.name).toBe(cardOf(before, FORDS)?.resources);
          expect(steps[at - 1]!.some((step) => step.kind === "flipsOver" && step.cardId === cardOf(after, FORDS)!.id), golden.name).toBe(true);
          // Each other player searched for a Rohan Renegade and engaged it: it came into play engaged with that player (not the first player), with no shadow card dealt now.
          const engaged = steps[at - 1]!.flatMap((step) => (step.kind === "engage" && codeOf(after, step.enemyId) === RENEGADE ? [step] : []));
          expect(engaged.length, golden.name).toBe(golden.seatCount - 1);
          for (const step of engaged) expect(step.seat, golden.name).not.toBe(before.firstPlayer);
          // From then on every token removed from Hasty Pursuit moves to Ealdwulf, whose hit points grow by 2 for each; before it none moved.
          const moves = steps.flatMap((one, index) => (index >= at ? fordsSteps(one).filter((step) => step.how === "moved") : []));
          expect(moves.length, golden.name).toBeGreaterThan(0);
          for (const step of moves) expect(codeOf(states.at(-1)!, step.to), golden.name).toBe(EALDWULF);
          expect(steps.slice(0, at - 1).flatMap(fordsSteps).some((step) => step.how === "moved"), golden.name).toBe(false);
          const ealdwulf = cardOf(states.at(-1)!, EALDWULF)!;
          expect(ealdwulf.resources, golden.name).toBe(moves.reduce((sum, step) => sum + step.amount, 0));
          expect(ealdwulf.damage, golden.name).toBeGreaterThanOrEqual(8 + 2 * ealdwulf.resources);
          // A player engages Ealdwulf only after the stage 3 quest points are in (he cannot be optionally engaged before), and a declared attack of the combat phase destroys him.
          const engagedAt = states.findIndex((state, index) => index > at && cardOf(state, EALDWULF)?.zone === "engaged");
          expect(engagedAt, golden.name).toBeGreaterThan(at);
          expect(progressOf(states[engagedAt - 1]!), golden.name).toBeGreaterThanOrEqual(12);
          const last = played.intents.at(-1)!;
          expect(last.type, golden.name).toBe("DeclareAttackers");
          expect(codeOf(states.at(-2)!, last.type === "DeclareAttackers" ? last.enemyId : null), golden.name).toBe(EALDWULF);
          expect(states.at(-2)!.phase, golden.name).toBe("Combat");
        });
      }

      const two = wins.find((golden) => golden.seatCount === 2)!;
      it(`${two.name}: a Rohan Renegade's shadow moves Grimrede to the next player and he is back with the first player at once, before his immediate attack`, () => {
        const { states, steps } = parts(two);
        const grimrede = cardOf(states.at(-1)!, GRIMREDE)!.id;
        const at = steps.findIndex((one) => one.filter((step) => step.kind === "engage" && step.enemyId === grimrede).length >= 2);
        expect(at, two.name).toBeGreaterThanOrEqual(0);
        const moves = steps[at]!.flatMap((step) => (step.kind === "engage" && step.enemyId === grimrede ? [step.seat] : []));
        expect(moves, two.name).toHaveLength(2);
        const first = states[at + 1]!.firstPlayer;
        expect(moves[0], two.name).not.toBe(first);
        expect(moves[1], two.name).toBe(first);
        expect(states[at + 1]!.seats[first]!.engaged.includes(grimrede), two.name).toBe(true);
        // The immediate attack is made against the first player he is engaged with, in the intents that follow.
        const attack = steps.slice(at + 1, at + 4).flatMap((one) => one.flatMap((step) => (step.kind === "attack" && step.side === "enemy" && step.enemyId === grimrede ? [step.seat] : [])));
        expect(attack[0], two.name).toBe(first);
        // He follows the first player token: engaged with each seat in turn while stage 2B is current.
        const seats = new Set(states.filter((state) => stageOf(state) === STAGE_2).flatMap((state) => state.seats.flatMap((seat, index) => (seat.engaged.includes(grimrede) ? [index] : []))));
        expect(seats.size, two.name).toBe(2);
      });

      const easy = wins.find((golden) => golden.difficulty === "Easy")!;
      it(`${easy.name}: Chaos and Confusion makes an engaged Dunland enemy's Forced effect resolve twice, once for each enemy in a phase`, () => {
        const { states, steps } = parts(easy);
        const repeats = steps.flatMap((one, at) => {
          const engage = one.find((step) => step.kind === "engage");
          if (!engage || engage.kind !== "engage") return [];
          const forced = one.filter((step) => step.kind === "push" && step.frame === "forced" && step.cardId === engage.enemyId);
          return forced.length >= 2 ? [{ at, enemy: engage.enemyId }] : [];
        });
        expect(repeats.length, easy.name).toBeGreaterThan(0);
        for (const { at, enemy } of repeats) {
          expect(cardOf(states[at]!, CHAOS)?.zone, easy.name).toBe("staging");
          const again = repeats.filter((other) => other.enemy === enemy && states[other.at]!.round === states[at]!.round && states[other.at]!.phase === states[at]!.phase);
          expect(again, easy.name).toHaveLength(1);
        }
      });
    },
  });
});
