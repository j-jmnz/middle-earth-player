// Rules: rr.setup, rr.winning-the-game, rr.player-elimination, rr.threat-elimination-level, rr.guarded, alep.vast, alep.faq-300071, ltp.scoring (data/rules/entries.json).
import { describe, expect } from "vitest";

import type { ScenarioState } from "../../../rules/core/state.ts";

import { IRE_GOLDENS, playGolden, ireWorld, type IreDecks, type IreGolden } from "../../../../test/scenarios/the-horse-lords-ire/game.ts";
import { loadAnyScenario, loadCampaign } from "../../../../scripts/data/load-scenarios.ts";
import { goldenSuite } from "../../../../test/harness/golden-suite.ts";

const cycle = loadCampaign("oaths-of-the-rohirrim");
const ire = loadAnyScenario("the-horse-lords-ire");
const zoneOf = (state: ScenarioState, code: string) => Object.values(state.cards).filter((card) => card.code === code).map((card) => card.zone);
const MOUNTS = ["300072", "300073", "300074"];

// A permanent golden: whole standalone games of The Horse Lord's Ire played by the auto-player (test/scenarios/the-horse-lords-ire/game.ts) on fixed seeds. A cycle has no Campaign Mode, so a win settles at once with a score and earns nothing.
// The wins use the allied decks (a stand-in ally to defend with: on stage 3B every attack must be defended, or a Saddle-slasher shadow forces a Mount onto an enemy, which loses the game). The losses are a Mount guarded by an enemy on stage 3B (solo on Easy
// and two-handed on Normal, which also plays the other seat's Setup discard), every player's threat at 50 and every hero dead. Update the snapshot only when the change is meant.
describe("The Horse Lord's Ire golden", () => {
  goldenSuite<IreGolden, IreDecks>({
    title: "The Horse Lord's Ire",
    file: new URL("./golden.json", import.meta.url).pathname,
    campaign: cycle,
    scenario: ire,
    standalone: true,
    goldens: IRE_GOLDENS,
    world: ireWorld,
    play: playGolden,
    opening: {
      title: "starts at Thieves and Coursers with Stolen Steeds, Flinthoof and Brightmane in the staging area (each Mount guarded), Thruk, Felaróf and the 8 Orc-host enemies set aside, and a location or enemy added to the staging area for each other player",
      check(state, golden) {
        expect(state.cards[state.questStage ?? ""]?.code, golden.name).toBe("300091");
        expect(zoneOf(state, "300071"), golden.name).toEqual(["staging"]);
        expect(zoneOf(state, "300072"), golden.name).toEqual(["staging"]);
        expect(zoneOf(state, "300073"), golden.name).toEqual(["staging"]);
        for (const code of ["300072", "300073"]) expect(Object.values(state.cards).find((card) => card.code === code)?.attachments?.length, `${golden.name} ${code}`).toBe(1);
        expect(zoneOf(state, "300075"), golden.name).toEqual(["setAside"]);
        expect(zoneOf(state, "300074"), golden.name).toEqual(["setAside"]);
        const orcHost = Object.values(state.cards).filter((card) => ["300041", "300042", "300043", "300044"].includes(card.code) && card.zone === "setAside").length;
        expect(orcHost, golden.name).toBe(8);
      },
    },
    wins: "wins when no enemy is in play on stage 3B, settles at once with a score and earns nothing",
    won(state, golden, world) {
      expect(state.cards[state.questStage ?? ""]?.code, golden.name).toBe("300093");
      // No enemy is in play: Thruk, the two engaged Orc-host enemies of each player and every other enemy are gone.
      expect(Object.values(state.cards).some((card) => card.zone === "staging" && card.code === "300075"), golden.name).toBe(false);
      expect(Object.values(state.cards).filter((card) => (card.zone === "staging" || card.zone === "engaged") && world.cards.get(card.code)?.type === "enemy"), golden.name).toEqual([]);
    },
    lost(state, golden) {
      const seats = state.seats.slice(0, golden.seatCount);
      if (golden.lossReason === "A Mount objective is attached to an enemy") {
        // Stage 3B: a Mount objective guarded by an enemy, the enemy staged or engaged.
        expect(state.cards[state.questStage ?? ""]?.code, golden.name).toBe("300093");
        const guarded = Object.values(state.cards).filter((card) => MOUNTS.includes(card.code) && (card.attachments ?? []).some((id) => state.cards[id]?.zone === "staging" || state.cards[id]?.zone === "engaged"));
        expect(guarded.length, golden.name).toBeGreaterThan(0);
        return;
      }
      expect(seats.every((seat) => seat.eliminated), golden.name).toBe(true);
      // Threat at 50 for every seat, or every hero dead: the stand-in heroes' deck says which.
      const heroes = Object.values(state.cards).filter((card) => card.zone === "heroes");
      expect(golden.decks === "weak" ? seats.every((seat) => seat.threat >= 50) && heroes.length > 0 : heroes.length === 0, golden.name).toBe(true);
    },
  });
});
