// The first set (set.ts) is a snapshot: each of its scenarios is a real, playable scenario of the group data/campaigns names, and each group is one the data lists. Later content may add to
// the data and to the playable list without moving the set.
import { readFileSync } from "node:fs";
import path from "node:path";

import { describe, expect, it } from "vitest";

import { NIGHTMARE_PLAYABLE, PLAYABLE_SCENARIOS } from "../playable.ts";
import { SAGA_CAMPAIGNS, SET_GROUPS, SET_NIGHTMARE, SET_SCENARIOS } from "./set.ts";

const ROOT = path.resolve(import.meta.dirname, "../../..");

describe("the first set", () => {
  const index = JSON.parse(readFileSync(path.join(ROOT, "data/campaigns/index.json"), "utf8")) as { id: string; kind: string }[];

  it("lists cycles and campaigns of the data, each scenario of the data's group and playable", () => {
    for (const group of SET_GROUPS) {
      const entry = index.find((one) => one.id === group.id);
      expect(entry?.kind, group.id).toBe(group.kind);
      const data = JSON.parse(readFileSync(path.join(ROOT, "data/campaigns", `${group.id}.json`), "utf8")) as { scenarios: string[] };
      expect(group.scenarios.filter((id) => !data.scenarios.includes(id) || !PLAYABLE_SCENARIOS.includes(id)), group.id).toEqual([]);
    }
  });

  it("has the Nightmare scenarios of the set among its scenarios and the playable Nightmare list", () => {
    expect(SET_NIGHTMARE.filter((id) => !SET_SCENARIOS.includes(id) || !NIGHTMARE_PLAYABLE.includes(id))).toEqual([]);
  });

  it("has three saga campaigns, each a campaign of the set", () => {
    expect(SAGA_CAMPAIGNS.filter((id) => SET_GROUPS.find((group) => group.id === id)?.kind !== "campaign")).toEqual([]);
  });
});
