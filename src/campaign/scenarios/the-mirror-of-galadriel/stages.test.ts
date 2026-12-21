// Rules: alep.the-mirror-of-galadriel-modular, alep.faq-the-mirror-of-galadriel-before-player-setup, alep.faq-the-mirror-of-galadriel-decks (data/rules/entries.json); docs/scenarios/alep-standalone-scenarios/the-mirror-of-galadriel.md (The Mirror of Galadriel).
// The lines of the first stage and of Siege of Middle-earth that only a game from its Setup shows: the module choice before the heroes' Setup, the stage that flips after it, and the wave deck the staging step reveals from. Each test plays one seeded game for a few intents.
import { describe, expect, it } from "vitest";

import type { ScenarioState } from "../../../rules/core/state.ts";
import { playToEnd } from "../../../../test/harness/game-kit.ts";
import { galadrielIntent, galadrielStart, galadrielWorld } from "../../../../test/scenarios/the-mirror-of-galadriel/game.ts";

const OBJECTIVES = ["505020", "506069", "505043", "506072", "505021", "505022", "505023", "505024", "505025", "505026", "505027", "505028", "505029", "505030", "505032", "505033", "505034", "505035", "505036", "505037", "505038", "505039", "505040", "506070", "506071"];
const inZone = (state: ScenarioState, zone: string): string[] => Object.values(state.cards).filter((card) => card.zone === zone).map((card) => card.code);

async function played(difficulty: "Easy" | "Normal", limit: number) {
  const { ctx } = await galadrielWorld("strong");
  return playToEnd(galadrielStart(1, 3, difficulty), ctx, (state, memory) => galadrielIntent(state, ctx, memory), limit, { trail: true });
}

describe("The Mirror of Galadriel stage 1 and Siege", () => {
  it("505005:A:1 the Setup adds Siege and The One Ring, chooses four objectives, removes the rest and resolves the chosen ones", async () => {
    const game = await played("Normal", 8);
    const modules = Object.values(game.state.mirror?.modules ?? {});
    expect(modules).toHaveLength(4);
    const chosen = modules.map((id) => game.state.cards[id]?.code);
    expect(inZone(game.state, "staging")).toContain("505019");
    expect(Object.values(game.state.cards).some((card) => card.code === "505044" && card.zone === "attached")).toBe(true);
    for (const code of OBJECTIVES.filter((one) => !chosen.includes(one))) for (const card of Object.values(game.state.cards).filter((one) => one.code === code)) expect(card.zone, code).toBe("removed");
    // The chosen Wave objectives built their decks: the first Wave 1 deck is the current one.
    expect(game.state.mirror?.current).toBe("wave1");
  });

  it("505020:A:1 The One Ring is attached to a hero, Tempting side up, and the objective is in the staging area", async () => {
    const game = await played("Normal", 8);
    const ring = Object.values(game.state.cards).find((card) => card.code === "505044");
    expect(ring?.zone).toBe("attached");
    expect(ring?.host != null && game.state.seats[0]?.heroes.includes(ring.host)).toBe(true);
    expect(inZone(game.state, "staging")).toContain("505020");
  });

  it("505005:B:1 the stage flips after the Setup: on Easy each player may earn a random Tier 1 boon, and the game moves on to stage 2A", async () => {
    const game = await played("Easy", 8);
    expect(inZone(game.state, "questStage")).toEqual(["505006"]);
    expect(game.state.mirror?.log?.[0]?.length ?? 0).toBeGreaterThanOrEqual(1);
  });

  it("505019:A:2 each player reveals the top card of the current wave deck at the beginning of the staging step", async () => {
    const game = await played("Normal", 30);
    const sizes = (game.trail ?? []).map((state) => inZone(state, "wave1Deck").length);
    const drops = sizes.filter((size, at) => at > 0 && size < (sizes[at - 1] ?? 0));
    expect(drops.length).toBeGreaterThan(0);
    expect(Math.max(...sizes) - Math.min(...sizes.filter((size) => size > 0 || drops.length > 0))).toBeGreaterThanOrEqual(1);
  });
});
