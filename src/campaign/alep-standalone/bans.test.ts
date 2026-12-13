// Rules: alep.saga-rules-the-scouring-of-the-shire (data/rules/entries.json); ledger lines 500006:A:1, 500006:A:3. The Scouring of the Shire grants Frodo Baggins (500006) to the first player and refuses another Frodo Baggins and any card titled Saruman; no other standalone scenario is bound by them.
import { describe, expect, it } from "vitest";

import { loadAnyScenario, loadCampaigns } from "../../../scripts/data/load-scenarios.ts";
import { definePrinted } from "../../rules/core/printed.ts";
import { validateLoadout } from "../loadout.ts";
import { sagaRoleOf, titleBansOf } from "../saga.ts";
import { alepTitleBans } from "./bans.ts";

const scenario = (id: string) => loadAnyScenario(id);
const campaign = () => loadCampaigns().find((entry) => entry.id === "alep-standalone-scenarios") ?? loadCampaigns()[0]!;

describe("the title bans and the saga hero of The Scouring of the Shire", () => {
  it("deals Frodo Baggins (500006) as the saga hero", () => {
    expect(sagaRoleOf(campaign(), scenario("the-scouring-of-the-shire"))).toEqual({ kind: "hero", hero: "500006" });
  });

  it("bans every card titled Frodo Baggins or Saruman in this scenario, and bans nothing in the other scenarios of the set", () => {
    const bans = titleBansOf(campaign(), scenario("the-scouring-of-the-shire"));
    expect(bans.map((ban) => [ban.title, ban.types])).toEqual([["Frodo Baggins", null], ["Saruman", null]]);
    expect(alepTitleBans("the-battle-of-bywater")).toEqual([]);
  });

  it("accepts the Frodo Baggins the scenario grants and refuses another card of his title (500006:A:1)", () => {
    const hero = (code: string, name: string, sphere: "fellowship" | "tactics") => definePrinted({ code, name, type: "hero", sphere, threat: 0, willpower: 2, attack: 1, defense: 2, health: 2 });
    const cards = new Map([hero("500006", "Frodo Baggins", "fellowship"), hero("q1", "Aragorn", "tactics"), hero("q2", "Boromir", "tactics"), hero("q3", "Legolas", "tactics"), hero("01001", "Frodo Baggins", "tactics")].map((card) => [card.code, card]));
    const rules = { hero: "500006", titleBans: titleBansOf(campaign(), scenario("the-scouring-of-the-shire")) };
    expect(validateLoadout([{ heroes: ["500006", "q1", "q2", "q3"], deck: [] }], cards, false, [], [], rules)).toEqual([]);
    expect(validateLoadout([{ heroes: ["500006", "q1", "q2", "01001"], deck: [] }], cards, false, [], [], rules).some((error) => error.rule === "bannedTitle")).toBe(true);
  });
});
