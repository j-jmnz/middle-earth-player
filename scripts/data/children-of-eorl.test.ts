// Rules: alep.setup-ambush-at-erelas, alep.setup-the-battle-for-the-beacon, alep.setup-the-horse-lords-ire, alep.devoted, alep.vast, alep.loot-piles, alep.looter-x (data/rules/entries.json).
// A Long-extended Party's Children of Eorl as data (docs/scenarios/oaths-of-the-rohirrim.md): its cards carry the publisher, its three scenarios build for Normal and Easy,
// every picture is the publisher's pinned file and every ledger line is read, and nothing official moved. Ambush at Erelas, The Battle for the Beacon and The Horse Lord's Ire have their engine halves and are playable.
import { readFileSync } from "node:fs";
import path from "node:path";

import { describe, expect, it } from "vitest";

import { PLAYABLE_SCENARIOS } from "../../src/campaign/playable.ts";
import { ALEP_PACKS } from "./sources/ringsdb.ts";
import { loadCards } from "./load-cards.ts";
import { loadAnyScenario, loadCampaign } from "./load-scenarios.ts";
import { DATA_DIR } from "./paths.ts";
import { keyOf, loadLedger } from "./printed/ledger.ts";
import { pinsByCode, publisherPins } from "./printed/fan-made-pins.ts";
import { readOathsOfTheRohirrim } from "./normalize/setup-oaths-of-the-rohirrim.ts";
import { nameIndex, parseSetup } from "./normalize/setup-text.ts";

const cards = loadCards();
const coe = cards.filter((card) => card.printings.some((printing) => printing.pack === "CoE"));
// Every pack of the cycle (ALEP_PACKS): the Adventure Packs have their own test (adventure-packs.test.ts).
const alep = cards.filter((card) => card.printings.some((printing) => ALEP_PACKS.includes(printing.pack)));
const ledger = loadLedger();
const SCENARIOS = {
  "ambush-at-erelas": { normal: 37, easy: 25, sets: ["Ambush at Erelas", "Rohan Weather", "Rohan Encampment"], stages: 2 },
  "the-battle-for-the-beacon": { normal: 45, easy: 32, sets: ["The Battle for the Beacon", "Dunlending Warriors", "Faithless Rohirrim"], stages: 3 },
  "the-horse-lords-ire": { normal: 44, easy: 37, sets: ["The Horse Lord’s Ire", "Orc-host", "Rohan Lands"], stages: 3 },
} as const;

describe("Children of Eorl cards", () => {
  it("have the code the collector number gives under the 300 prefix, the publisher and the set version as origin, and no RingsDB picture path", () => {
    expect(coe).toHaveLength(93);
    for (const card of coe) {
      expect(card.code, card.name).toBe(`300${String(card.printings[0]?.number).padStart(3, "0")}`);
      expect(card.origin, card.name).toEqual({ publisher: "alep", version: "2026-12-06" });
      expect(card.imagesrc, card.name).toBeNull();
    }
  });

  it("carry the keywords of the rules sheet: Devoted on four player cards, Vast on the four Rohan locations, Looter X on the five enemies (alep.devoted, alep.vast, alep.looter-x)", () => {
    const named = (key: "devoted" | "vast" | "looter") => coe.filter((card) => card.keywords?.[key] !== undefined).map((card) => `${card.name}${key === "looter" ? ` ${card.keywords?.looter}` : ""}`).sort();
    expect(named("devoted")).toEqual(["Deeping Bowman", "Deeping Defender", "Rammas Lookout", "Rammas Sentry"]);
    expect(named("vast")).toEqual(["Endless Grasslands", "Humpbacked Downs", "Wild Country", "Windworn Villages"]);
    // Looter 0 is a keyword: the card keeps its 0.
    expect(named("looter")).toEqual(["Brigand Ringleader 3", "Grasping Slaver 2", "Pillaging Swordsman 1", "Sneaky Thief 0", "Vengeful Bowman 2"]);
    // Only a card of this box prints one of them.
    const box = new Set(alep.map((card) => card.code));
    expect(cards.filter((card) => !box.has(card.code) && (card.keywords?.devoted || card.keywords?.vast || card.keywords?.looter !== undefined)).map((card) => card.code)).toEqual([]);
  });

  it("leave every official card without an origin", () => {
    const alepCodes = new Set(alep.map((card) => card.code));
    expect(cards.filter((card) => !alepCodes.has(card.code) && card.origin !== undefined).map((card) => card.code)).toEqual([]);
  });

  it("each have a picture pinned in the publisher's source, a ledger entry for every side and a read line", () => {
    const sources = (JSON.parse(readFileSync(path.join(DATA_DIR, "sources.json"), "utf8")) as { sources: Record<string, { files: { path: string; url: string; sha256: string }[] }> }).sources;
    const pins = pinsByCode(publisherPins(sources, "alep"), coe);
    for (const card of coe) {
      for (const side of card.back ? (["A", "B"] as const) : (["A"] as const)) {
        const key = keyOf(card.code, side);
        const entry = ledger.byKey.get(key);
        expect(entry, `${key} has a ledger entry`).toBeDefined();
        expect(pins.get(key), `${key} has a pinned picture`).toBeDefined();
        expect(entry?.scan, key).toEqual({ url: pins.get(key)?.url, sha256: pins.get(key)?.sha256 });
        expect(entry?.publisher, key).toBe("alep");
        expect(entry?.version, key).toBe("2026-12-06");
        expect(entry?.readBy, `${key} is read`).not.toBe("");
      }
    }
  });
});

describe("Oaths of the Rohirrim", () => {
  it("is a fan-made cycle of nine scenarios, the three Children of Eorl ones Ambush at Erelas, The Battle for the Beacon and The Horse Lord's Ire playable, and The Aldburg Plot the first Adventure Pack one built", () => {
    const cycle = loadCampaign("oaths-of-the-rohirrim");
    expect(cycle.scenarios).toEqual([...Object.keys(SCENARIOS), "the-aldburg-plot", "fire-on-the-eastemnet", "the-gap-of-rohan", "the-glittering-caves", "mustering-of-the-rohirrim", "blood-in-the-isen"]);
    expect(cycle.later ?? []).toEqual([]);
    const index = (JSON.parse(readFileSync(path.join(DATA_DIR, "campaigns", "index.json"), "utf8")) as { id: string; origin?: { publisher: string }; playable: boolean; kind: string }[]).find((entry) => entry.id === "oaths-of-the-rohirrim");
    expect(index).toMatchObject({ origin: { publisher: "alep" }, playable: true, kind: "cycle" });
    for (const id of cycle.scenarios) expect(PLAYABLE_SCENARIOS.includes(id)).toBe(id in SCENARIOS || id === "the-aldburg-plot" || id === "fire-on-the-eastemnet" || id === "the-gap-of-rohan" || id === "the-glittering-caves" || id === "mustering-of-the-rohirrim" || id === "blood-in-the-isen");
  });

  it.each(Object.entries(SCENARIOS))("builds %s with Hall of Beorn's Normal and Easy counts, its encounter sets and the publisher as origin", (id, want) => {
    const scenario = loadAnyScenario(id);
    expect(scenario.origin).toEqual({ publisher: "alep" });
    expect(scenario.encounterSets.map((set) => set.name)).toEqual(want.sets);
    const dealt = scenario.cards.filter((card) => card.pile !== "quest");
    expect(dealt.reduce((sum, card) => sum + card.normal, 0)).toBe(want.normal);
    expect(dealt.reduce((sum, card) => sum + card.easy, 0)).toBe(want.easy);
    expect(scenario.cards.filter((card) => card.pile === "quest")).toHaveLength(want.stages);
  });
});

describe("the Setup reader of Oaths of the Rohirrim", () => {
  const byName = (name: string) => cards.find((card) => card.name === name && card.origin !== undefined);
  const code = (name: string) => byName(name)?.code ?? "";
  const names = nameIndex(coe, new Set());
  const parse = (text: string) => parseSetup(text, names);

  it("reads Drive Them Away: a different enemy for each player", () => {
    const parsed = parse(ledger.byKey.get(keyOf("300086", "A"))?.lines.join(" ") ?? "");
    expect(parsed.unread).toEqual([]);
    expect(parsed.clauses).toContainEqual({ kind: "step", step: "eachPlayerAddsEnemy", codes: [] });
  });

  it("reads Battle for the Hill: a copy of Enraged Dunlending for each player and the side quest's named side", () => {
    const parsed = parse(ledger.byKey.get(keyOf("300088", "A"))?.lines.join(" ") ?? "");
    expect(parsed.unread).toEqual([]);
    expect(parsed.clauses).toContainEqual({ kind: "stage", codes: [code("Enraged Dunlending")], perPlayer: 1, count: 0 });
    expect(parsed.clauses).toContainEqual({ kind: "stage", codes: [code("Reclaim the Beacon")], perPlayer: null, count: 1 });
  });

  it("accepts the ledger's Per Player and the lower case alike", () => {
    for (const word of ["1 Per Player", "1 per player"]) {
      const parsed = parse(`Setup: Add Erelas Beacon and ${word} Enraged Dunlendings to the staging area.`);
      expect(parsed.unread, word).toEqual([]);
      expect(parsed.clauses, word).toContainEqual({ kind: "stage", codes: [code("Enraged Dunlending")], perPlayer: 1, count: 0 });
    }
  });

  it("reads Thieves and Coursers: Thruk and every Mount aside, two Mounts staged, each other player's discard", () => {
    const parsed = parse(ledger.byKey.get(keyOf("300091", "A"))?.lines.join(" ") ?? "");
    const mounts = [code("Felaróf")];
    expect(parsed.unread).toEqual([]);
    expect(parsed.clauses).toContainEqual({ kind: "aside", codes: [code("Thruk"), ...mounts], allCopies: false });
    expect(mounts[0]).not.toBe("");
    expect(parsed.clauses).toContainEqual({ kind: "stage", codes: [code("Flinthoof"), code("Brightmane")], perPlayer: null, count: 1 });
    expect(parsed.clauses).toContainEqual({ kind: "discardToStaging", types: ["enemy", "location"], amount: "playersLessOne", eachPlayer: true, shuffleFirst: false });
  });

  it("leaves the aside sentence unread when its enemy count is not the set's", () => {
    const sentence = (count: number) => `Set Thruk, the Mount objectives, and the ${count} enemies from the Orc-host encounter set aside, out of play.`;
    const enemies = coe.filter((card) => card.type === "enemy" && card.encounterSet === "Orc-host").reduce((sum, card) => sum + card.quantity, 0);
    expect(enemies).toBe(8);
    const reveal = ["The first player reveals Flinthoof and Brightmane and adds them to the staging area"];
    const read = (count: number, after: readonly string[]) => readOathsOfTheRohirrim(sentence(count).replace(/\.$/, ""), names, after);
    expect(read(8, reveal)).toHaveLength(2);
    // The reader returns null, so it never sets the wrong number of enemies aside, nor guesses the Mounts when no sentence reveals two of them.
    for (const count of [7, 9]) expect(read(count, reveal)).toBeNull();
    expect(read(8, [])).toBeNull();
  });
});
