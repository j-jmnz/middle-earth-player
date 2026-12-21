// The deal from a progression: the gate in the standalone deal, the tag the loadout keeps and the run's setup (docs/brief.md, Progression). One world, no game played.
import Database from "better-sqlite3";
import { drizzle } from "drizzle-orm/better-sqlite3";
import { beforeAll, describe, expect, it } from "vitest";

import { EFFECTS } from "../../effects/index.ts";
import { loadCampaign, loadScenario } from "../../../scripts/data/load-scenarios.ts";
import { temporaryCatalog } from "../../../test/harness/temp-catalog.ts";
import { setupOf } from "../run-facts/run-setup.ts";
import { dealStandalone, parseStandaloneLoadout, standaloneBriefing, standaloneStart, type StandaloneLoadout } from "../standalone.ts";
import { loadWorld, type World } from "../world.ts";
import { broughtCodes } from "./deal.ts";

const FRODO = "141001";
const SAM = "141002";
const MERRY = "141003";
const PIPPIN = "141004";
const HEROES = [FRODO, SAM, MERRY, PIPPIN];

const campaign = loadCampaign();
const catalog = drizzle(new Database(temporaryCatalog(), { readonly: true }));

let deck: string[];
let world: World;

const loadout = (extra: Partial<StandaloneLoadout> = {}): StandaloneLoadout => ({
  scenarioId: "a-shadow-of-the-past",
  difficulty: "Normal",
  seats: [{ deckId: "deck", heroes: [SAM, MERRY, PIPPIN], deck }],
  ringBearer: FRODO,
  ...extra,
});

const packsOfAll = (): Set<string> => new Set([...HEROES, ...deck].flatMap((code) => [...(world.packs?.get(code) ?? [])]));

beforeAll(() => {
  const stealth = campaign.starterDecks.find((entry) => entry.id === "stealth-and-steadfastness");
  deck = stealth?.rows.filter((row) => row.type !== "hero").flatMap((row) => Array.from({ length: row.count }, () => row.code)) ?? [];
  world = loadWorld(catalog, campaign, loadScenario("a-shadow-of-the-past"), EFFECTS, [...HEROES, ...deck]);
});

describe("the gate in the standalone deal", () => {
  const TAG = { id: "p1", step: "x" };

  it("deals a deck whose every card has a pack in the pool, and keeps the tag on the game", () => {
    const dealt = dealStandalone("g", world, 1, loadout({ progression: TAG }), 1, undefined, packsOfAll());
    expect(dealt.ok).toBe(true);
    if (dealt.ok) expect(dealt.game.loadout?.progression).toEqual(TAG);
  });

  it("refuses a deck with a card outside the pool, and names the cards", () => {
    const pool = packsOfAll();
    const hero = world.packs?.get(SAM) ?? [];
    for (const pack of hero) pool.delete(pack);
    const dealt = dealStandalone("g", world, 1, loadout({ progression: TAG }), 1, undefined, pool);
    expect(dealt.ok).toBe(false);
    if (!dealt.ok) {
      expect(dealt.briefing?.dealable).toBe(false);
      expect(dealt.briefing?.problems.some((problem) => problem.rule === "Cards of the progression's time")).toBe(true);
    }
  });

  it("refuses a tagged loadout dealt with no pool", () => {
    expect(dealStandalone("g", world, 1, loadout({ progression: TAG }), 1).ok).toBe(false);
  });

  it("deals a game with no tag as it always was, with or without a pool", () => {
    expect(dealStandalone("g", world, 1, loadout(), 1).ok).toBe(true);
    expect(standaloneBriefing({ world, seatCount: 1, seats: loadout().seats, ringBearer: FRODO, difficulty: "Normal" }).dealable).toBe(true);
    expect(standaloneBriefing({ world, seatCount: 1, seats: loadout().seats, ringBearer: FRODO, difficulty: "Normal", pool: new Set() }).dealable).toBe(false);
  });

  it("does not hold a game that is resumed or restarted to a pool again", () => {
    expect(() => standaloneStart(world, 1, loadout({ progression: TAG }), 1)).not.toThrow();
  });
});

describe("the loadout and the run's setup", () => {
  it("reads a loadout stored before progressions as it was, and one with a tag back", () => {
    expect(parseStandaloneLoadout(loadout())?.progression).toBeUndefined();
    expect(parseStandaloneLoadout(JSON.parse(JSON.stringify(loadout({ progression: { id: "p", step: "s" } }))))?.progression).toEqual({ id: "p", step: "s" });
    expect(parseStandaloneLoadout({ ...loadout(), progression: { id: "" } })).toBeNull();
  });

  it("brings the heroes and the deck of each seat, the Ring-bearer's slot included", () => {
    const [seat] = broughtCodes({ world, seatCount: 1, seats: loadout().seats, ringBearer: FRODO });
    expect(seat).toContain(FRODO);
    expect(seat).toContain(SAM);
    for (const code of deck) expect(seat).toContain(code);
  });

  it("writes the tag and the packs of every brought card into the setup, and nothing for a game with no tag", () => {
    const brought = broughtCodes({ world, seatCount: 1, seats: loadout().seats, ringBearer: FRODO });
    const seats = loadout().seats.map((seat, index) => ({ ...seat, brought: brought[index] ?? [] }));
    const tagged = setupOf({ difficulty: "Normal", seats, known: [], packs: world.packs, progression: { id: "p", step: "s" } });
    expect(tagged.progression).toEqual({ id: "p", step: "s" });
    expect(tagged.seats[0]?.packs?.flat().length).toBeGreaterThan(0);
    const plain = setupOf({ difficulty: "Normal", seats: loadout().seats, known: [], packs: world.packs });
    expect("progression" in plain).toBe(false);
  });
});
