// Rules: mec109.setup, rr.setup (data/rules/entries.json). The Nightmare deck's records on a dealt table (docs/scenarios/nightmare.md, Nightmare).
// The seeded games of each scenario on NIGHTMARE_PLAYABLE are the shards of test/shards/nightmare-shards.ts.
import { describe, expect, it } from "vitest";

import { EFFECTS } from "../../src/effects/index.ts";
import { expectOk } from "../../src/rules/core/test-fixture.ts";
import { pushCardEffects } from "../../src/rules/interpret/effect-frames.ts";
import { settle } from "../../src/rules/engine/machine.ts";
import { announceStageRevealed } from "../../src/rules/families/nightmare/setup.ts";
import { reduce, startScenario } from "../../src/rules/engine/reduce.ts";
import { loadCampaign, loadScenario } from "../../scripts/data/load-scenarios.ts";

import { catalog, seatFor } from "../../test/shards/nightmare-shards.ts";
import { contextOf } from "../../src/campaign/session.ts";
import { buildStart } from "../../src/campaign/start.ts";
import { loadWorld } from "../../src/campaign/world.ts";

// A record that names a card the recipe replaced reads the dealt card of the same title (twinCode, src/rules/families/nightmare/guards.ts): The
// Ringwraiths Attack adds Weathertop (141046) to the staging area, which on Nightmare is Nightmare Weathertop (906204), set aside by the piles.
describe("the quest's records on Nightmare", () => {
  it("add Nightmare Weathertop when The Ringwraiths Attack is revealed (141027:A:1)", () => {
    const campaign = loadCampaign();
    const seat = seatFor("fellowship-of-the-ring");
    const world = loadWorld(catalog, campaign, loadScenario("a-knife-in-the-dark"), EFFECTS, [...seat.heroes, ...seat.deck]);
    const ctx = contextOf(world);
    const start = buildStart({ campaign, scenario: world.scenario, seatCount: 1, seed: 1, threatModifier: 0, seats: [{ heroes: seat.heroes, deck: seat.deck }], difficulty: "Nightmare", effects: world.effects, mode: "standalone" });
    let state = startScenario(start, ctx);
    while (state.window?.kind === "mulligan") state = expectOk(reduce(state, { type: "Keep" }, ctx)).state;
    const codeAt = (id: string) => state.cards[id]?.code;
    expect(state.setAside.map(codeAt)).toContain("906204");
    const revealed = EFFECTS.filter((effect) => effect.id === "141027:whenRevealed:1");
    const stage = state.questStage ?? "";
    const after = settle(pushCardEffects({ ...state, window: null }, "whenRevealed", stage, 0, false, revealed, ctx, []), ctx, []);
    expect(after.staging.map((id) => after.cards[id]?.code)).toContain("906204");
    expect(after.setAside.map((id) => after.cards[id]?.code)).not.toContain("906204");
  });

  it("add Nightmare Ford of Bruinen when Race to Rivendell is revealed (141029:B:1)", () => {
    const campaign = loadCampaign();
    const seat = seatFor("fellowship-of-the-ring");
    const world = loadWorld(catalog, campaign, loadScenario("flight-to-the-ford"), EFFECTS, [...seat.heroes, ...seat.deck]);
    const ctx = contextOf(world);
    const start = buildStart({ campaign, scenario: world.scenario, seatCount: 1, seed: 1, threatModifier: 0, seats: [{ heroes: seat.heroes, deck: seat.deck }], difficulty: "Nightmare", effects: world.effects, mode: "standalone" });
    let state = startScenario(start, ctx);
    while (state.window?.kind === "mulligan") state = expectOk(reduce(state, { type: "Keep" }, ctx)).state;
    expect(state.setAside.map((id) => state.cards[id]?.code)).toContain("906303");
    const revealed = EFFECTS.filter((effect) => effect.id === "141029:whenRevealed:1");
    const after = settle(pushCardEffects({ ...state, window: null }, "whenRevealed", state.questStage ?? "", 0, false, revealed, ctx, []), ctx, []);
    expect(after.staging.map((id) => after.cards[id]?.code)).toContain("906303");
  });

  it("set the Pale-green Tentacles aside at Setup, and engage one with each player when the players advance to The Gates of Moria (906401:A:2, 906401:A:3)", () => {
    const campaign = loadCampaign();
    const seat = seatFor("fellowship-of-the-ring");
    const world = loadWorld(catalog, campaign, loadScenario("the-ring-goes-south"), EFFECTS, [...seat.heroes, ...seat.deck]);
    const ctx = contextOf(world);
    const start = buildStart({ campaign, scenario: world.scenario, seatCount: 1, seed: 1, threatModifier: 0, seats: [{ heroes: seat.heroes, deck: seat.deck }], difficulty: "Nightmare", effects: world.effects, mode: "standalone" });
    let state = startScenario(start, ctx);
    while (state.window?.kind === "mulligan") state = expectOk(reduce(state, { type: "Keep" }, ctx)).state;
    const tentacles = (zone: string) => Object.values(state.cards).filter((card) => card.code === "906402" && card.zone === zone).length;
    expect(tentacles("setAside")).toBe(4);
    expect(tentacles("encounterDeck")).toBe(0);
    const gates = state.questDeck.find((id) => state.cards[id]?.code === "142023") ?? "";
    state = settle(announceStageRevealed({ ...state, window: null }, gates, ctx, []), ctx, []);
    // The engagement may offer Responses: they are passed.
    for (let guard = 0; guard < 10 && state.window?.kind === "response"; guard += 1) state = expectOk(reduce(state, { type: "Pass" }, ctx)).state;
    expect(tentacles("engaged")).toBe(1);
    expect(tentacles("encounterDeck")).toBe(3);
    expect(state.encounterDiscard).toEqual([]);
  });

  it("set the three one-title sets of The Treachery of Rhudaur aside at Setup, out of play and not in the encounter deck (904301:A:2)", () => {
    const campaign = loadCampaign("angmar-awakened");
    const seat = seatFor("angmar-awakened");
    const world = loadWorld(catalog, campaign, loadScenario("the-treachery-of-rhudaur"), EFFECTS, [...seat.heroes, ...seat.deck]);
    const ctx = contextOf(world);
    const start = buildStart({ campaign, scenario: world.scenario, seatCount: 1, seed: 1, threatModifier: 0, seats: [{ heroes: seat.heroes, deck: seat.deck }], difficulty: "Nightmare", effects: world.effects, mode: "standalone" });
    let state = startScenario(start, ctx);
    while (state.window?.kind === "mulligan") state = expectOk(reduce(state, { type: "Keep" }, ctx)).state;
    const inZone = (code: string, zone: string) => Object.values(state.cards).filter((card) => card.code === code && card.zone === zone).length;
    // Apostate of Angmar (Quiet the Spirits), Secret Antechamber (Sift through the Debris) and Life Drain (Decipher Ancient Texts): every copy is set aside.
    for (const code of ["904307", "904308", "904309"]) {
      expect(inZone(code, "setAside"), `${code} set aside`).toBeGreaterThan(0);
      expect(inZone(code, "encounterDeck"), `${code} in the deck`).toBe(0);
    }
  });

  it("reveal one card for each player during Setup of Passage Through Mirkwood (900101:A:2)", () => {
    const campaign = loadCampaign("mirkwood-paths");
    const seat = seatFor("mirkwood-paths");
    const world = loadWorld(catalog, campaign, loadScenario("passage-through-mirkwood"), EFFECTS, [...seat.heroes, ...seat.deck]);
    const ctx = contextOf(world);
    const begin = (effects: typeof world.effects) => {
      const start = buildStart({ campaign, scenario: world.scenario, seatCount: 1, seed: 1, threatModifier: 0, seats: [{ heroes: seat.heroes, deck: seat.deck }], difficulty: "Nightmare", effects, mode: "standalone" });
      let state = startScenario(start, { ...ctx, effects });
      while (state.window?.kind === "mulligan") state = expectOk(reduce(state, { type: "Keep" }, { ...ctx, effects })).state;
      return state;
    };
    const withReveal = begin(ctx.effects);
    const without = begin(ctx.effects.filter((effect) => effect.id !== "900101:forced:1"));
    expect(withReveal.encounterDeck.length).toBeLessThan(without.encounterDeck.length);
  });
});
