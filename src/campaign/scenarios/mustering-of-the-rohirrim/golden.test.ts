// Rules: rr.setup, rr.winning-the-game, rr.player-elimination, rr.threat-elimination-level, rr.quest-advancement, rr.objective-cards, rr.when, rr.constant-ability, rr.engaged, ltp.scoring (data/rules/entries.json).
import { describe, expect, it } from "vitest";

import type { ScenarioState } from "../../../rules/core/state.ts";
import { legalIntents } from "../../../rules/engine/reduce.ts";

import { ROHIRRIM_GOLDENS, playGolden, rohirrimWorld, type RohirrimDecks, type RohirrimGolden } from "../../../../test/scenarios/mustering-of-the-rohirrim/game.ts";
import { loadAnyScenario, loadCampaign } from "../../../../scripts/data/load-scenarios.ts";
import { goldenSuite } from "../../../../test/harness/golden-suite.ts";
import { toldBy } from "../../../../test/scenarios/mustering-of-the-rohirrim/last-move.ts";

const cycle = loadCampaign("oaths-of-the-rohirrim");
const rohirrim = loadAnyScenario("mustering-of-the-rohirrim");

const STAGE_1 = "305179";
const STAGE_3 = "305181";
const ISEN = "305168";
const DEEPING_STREAM = "305169";
const MASSING = ["305155", "305156", "305157", "305158", "305159"];
const ASSASSINS = ["305161", "305162", "305163"];
const TRAITORS = ["305170", "305171", "305172", "305173"];
const SIDE_QUESTS = ["305165", "305166", "305167"];
const HOST = "305165";
const FOLCWINE = "305166";
const BITTER_BETRAYAL = "305157";
const ATTACK_WINDOWS = new Set(["defense", "chooseEnemy", "archery", "playerAttack"]);

const codeOf = (state: ScenarioState, id: string | null | undefined): string => state.cards[id ?? ""]?.code ?? "";
const cardsOf = (state: ScenarioState, ...codes: string[]) => Object.values(state.cards).filter((card) => codes.includes(card.code));
const damageOnIsen = (state: ScenarioState): number => cardsOf(state, ISEN)[0]?.damage ?? 0;
const massingLeft = (state: ScenarioState): number => cardsOf(state, ...MASSING).filter((card) => card.zone === "setAside").length;
const states = (played: { kept: ScenarioState; trail?: ScenarioState[] }): ScenarioState[] => [played.kept, ...played.trail!];

// A permanent golden: whole standalone games of Mustering of the Rohirrim played on the scenario's own policy (test/scenarios/mustering-of-the-rohirrim/game.ts) on fixed seeds. A cycle has no Campaign Mode, so a win settles at once with a score and earns nothing.
// The players choose a threat raise over a token on Massing at the Isen (the first game takes every token), reveal and defeat the three Mustering side quests, engage every enemy and attack each with a hero, and fill stage 3B once no Assassin is in play. The losses: every seat
// out on threat 50, every hero dead (two-handed) and the Massing deck empty at a reveal. Update the snapshot only when the change is meant.
describe("Mustering of the Rohirrim golden", () => {
  goldenSuite<RohirrimGolden, RohirrimDecks>({
    title: "Mustering of the Rohirrim",
    file: new URL("./golden.json", import.meta.url).pathname,
    campaign: cycle,
    scenario: rohirrim,
    standalone: true,
    goldens: ROHIRRIM_GOLDENS,
    world: rohirrimWorld,
    play: (golden, ctx) => playGolden(golden, ctx, { trail: true }),
    opening: {
      title: "starts at Rohan Gathers with Massing at the Isen in the staging area, Deeping-stream active, a Traitor in the staging area for each player, and the Massing cards, Orc-host Remnant, Irensaga, the Assassins and the Mustering side quests set aside",
      check(state, golden) {
        expect(codeOf(state, state.questStage), golden.name).toBe(STAGE_1);
        expect(codeOf(state, state.activeLocation), golden.name).toBe(DEEPING_STREAM);
        expect(cardsOf(state, ISEN)[0]?.zone, golden.name).toBe("staging");
        // Stage 1B's first question (a token or a reveal) is the only thing that may have put a token on it yet: at most one for each player.
        expect(damageOnIsen(state), golden.name).toBeLessThanOrEqual(golden.seatCount);
        const staged = cardsOf(state, ...TRAITORS).filter((card) => card.zone === "staging");
        expect(staged, golden.name).toHaveLength(golden.seatCount);
        expect(new Set(staged.map((card) => card.code)).size, golden.name).toBe(golden.seatCount);
        const away = cardsOf(state, ...MASSING, "305160", ...ASSASSINS, "305164", ...SIDE_QUESTS);
        expect(away.every((card) => card.zone === "setAside"), golden.name).toBe(true);
        expect(away, golden.name).toHaveLength(13);
        expect(massingLeft(state), golden.name).toBe(5);
      },
    },
    wins: "wins when stage 3B is filled with no Assassin in play, after the three Mustering side quests flipped, and settles at once with a score and earns nothing",
    won(state, golden, world) {
      // The verdict is at once: no window is open and the engine offers no intent.
      expect(legalIntents(state, world.ctx), golden.name).toEqual([]);
      expect(codeOf(state, state.questStage), golden.name).toBe(STAGE_3);
      expect(state.cards[state.questStage ?? ""]?.face, golden.name).toBe("B");
      // No Assassin enemy is in play; every Mustering side quest shows its side B and stays in play.
      expect(cardsOf(state, ...ASSASSINS).every((card) => card.zone === "setAside" || card.zone === "victory" || card.zone === "encounterDiscard"), golden.name).toBe(true);
      for (const quest of cardsOf(state, ...SIDE_QUESTS)) {
        expect(quest.face, golden.name).toBe("B");
        expect(["play", "staging", "attached"], golden.name).toContain(quest.zone);
      }
    },
    lost(state, golden, world) {
      expect(legalIntents(state, world.ctx), golden.name).toEqual([]);
      expect(state.window, golden.name).toBeNull();
      const seats = state.seats.slice(0, golden.seatCount);
      if (golden.decks === "weak") expect(seats.every((seat) => seat.eliminated && seat.threat >= 50), golden.name).toBe(true);
      else if (golden.decks === "brittle") expect(seats.every((seat) => seat.eliminated && seat.threat < 50 && seat.heroes.length === 0), golden.name).toBe(true);
      else {
        // The Massing deck was empty when 5 tokens called for a card: the 5 tokens came off first, and no Massing card is left.
        expect(seats.some((seat) => !seat.eliminated), golden.name).toBe(true);
        expect(massingLeft(state), golden.name).toBe(0);
        expect(damageOnIsen(state), golden.name).toBeLessThan(5);
      }
    },
    checks({ game, world }) {
      const wins = ROHIRRIM_GOLDENS.filter((golden) => golden.outcome === "won");
      const solo = wins[0]!;
      const together = wins[1]!;

      it(`${solo.name}: the 5th token placed inside an attack reveals its Massing card only when the attack has ended, so the attack goes on once (305168:A:2)`, () => {
        const all = states(game(solo));
        const full = all.findIndex((state) => damageOnIsen(state) >= 5 && state.window != null && ATTACK_WINDOWS.has(state.window.kind));
        expect(full, "a token reaches 5 while an attack window is open").toBeGreaterThan(0);
        const drop = all.findIndex((state, at) => at > full && damageOnIsen(state) < 5);
        expect(drop).toBeGreaterThan(full);
        // The tokens stay at 5 and no card is revealed while the attack goes on; the intent that ends it removes the 5 tokens and reveals one Massing card.
        for (const state of all.slice(full, drop)) expect(damageOnIsen(state)).toBeGreaterThanOrEqual(5);
        expect(damageOnIsen(all[drop - 1]!)).toBeGreaterThanOrEqual(5);
        // The attack the token fell in is still open while the count stands at 5, and over when the tokens come off.
        expect(all[full]!.pendingAttack).not.toBeNull();
        expect(all[drop]!.pendingAttack).toBeNull();
        // The card leaves the Massing deck once the reveal has resolved, at the drop or a step later.
        expect(all.slice(drop).some((state) => massingLeft(state) === massingLeft(all[full]!) - 1)).toBe(true);
        expect(all[drop - 1]!.window?.kind === "defense" || all[drop - 1]!.window?.kind === "choose" || all[drop - 1]!.window?.kind === "chooseEnemy").toBe(true);
      });

      for (const golden of wins) {
        it(`${golden.name}: each Mustering side quest flips into its objective, which stays in play (305180:B:2)`, () => {
          const all = states(game(golden));
          const last = all.at(-1)!;
          for (const code of SIDE_QUESTS) {
            const at = all.findIndex((state) => cardsOf(state, code)[0]?.face === "B");
            expect(at, code).toBeGreaterThan(0);
            expect(cardsOf(all[at - 1]!, code)[0]?.face, code).not.toBe("B");
            // The flip leaves it in the staging area, a player's area or on a hero, never the victory display, and it is still there at the end.
            expect(["play", "staging", "attached"], code).toContain(cardsOf(all[at]!, code)[0]?.zone);
            expect(["play", "staging", "attached"], code).toContain(cardsOf(last, code)[0]?.zone);
          }
          // Host of Rohan is the first player's ally; Folcwine hangs on a hero.
          const host = cardsOf(last, HOST)[0]!;
          expect(host.zone).toBe("play");
          expect(host.controller).toBe(last.firstPlayer);
          const folcwine = cardsOf(last, FOLCWINE)[0]!;
          expect(last.cards[folcwine.host ?? ""] == null ? false : last.seats.some((seat) => seat.heroes.includes(folcwine.host ?? ""))).toBe(true);
        });
        it(`${golden.name}: Road to Ruin's objective is used: Folcwine's Action is triggered (305166:B:2)`, () => {
          const played = game(golden);
          expect(played.intents.some((intent) => intent.type === "Trigger" && intent.effectId === "305166:action:1")).toBe(true);
        });
      }

      it(`${solo.name}: Host of Rohan's Action is triggered (305165:B:4)`, () => {
        expect(game(solo).intents.some((intent) => intent.type === "Trigger" && intent.effectId === "305165:action:1")).toBe(true);
      });

      it(`${together.name}: an Assassin engaged with one player moves to the other (305161:A:1, 305162:A:1, 305163:A:1)`, () => {
        const all = states(game(together));
        const moved = all.some((state, at) => at > 0 && Object.values(state.cards).some((card) => {
          const before = all[at - 1]!.cards[card.id];
          return ASSASSINS.includes(card.code) && before?.zone === "engaged" && card.zone === "engaged" && before.controller != null && card.controller != null && before.controller !== card.controller;
        }));
        expect(moved).toBe(true);
      });

      for (const golden of [solo, together]) {
        it(`${golden.name}: the last move's line leads with each Massing reveal, and Bitter Betrayal's lines come with its reveal (305168:A:2, 305157:A:1)`, () => {
          const played = game(golden);
          const told = toldBy(played.kept, played.trail!, played.stepsBy!, world(golden).ctx);
          const reveals = told.filter((move) => massingLeft(move.after) < massingLeft(move.before));
          expect(reveals.length).toBeGreaterThan(0);
          for (const move of reveals) {
            // The engine step cites the card's own line, not the staging step's rule; the line leads with the Massing beat.
            expect(move.steps.find((step) => step.kind === "reveal" && MASSING.includes(codeOf(move.after, step.cardId)))).toMatchObject({ cause: { line: "305168:A:2" } });
            expect(move.full?.title).toBe("Massing at the Isen");
            expect(move.lean?.title ?? "Massing at the Isen").toBe("Massing at the Isen");
          }
          // Bitter Betrayal's group is told from the intent that reveals it on (its allies turn and leave while its frame waits on the stack), never before.
          // The lean telling is never cut; the full one keeps its first lines only.
          // As the lead group it is the line's title, else a line of its own.
          const group = (move: (typeof told)[number]) => move.lean?.title === "Bitter Betrayal" || move.lean?.lines.some((line) => line.text === "Bitter Betrayal") === true;
          const revealed = told.findIndex((move) => cardsOf(move.before, BITTER_BETRAYAL)[0]?.zone === "setAside" && cardsOf(move.after, BITTER_BETRAYAL)[0]?.zone !== "setAside");
          expect(revealed).toBeGreaterThanOrEqual(0);
          expect(told.slice(0, revealed).some(group)).toBe(false);
          const first = told.findIndex(group);
          expect(first).toBeGreaterThanOrEqual(revealed);
          expect(told.slice(first).some((move) => move.lean?.lines.some((line) => line.text.includes("turns on")))).toBe(true);
        });

        it(`${golden.name}: Bitter Betrayal, once resolved, goes to the victory display and leaves no ally of its own attack in play (305157:A:1)`, () => {
          const all = states(game(golden));
          const at = all.findIndex((state) => cardsOf(state, BITTER_BETRAYAL)[0]?.zone === "victory");
          expect(at).toBeGreaterThan(0);
          // No ally is removed from the game before Bitter Betrayal resolves; each one removed after it was an enemy in the staging area in the state before.
          for (let index = 1; index < all.length; index += 1) {
            const fresh = all[index]!.removed.filter((id) => !all[index - 1]!.removed.includes(id) && all[index]!.cards[id]?.code === "ally1");
            if (index < at) expect(fresh, `step ${index}`).toEqual([]);
            for (const id of fresh) expect(all[index - 1]!.cards[id]?.zone, `ally ${id}`).toBe("staging");
          }
          expect(all.at(-1)!.removed.some((id) => all.at(-1)!.cards[id]?.code === "ally1")).toBe(true);
        });
      }
    },
  });
});
