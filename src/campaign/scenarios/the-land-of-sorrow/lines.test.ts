// Rules: rr.guarded, rr.objective-cards, rr.in-play-and-out-of-play, rr.setup, rr.travel (data/rules/entries.json).
// What a spec row cannot show: the Setup the quest card runs, and a Warden under a Camp, which is out of play (data/scenarios/the-land-of-sorrow.json deals the Camps to the staging area and the Captives and Wardens set aside).
import { expect } from "vitest";

import { EFFECTS } from "../../../effects/index.ts";
import { settle } from "../../../rules/engine/machine.ts";
import { syncConstants } from "../../../rules/interpret/constants.ts";
import { cardsUnder } from "../../../rules/core/zones.ts";
import { idOf, legalIntents, resolveRecords, tableFromLayout, type Layout } from "../../../../test/harness/scene-kit.ts";
import { lineDefault, lineSpec } from "../../../../test/harness/line-spec.ts";

const ID = "the-land-of-sorrow";
const CAMPS = ["22121", "22122", "22123"];
const CAPTIVES = ["22124", "22125", "22126"];
const WARDENS = ["22118", "22119", "22120"];
const table = (layout: Layout, effects = EFFECTS) => tableFromLayout(ID, { seats: 1, stage: "22135", phase: "Planning", ...layout }, { effects });

lineSpec("22135:A:1", "Setup: each Camp guards a random Captive and holds a random Warden faceup under it, out of play", (effects) => {
  const made = table({ staging: CAMPS, setAside: [...CAPTIVES, ...WARDENS], seed: 3 }, effects);
  const done = settle({ ...syncConstants(resolveRecords(made.state, made.ctx, "22135", "setup", idOf(made.state, "22135")).state, made.ctx), window: null, mode: "stopped" }, made.ctx, []);
  const heldBy = (code: string) => done.cards[done.cards[idOf(done, code)]?.host ?? ""]?.code;
  expect(CAMPS.map((camp) => heldBy(camp)).sort()).toEqual(CAPTIVES);
  for (const camp of CAMPS) {
    const under = cardsUnder(done, idOf(done, camp)).map((id) => done.cards[id]);
    expect(under).toHaveLength(1);
    expect(WARDENS).toContain(under[0]?.code);
    expect(under[0]?.face).toBe("up");
  }
  expect(done.setAside).toHaveLength(0);
  // The Captives are objectives in the staging area that no player controls, and no Warden is in play.
  for (const captive of CAPTIVES) expect(done.cards[idOf(done, captive)]?.zone).toBe("staging");
  expect(WARDENS.some((warden) => ["staging", "engaged"].includes(done.cards[idOf(done, warden)]?.zone ?? ""))).toBe(false);
});

lineSpec("22135:A:1", "Setup: the same seed deals the same cards; the seeds differ", (effects) => {
  const deal = (seed: number) => {
    const made = table({ staging: CAMPS, setAside: [...CAPTIVES, ...WARDENS], seed }, effects);
    const done = settle({ ...syncConstants(resolveRecords(made.state, made.ctx, "22135", "setup", idOf(made.state, "22135")).state, made.ctx), window: null, mode: "stopped" }, made.ctx, []);
    return CAMPS.map((camp) => `${done.cards[done.cards[idOf(done, camp)]?.host ?? ""]?.code}/${cardsUnder(done, idOf(done, camp)).map((id) => done.cards[id]?.code).join()}`).join(" ");
  };
  const seeds = [1, 2, 3, 4, 5, 6, 7, 8];
  expect(deal(2)).toBe(deal(2));
  expect(new Set(seeds.map(deal)).size).toBeGreaterThan(1);
});

lineDefault("22135:B:1", "A Warden under a Camp is not in play: the players can travel to a Camp while every Warden lies under one", (effects) => {
  const made = table({ phase: "Travel", staging: ["22121", "22124"], attached: [{ code: "22121", to: "22124", guard: true }], under: [{ code: "22118", to: "22121", up: true }] }, effects);
  expect(legalIntents(made.state, made.ctx).some((intent) => intent.type === "Travel")).toBe(true);
});
