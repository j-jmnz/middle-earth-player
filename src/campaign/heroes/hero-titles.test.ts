import { describe, expect, it } from "vitest";

import type { PrintedCard } from "../../rules/core/printed.ts";
import { emptyLog, type CampaignLog, type PoolCard } from "../log.ts";
import { relistedLog } from "./hero-titles.ts";

// Two versions of Aragorn, the granted ☺ one, two of Merry, and an ally who shares a hero's title.
const CARDS = new Map(
  [["a1", "Aragorn", "hero"], ["a2", "Aragorn", "hero"], ["granted", "Aragorn", "hero"], ["m1", "Merry", "hero"], ["m2", "Merry", "hero"], ["f1", "Faramir", "ally"], ["f2", "Faramir", "hero"]].map(([code, name, type]) => [code!, { code, name, type } as PrintedCard]),
);
const on = (attachedTo: string | null): PoolCard => ({ code: "boon", back: "player", burdenSet: null, attachedTo, seat: 0 });
const relisted = (log: Partial<CampaignLog>, heroes: readonly string[], granted: string | null = null) => relistedLog({ ...emptyLog(1), ...log }, [heroes], granted, CARDS);

describe("relistedLog", () => {
  it("reads every line that names a hero as the version that starts (ruling 2.90)", () => {
    const log = relisted({ heroesBySeat: [["a1", "m1"]], campaignPool: [on("m1"), on(null)], captives: [{ seat: 0, hero: "m1" }], prisoner: "m1", heroDamage: { m1: 2, a1: 1 }, determined: ["m1"] }, ["a1", "m2"]);
    expect(log).toMatchObject({ heroesBySeat: [["a1", "m2"]], campaignPool: [on("m2"), on(null)], captives: [{ seat: 0, hero: "m2" }], prisoner: "m2", heroDamage: { m2: 2, a1: 1 }, determined: ["m2"] });
  });

  it("keeps a hero with no version at the table, a fallen one, and an ally of a hero's title", () => {
    const log = relisted({ heroesBySeat: [["a1", "m1"]], fallenHeroesBySeat: [["m1"]], campaignPool: [on("a1")], determined: ["f1"] }, ["m2", "f2"]);
    expect(log).toMatchObject({ heroesBySeat: [["a1", "m1"]], campaignPool: [on("a1")], determined: ["f1"] });
  });

  it("gives the granted hero the Permanent cards alone (mec112.campaign-mode-aragorn)", () => {
    const log = relisted({ heroesBySeat: [["a1", "m1"]], campaignPool: [on("a1")], captives: [{ seat: 0, hero: "a1" }] }, ["granted", "m1"], "granted");
    expect(log).toMatchObject({ heroesBySeat: [["a1", "m1"]], campaignPool: [on("granted")], captives: [{ seat: 0, hero: "a1" }] });
  });

  it("lists a hero once when an older log holds two versions of him", () => {
    expect(relisted({ heroesBySeat: [["m1", "m2", "a1"]] }, ["m2", "a1"]).heroesBySeat).toEqual([["m2", "a1"]]);
  });
});
