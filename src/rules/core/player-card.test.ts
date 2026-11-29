// Rules: hrd.objective-heroes, rr.objective-cards, rr.ownership-and-control, rr.immune, dcce.encounter-cards, mec109.immune-to-player-card-effects (data/rules/entries.json). Whose effects are player card effects, read from the printed cards of data/cards.
import { describe, expect, it } from "vitest";

import { loadPrinted } from "../../../test/harness/catalog.ts";
import { isPlayerCard } from "./printed.ts";

const HERO = "01001";
const ALLY = "01029";
const ATTACHMENT = "01026";
const EVENT = "01051";
const OBJECTIVE_HEROES = { Yazan: "16033", Kahliel: "16031", Firyal: "16032", Jubayr: "16034" };
// Objective allies: Farin, Captain Sahír and Na'asiyah, Faramir and Gríma belong to an encounter set; Mendor and Gwaihir print none.
const OBJECTIVE_ALLIES = { Farin: "22126", Faramir: "06132", "Captain Sahír": "11077", "Na'asiyah": "11079", Gríma: "07016", Mendor: "01135", Gwaihir: "146041" };

describe("isPlayerCard, read from the printed cards", () => {
  it("a hero, an ally, an attachment and an event of a player deck are player cards", async () => {
    const cards = await loadPrinted([HERO, ALLY, ATTACHMENT, EVENT]);
    for (const code of [HERO, ALLY, ATTACHMENT, EVENT]) expect(isPlayerCard(cards.get(code)!), code).toBe(true);
  });
  it("an objective hero functions the same as a regular hero, so its effects are player card effects (hrd.objective-heroes)", async () => {
    const cards = await loadPrinted(Object.values(OBJECTIVE_HEROES));
    for (const [name, code] of Object.entries(OBJECTIVE_HEROES)) expect(isPlayerCard(cards.get(code)!), name).toBe(true);
  });
  it("an objective ally is an encounter card, with an encounter set or none: no rule span makes it a hero", async () => {
    const cards = await loadPrinted(Object.values(OBJECTIVE_ALLIES));
    for (const [name, code] of Object.entries(OBJECTIVE_ALLIES)) expect(isPlayerCard(cards.get(code)!), name).toBe(false);
  });
});
