// Rules: dcce.aflame, dcce.stormcaller-elite, rr.damage, rr.step-6-4-3, rr.effects, rr.first-player, rr.setup (data/rules/entries.json). The Raid on the Grey Havens Nightmare's engine: Elite Marauder's excess damage on an Aflame location (904805:A:1), Infiltration's shadow damage sent
// to one (904811:A:2) and its resources spread among the Raiders (904811:A:1), the resources on Na'asiyah counted on Captain Sahír (904802:B:1), Corsair Pillager's extra attacks (904803:A:1) and the unique locations the Setup searches for (904801:A:3), on the Raid's table (test/scenarios/raid-on-the-grey-havens/scene.ts).
import { beforeAll, describe, expect, it } from "vitest";

import dreamChaser from "../../../../data/printed/dream-chaser.json" with { type: "json" };
import nightmareLedger from "../../../../data/printed/nightmare.json" with { type: "json" };
import { ledgerByCode, type PrintedSide } from "../../../catalog/active-text.ts";
import { WITH_COPIES } from "../../../effects/authored/nightmare/dream-chaser/raid-on-the-grey-havens.ts";
import { copiedLines, copyMismatch, copySource } from "../../../effects/authored/reprint.ts";
import { loadCards } from "../../../../scripts/data/load-cards.ts";

import { loadPrinted } from "../../../../test/harness/catalog.ts";
import { CODES, idOf, idsOf, loadRaidWorld, raidFight, raidTable, resolveRecords, type RaidLayout, type RaidWorld } from "../../../../test/scenarios/raid-on-the-grey-havens/scene.ts";
import { finish } from "../../../../test/harness/scene-kit.ts";
import { ruleCause } from "../../core/cause.ts";
import { placeDamage } from "../../core/keywords.ts";
import type { ScenarioState } from "../../core/state.ts";
import { updateCard } from "../../core/state.ts";
import { spawn } from "../../core/zones.ts";
import { syncConstants } from "../../interpret/constants.ts";

const PILLAGER = "904803";
const MARAUDER = "904805";
const INFILTRATION = "904811";
const ADVANCE = "904802";
let world: RaidWorld;
beforeAll(async () => {
  world = await loadRaidWorld();
  for (const [code, card] of await loadPrinted(["904802", "904803", "904805", "904811"])) world.cards.set(code, card);
});

const make = (layout: RaidLayout = {}) => raidTable(world, layout);
const cardOf = (state: ScenarioState, code: string, at = 0) => state.cards[idsOf(state, code)[at] ?? ""];

describe("Elite Marauder (904805:A:1)", () => {
  it("has the defending player place 1 damage on an Aflame location in the staging area for each point of excess combat damage", () => {
    // Attack 6 against a hero with 2 Defense: 4 damage on a hero whose hit points left are fewer.
    const { run } = raidFight(world, "f0", MARAUDER, { staging: [CODES.piers] }, { tweak: (state, table) => updateCard(state, table.hero, { damage: 3 }) });
    // The defending player's first choice among the Aflame locations in the staging area (the Dream-chaser or Burning Piers) takes the one excess point.
    const damage = [CODES.piers, CODES.dreamChaser].reduce((sum, code) => sum + (cardOf(run.state, code)?.damage ?? 0), 0);
    expect(damage).toBe(1);
  });
});

describe("Infiltration (904811)", () => {
  it("A:2 sends the damage of a defended attack to an Aflame location in play, all to one card, and none to the defending character", () => {
    const { run, made } = raidFight(world, INFILTRATION, CODES.umbar, { staging: [CODES.piers] });
    const damage = [CODES.piers, CODES.dreamChaser].reduce((sum, code) => sum + (cardOf(run.state, code)?.damage ?? 0), 0);
    expect(damage).toBeGreaterThan(0);
    expect(run.state.cards[made.hero]?.damage).toBe(0);
  });

  it("A:2 leaves the damage of an undefended attack to the player's hero, as usual (ruling 4: only a defended attack's damage goes to the location)", () => {
    const { run, made } = raidFight(world, INFILTRATION, CODES.umbar, { staging: [CODES.piers] }, { undefended: true });
    const damage = [CODES.piers, CODES.dreamChaser].reduce((sum, code) => sum + (cardOf(run.state, code)?.damage ?? 0), 0);
    expect(damage).toBe(0);
    expect(run.state.cards[made.hero]?.damage).toBeGreaterThan(0);
  });

  it("A:1 takes 1 resource from each hero and spreads them as evenly as possible among the Raiders in play and set aside", () => {
    const made = make({ staging: [CODES.umbar], setAside: [CODES.sahir, CODES.naasiyah] });
    const state = updateCard(updateCard(made.state, made.hero, { resources: 2 }), made.hero2, { resources: 1 });
    const run = finish(resolveRecords(state, made.ctx, INFILTRATION, "whenRevealed"), made.ctx);
    // Three Raiders and 2 resources: the first player chooses who gets each one (the first choices here).
    const got = [CODES.umbar, CODES.sahir, CODES.naasiyah].map((code) => cardOf(run.state, code)?.resources ?? 0);
    expect(got.reduce((sum, value) => sum + value, 0)).toBe(2);
    expect(Math.max(...got)).toBe(1);
    expect(run.state.cards[made.hero]?.resources).toBe(1);
    expect(run.state.cards[made.hero2]?.resources).toBe(0);
  });
});

describe("Sahír's Advance (904802:B:1)", () => {
  it("counts the resources on Na'asiyah as on Captain Sahír, who pays for damage from his own first", () => {
    const made = make({ staging: [{ code: CODES.sahir }, { code: CODES.naasiyah }] });
    const advance = spawn(made.state, ADVANCE, { zone: "questStage" }, "B");
    let state = updateCard(updateCard(advance.state, idOf(advance.state, CODES.sahir), { resources: 1 }), idOf(advance.state, CODES.naasiyah), { resources: 2 });
    state = syncConstants(state, made.ctx);
    const hit = placeDamage(state, idOf(state, CODES.sahir), 3, world.cards, [], "combat", ruleCause("rr.damage"));
    expect(cardOf(hit, CODES.sahir)?.damage).toBe(0);
    expect(cardOf(hit, CODES.sahir)?.resources).toBe(0);
    expect(cardOf(hit, CODES.naasiyah)?.resources).toBe(0);
  });
});

describe("Corsair Pillager (904803:A:1)", () => {
  it("makes 1 additional attack for each resource on it as its attack in the combat phase ends, once a round", () => {
    const { run } = raidFight(world, "f0", PILLAGER, {}, { tweak: (state) => updateCard(state, idOf(state, PILLAGER), { resources: 2 }) });
    const attacks = run.steps.filter((step) => step.kind === "attack" || step.kind === "strike").length;
    expect(attacks).toBeGreaterThanOrEqual(3);
  });
});

// The shipped ledger the copies test reads holds no Nightmare line, so the copies of this deck are checked here against data/printed: each pair of lines reads the same with each card's own name as {self}.
describe("the records this deck copies from the standard cards", () => {
  it("copy only lines that read the same on both cards", () => {
    const ledger = ledgerByCode([...(dreamChaser as { entries: PrintedSide[] }).entries, ...(nightmareLedger as { entries: PrintedSide[] }).entries]);
    const names = new Map(loadCards().map((card) => [card.code, card.name]));
    const refused = WITH_COPIES.flatMap((record) => {
      const source = copySource(record);
      return source ? (copiedLines(record) ?? []).flatMap((pair) => { const why = copyMismatch(ledger, pair, (code) => names.get(code), source); return why ? [`${record.id}: ${why}`] : []; }) : [];
    });
    expect(refused).toEqual([]);
    expect(WITH_COPIES.filter((record) => copySource(record) != null).length).toBeGreaterThan(0);
  });
});
