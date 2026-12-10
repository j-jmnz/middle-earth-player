// Rules: emce.achievement-list, emce.achievements-campaign-only, dcce.achievement-list, dcce.achievements-campaign-only (data/rules/entries.json). The printed achievements: the entries the build cuts from
// the booklets, one reading for each, and each automatic reading on the runs and saves a game would have written (a test never plays a game: .claude/rules/code-standards.md, Test cost).
import { readFileSync, readdirSync } from "node:fs";
import path from "node:path";

import { describe, expect, it } from "vitest";

import { ROOT } from "../../../scripts/data/paths.ts";
import { hero, known, quietPlay, runOf, save as saveOf } from "../../../test/harness/feats/runs.ts";
import { ACHIEVEMENTS, ACHIEVEMENT_BY_ID, PRINTED_LISTS, achievementsOf } from "./catalogue.ts";
import { judgePrinted, printedIdOf, printedKey, type PrintedEarned } from "./judge.ts";
import { isShown, LATE_SCENARIO } from "./late.ts";
import { NAMES, READINGS, TREASURE_CODES } from "./readings.ts";
import { FEATS } from "../feats/catalogue.ts";
import { SET_GROUPS } from "../feats/set.ts";
import type { CampaignSave } from "../feats/judge.ts";
import type { RunRecord } from "../runs.ts";

// The lines the app cannot decide, as of the build of the lists. A line leaves this list when it gets a reading and never joins it.
const BY_HAND_BASELINE = new Set(
  Object.entries(READINGS)
    .filter(([, reading]) => reading.kind === "hand")
    .map(([id]) => id),
);
const BASELINE_COUNT = 46;

const earned = (runs: readonly RunRecord[], saves: readonly CampaignSave[] = []): PrintedEarned[] => judgePrinted({ runs, saves, hero });
const idsOf = (list: readonly PrintedEarned[]): string[] => list.map((one) => one.id);

describe("the printed achievements the build cuts", () => {
  it("holds the two booklets' lists in the printed order, each with a Campaign-only part", () => {
    expect(PRINTED_LISTS.map((list) => [list.id, achievementsOf(list.id).length])).toEqual([["emce", 30], ["dcce", 30]]);
    expect(achievementsOf("emce").map((one) => one.part).join()).toBe([...Array(14).fill("list"), ...Array(16).fill("campaign")].join());
    expect(ACHIEVEMENTS.slice(0, 3).map((one) => one.name)).toEqual(["See No Evil", "Back To The Beginning", "Slain By Greed"]);
    expect(ACHIEVEMENT_BY_ID.get("ered-mithrin.slain-by-greed")?.text).toBe("In The King’s Quest, attach a unique Weapon to the Dragon Hoard, then defeat the Firedrake with an attack from a hero with that Weapon attached.");
    expect(ACHIEVEMENT_BY_ID.get("dream-chaser.seek-and-destroy-2-electric-boogaloo")?.name).toBe("Seek and Destroy 2: Electric Boogaloo");
    expect(ACHIEVEMENT_BY_ID.get("dream-chaser.boat-trader")?.text).toContain("ship-objective");
  });

  it("quotes each line of the booklet's text", () => {
    for (const list of PRINTED_LISTS) {
      const booklet = readFileSync(path.join(ROOT, "data/rules", `${list.id}.md`), "utf8").replace(/[-\s]+/g, "");
      for (const one of achievementsOf(list.id)) expect(booklet, one.id).toContain(`${one.name}:${one.text}`.replace(/[-\s]+/g, ""));
    }
  });

  it("gives no feat the id prefix of a printed row", () => {
    expect(FEATS.filter((feat) => feat.id.startsWith("printed:"))).toEqual([]);
    expect(printedIdOf(printedKey("ered-mithrin.three-armies", "save-1"))).toBe("ered-mithrin.three-armies");
    expect(printedIdOf("a-light-in-dark-places")).toBeNull();
  });
});

describe("the lines that name a late card", () => {
  it("name an achievement and a scenario of its campaign", () => {
    const scenarios = new Set(SET_GROUPS.flatMap((group) => group.scenarios));
    for (const [id, scenario] of Object.entries(LATE_SCENARIO)) {
      expect(ACHIEVEMENT_BY_ID.has(id), id).toBe(true);
      expect(scenarios.has(scenario), scenario).toBe(true);
    }
  });

  it("show once the scenario is reached, or when the player holds the line", () => {
    expect(isShown("ered-mithrin.mini-boss", new Set(), false)).toBe(false);
    expect(isShown("ered-mithrin.mini-boss", new Set(["the-kings-quest"]), false)).toBe(true);
    expect(isShown("ered-mithrin.mini-boss", new Set(), true)).toBe(true);
    expect(isShown("ered-mithrin.see-no-evil", new Set(), false)).toBe(true);
  });
});

describe("the readings", () => {
  it("name every achievement once and no other", () => {
    expect(Object.keys(READINGS).sort()).toEqual(ACHIEVEMENTS.map((one) => one.id).sort());
  });

  it("keep the by-hand list from growing, and give each line its reason", () => {
    expect(BY_HAND_BASELINE.size).toBeLessThanOrEqual(BASELINE_COUNT);
    for (const [id, reading] of Object.entries(READINGS)) if (reading.kind === "hand") expect(reading.reason.length, id).toBeGreaterThan(20);
  });

  it("name cards and treasures the card data holds", () => {
    const cards = readdirSync(path.join(ROOT, "data/cards")).flatMap((file) => JSON.parse(readFileSync(path.join(ROOT, "data/cards", file), "utf8")) as { code: string; name: string; type: string; campaignKind: string | null }[]);
    for (const name of Object.values(NAMES)) expect(cards.some((card) => card.name === name && (card.type === "enemy" || card.type === "ship-enemy")), name).toBe(true);
    expect(cards.filter((card) => card.campaignKind === "treasure").map((card) => card.code).sort()).toEqual([...TREASURE_CODES].sort());
  });
});

const GHOST = "the-ghost-of-framsburg";
const winOf = (scenarioId: string, over: Partial<RunRecord> = {}): RunRecord => known({ scenarioId, ...over });

describe("a line read from one run", () => {
  it("Back To The Beginning: Lost in Mirkwood won with every card from the Core Set", () => {
    const core = (packs: string[][]) => winOf("lost-in-mirkwood", { setup: { difficulty: "Normal", modeCard: null, seats: [{ deckId: "d", prebuilt: false, packs }] } });
    expect(idsOf(earned([core([["Core"], ["Core", "RevCore"], ["RevCore"]])]))).toContain("ered-mithrin.back-to-the-beginning");
    expect(idsOf(earned([core([["Core"], ["HoN"]])]))).not.toContain("ered-mithrin.back-to-the-beginning");
    expect(idsOf(earned([winOf("journey-up-the-anduin", { setup: { difficulty: "Normal", modeCard: null, seats: [{ deckId: "d", prebuilt: false, packs: [["Core"]] }] } })]))).not.toContain("ered-mithrin.back-to-the-beginning");
    expect(idsOf(earned([runOf({ scenarioId: "lost-in-mirkwood" })]))).not.toContain("ered-mithrin.back-to-the-beginning");
  });

  it("I Ain't Afraid of No Ghost: The Ghost of Framsburg won after Fram's Shade fell three times", () => {
    const facts = (rounds: number[]) => winOf(GHOST, { play: quietPlay({ destroyedAt: { [NAMES.framsShade]: rounds } }) });
    expect(idsOf(earned([facts([2, 4, 5])]))).toContain("ered-mithrin.i-aint-afraid-of-no-ghost");
    expect(idsOf(earned([facts([2, 4])]))).not.toContain("ered-mithrin.i-aint-afraid-of-no-ghost");
    expect(idsOf(earned([{ ...facts([1, 2, 3]), result: "lost", lossCause: "Threat reached 50" }]))).not.toContain("ered-mithrin.i-aint-afraid-of-no-ghost");
    // Facts of version 1 have no counter: the line cannot be shown by such a run.
    expect(idsOf(earned([winOf(GHOST, { play: quietPlay({ version: 1 }) })]))).not.toContain("ered-mithrin.i-aint-afraid-of-no-ghost");
  });

  it("Three Armies: The Fate of Wilderland won with no two heroes of a player sharing a trait", () => {
    const heroes = (seats: string[][]) => winOf("the-fate-of-wilderland", { heroes: seats, seatCount: seats.length === 2 ? 2 : 1 });
    expect(idsOf(earned([heroes([["h-lead-1", "h-tact-1", "h-lore-1"]])]))).toContain("ered-mithrin.three-armies");
    expect(idsOf(earned([heroes([["h-lead-1", "h-lead-2", "h-lore-1"]])]))).not.toContain("ered-mithrin.three-armies");
    // Two players: the heroes of one player are the ones compared.
    expect(idsOf(earned([heroes([["h-lead-1", "h-tact-1"], ["h-lead-2", "h-lore-1"]])]))).toContain("ered-mithrin.three-armies");
    expect(idsOf(earned([heroes([["h-lead-1", "h-tact-1"], ["h-spirit-1", "h-spirit-2"]])]))).not.toContain("ered-mithrin.three-armies");
    expect(idsOf(earned([heroes([["h-lead-1", "unknown-code"]])]))).not.toContain("ered-mithrin.three-armies");
  });

  it("Seek and Destroy: the Stormcaller destroyed by the fourth round of Flight of the Stormcaller", () => {
    const at = (round: number, scenario = "flight-of-the-stormcaller") => winOf(scenario, { play: quietPlay({ destroyedAt: { [NAMES.stormcaller]: [round] } }) });
    expect(idsOf(earned([at(4)]))).toContain("dream-chaser.seek-and-destroy");
    expect(idsOf(earned([at(5)]))).not.toContain("dream-chaser.seek-and-destroy");
    expect(idsOf(earned([at(2, "the-city-of-corsairs")]))).not.toContain("dream-chaser.seek-and-destroy");
  });

  it("It's Sabotage: The City of Corsairs won after the Stormcaller was destroyed in the second round", () => {
    const at = (round: number, over: Partial<RunRecord> = {}) => winOf("the-city-of-corsairs", { play: quietPlay({ destroyedAt: { [NAMES.stormcaller]: [round] } }), ...over });
    expect(idsOf(earned([at(2)]))).toContain("dream-chaser.its-sabotage");
    expect(idsOf(earned([at(3)]))).not.toContain("dream-chaser.its-sabotage");
    expect(idsOf(earned([at(1, { result: "lost", lossCause: "Threat reached 50" })]))).not.toContain("dream-chaser.its-sabotage");
  });

  it("is earned by the first run that passes, which Undo of that run takes back", () => {
    const first = winOf(GHOST, { id: "first", play: quietPlay({ destroyedAt: { [NAMES.framsShade]: [1, 2, 3] } }) });
    const second = winOf(GHOST, { id: "second", play: quietPlay({ destroyedAt: { [NAMES.framsShade]: [1, 2, 3] } }) });
    expect(earned([first, second]).filter((one) => one.id === "ered-mithrin.i-aint-afraid-of-no-ghost")).toEqual([{ id: "ered-mithrin.i-aint-afraid-of-no-ghost", key: "printed:ered-mithrin.i-aint-afraid-of-no-ghost", runId: "first", saveId: null }]);
  });
});

const EMCE = SET_GROUPS.find((group) => group.id === "ered-mithrin")?.scenarios ?? [];
const DCCE = SET_GROUPS.find((group) => group.id === "dream-chaser")?.scenarios ?? [];
const campaignRuns = (saveId: string, campaignId: string, scenarios: readonly string[], over: (scenario: string, at: number) => Partial<RunRecord> = () => ({})): RunRecord[] =>
  scenarios.map((scenario, at) => runOf({ id: `${saveId}-${scenario}`, kind: "campaign", refId: saveId, campaignId, scenarioId: scenario, ...over(scenario, at) }));
const log = (over: Partial<CampaignSave["log"]> = {}): CampaignSave["log"] => ({ completed: [], fallenHeroesBySeat: [[]], ...over });
const emceSave = (id: string, over: Partial<CampaignSave["log"]> = {}): CampaignSave => ({ ...saveOf(id, "ered-mithrin", []), log: log(over) });
const dcceSave = (id: string, over: Partial<CampaignSave["log"]> = {}): CampaignSave => ({ ...saveOf(id, "dream-chaser", []), log: log(over) });

describe("a line read from a campaign save", () => {
  it("Loyal to the End and Same Old Song and Dance: every scenario played with the heroes the campaign began with", () => {
    const same = campaignRuns("a", "ered-mithrin", EMCE);
    expect(idsOf(earned(same, [emceSave("a")]))).toContain("ered-mithrin.loyal-to-the-end");
    // A lost try of a scenario with the same heroes is played too.
    expect(idsOf(earned([...same, ...campaignRuns("a", "ered-mithrin", ["mount-gundabad"], () => ({ id: "retry", result: "lost" }))], [emceSave("a")]))).toContain("ered-mithrin.loyal-to-the-end");
    const swapped = campaignRuns("a", "ered-mithrin", EMCE, (_, at) => (at === 4 ? { heroes: [["h-tact-1", "h-lore-1", "h-spirit-1"]] } : {}));
    expect(idsOf(earned(swapped, [emceSave("a")]))).not.toContain("ered-mithrin.loyal-to-the-end");
    expect(idsOf(earned(same.slice(1), [emceSave("a")]))).not.toContain("ered-mithrin.loyal-to-the-end");
    expect(idsOf(earned(campaignRuns("a", "ered-mithrin", EMCE, (_, at) => (at === 0 ? { backfilled: true } : {})), [emceSave("a")]))).not.toContain("ered-mithrin.loyal-to-the-end");
    expect(idsOf(earned(campaignRuns("d", "dream-chaser", DCCE), [dcceSave("d")]))).toContain("dream-chaser.same-old-song-and-dance");
    // A save of the other campaign does not earn the booklet's line.
    expect(idsOf(earned(campaignRuns("d", "dream-chaser", DCCE), [dcceSave("d")]))).not.toContain("ered-mithrin.loyal-to-the-end");
  });

  it("is earned in the save that passes it, so a second campaign earns what the first did not", () => {
    const first = campaignRuns("a", "ered-mithrin", EMCE, (_, at) => (at === 4 ? { heroes: [["h-tact-1"]] } : {}));
    const second = campaignRuns("b", "ered-mithrin", EMCE);
    const result = earned([...first, ...second], [emceSave("a"), emceSave("b")]).filter((one) => one.id === "ered-mithrin.loyal-to-the-end");
    expect(result).toEqual([{ id: "ered-mithrin.loyal-to-the-end", key: "printed:ered-mithrin.loyal-to-the-end@b", runId: `b-${EMCE.at(-1)}`, saveId: "b" }]);
  });

  it("There And Back Again: every scenario played with Bilbo Baggins as a hero", () => {
    const withBilbo = (code: string) => campaignRuns("a", "ered-mithrin", EMCE, () => ({ heroes: [[code, "h-lore-1"]] }));
    // `h-aragorn` is named Aragorn in the test table: a hero named Bilbo Baggins stands for the card.
    expect(idsOf(earned(withBilbo("h-aragorn"), [emceSave("a")]))).not.toContain("ered-mithrin.there-and-back-again");
    const bilbo = (code: string) => (code === "h-bilbo" ? { name: "Bilbo Baggins", sphere: "lore", traits: ["Hobbit"] } : hero(code));
    expect(judgePrinted({ runs: withBilbo("h-bilbo"), saves: [emceSave("a")], hero: bilbo }).map((one) => one.id)).toContain("ered-mithrin.there-and-back-again");
  });

  it("Memory Hoarder: fifteen copies of encounter cards in the pool", () => {
    expect(idsOf(earned([], [emceSave("a", { encounterPool: { "1": 10, "2": 5 } })]))).toContain("ered-mithrin.memory-hoarder");
    expect(idsOf(earned([], [emceSave("a", { encounterPool: { "1": 10, "2": 4 } })]))).not.toContain("ered-mithrin.memory-hoarder");
    expect(idsOf(earned([], [emceSave("a")]))).not.toContain("ered-mithrin.memory-hoarder");
  });

  it("Mini-Boss: Dagnir's Spawn defeated five times across the campaign's games", () => {
    const some = (n: number, id: string) => runOf({ id, kind: "campaign", refId: "a", campaignId: "ered-mithrin", play: quietPlay({ destroyedAt: { [NAMES.dagnirsSpawn]: Array.from({ length: n }, () => 1) } }) });
    expect(idsOf(earned([some(2, "x"), some(3, "y")], [emceSave("a")]))).toContain("ered-mithrin.mini-boss");
    expect(idsOf(earned([some(2, "x"), some(2, "y")], [emceSave("a")]))).not.toContain("ered-mithrin.mini-boss");
    // Another save's games do not add.
    expect(idsOf(earned([some(2, "x"), { ...some(3, "y"), refId: "b" }], [emceSave("a"), emceSave("b")]))).not.toContain("ered-mithrin.mini-boss");
  });

  it("Expert Treasure-Hunter: all nine treasures in the log", () => {
    expect(idsOf(earned([], [emceSave("a", { treasures: [...TREASURE_CODES] })]))).toContain("ered-mithrin.expert-treasure-hunter");
    expect(idsOf(earned([], [emceSave("a", { treasures: TREASURE_CODES.slice(1) })]))).not.toContain("ered-mithrin.expert-treasure-hunter");
  });

  it("Are You Experienced?: 50 XP for one player and 65 for two", () => {
    const xp = (total: number, seats: number) => dcceSave("d", { xpGained: { "voyage-across-belegaer": total }, heroesBySeat: Array.from({ length: seats }, () => []) });
    expect(idsOf(earned([], [xp(50, 1)]))).toContain("dream-chaser.are-you-experienced");
    expect(idsOf(earned([], [xp(49, 1)]))).not.toContain("dream-chaser.are-you-experienced");
    expect(idsOf(earned([], [xp(64, 2)]))).not.toContain("dream-chaser.are-you-experienced");
    expect(idsOf(earned([], [xp(65, 2)]))).toContain("dream-chaser.are-you-experienced");
  });

  it("Seek and Destroy 2: Corsair Warship destroyed six times across the campaign", () => {
    const ships = (n: number, id: string) => runOf({ id, kind: "campaign", refId: "d", campaignId: "dream-chaser", play: quietPlay({ destroyedAt: { [NAMES.corsairWarship]: Array.from({ length: n }, () => 3) } }) });
    expect(idsOf(earned([ships(3, "x"), ships(3, "y")], [dcceSave("d")]))).toContain("dream-chaser.seek-and-destroy-2-electric-boogaloo");
    expect(idsOf(earned([ships(3, "x"), ships(2, "y")], [dcceSave("d")]))).not.toContain("dream-chaser.seek-and-destroy-2-electric-boogaloo");
  });

  it("Sweet Dreams: every scenario of Dream-chaser won with the Expert Mode card", () => {
    const modes = (over: Record<string, "hard" | "expert"> = {}) => Object.fromEntries(DCCE.map((id) => [id, "expert" as const])) as Record<string, "hard" | "expert"> & typeof over;
    expect(idsOf(earned([], [dcceSave("d", { completed: DCCE, modes: modes() })]))).toContain("dream-chaser.sweet-dreams-are-made-of-this");
    expect(idsOf(earned([], [dcceSave("d", { completed: DCCE, modes: { ...modes(), "the-drowned-ruins": "hard" } })]))).not.toContain("dream-chaser.sweet-dreams-are-made-of-this");
    expect(idsOf(earned([], [dcceSave("d", { completed: DCCE.slice(1), modes: modes() })]))).not.toContain("dream-chaser.sweet-dreams-are-made-of-this");
  });
});
