// The configuration of a table made before its game is known (docs/architecture.md, Online session, The configuration).
import Database from "better-sqlite3";
import { drizzle } from "drizzle-orm/better-sqlite3";
import { describe, expect, it } from "vitest";

import { EFFECTS } from "../../effects/index.ts";
import { loadCampaign, loadScenario } from "../../../scripts/data/load-scenarios.ts";
import { temporaryCatalog } from "../../../test/harness/temp-catalog.ts";
import { dealtCodes, loadWorld } from "../world.ts";
import { resumeStandalone } from "../standalone.ts";
import { handOverGame } from "./hand-over.ts";
import { freshActive } from "./session/base.ts";

import { codesOfFace, countedCards, crossProblem, faceOf, onlineDeckOf, parseOnlineDeck } from "./deck.ts";
import { ENGINE_VERSION } from "../../rules/engine/version.ts";
import { DIFFICULTIES, isHouseRule, startingResourceChoices } from "../../catalog/scenario-data.ts";
import { carriedResources, ONLINE_DECK_ID, onlineConfig, onlineLoadout, openSpecOf, resourcesOfRoom } from "./config.ts";
import { houseRuleAllowed, OpenSpecSchema, type RoomView } from "./protocol/index.ts";

const deck = { heroes: ["01001"], deck: ["01020"], side: [], ringBearer: null };

describe("the configuration of an online table", () => {
  it("holds an empty context, no scenario and this build's engine until a deal", () => {
    const config = onlineConfig({ worldFor: () => null, nonce: "n" });
    expect(config.expected).toEqual({ scenarioId: "", seatCount: 2 });
    expect(config.stamp).toEqual({ engine: ENGINE_VERSION, world: 0 });
  });

  it("carries the host's open spec and nothing for a guest", () => {
    const spec = openSpecOf("a-shadow-of-the-past", "Normal", { openHands: false, spectators: false });
    expect(onlineConfig({ worldFor: () => null, nonce: "n", openSpec: spec }).openSpec).toEqual(spec);
    expect(onlineConfig({ worldFor: () => null, nonce: "n" }).openSpec).toBeUndefined();
  });

  it("learns the scenario from the room's picture with the deal, and cannot deal a deck that is not one or a scenario this device lacks", () => {
    const asked: string[] = [];
    const config = onlineConfig({ worldFor: (id) => (asked.push(id), null), nonce: "n" });
    expect(() => config.open({ decks: [{ no: 1 }, deck], seed: 1 }, null)).toThrow("not one this app can deal");
    expect(() => config.open({ decks: [deck, deck], seed: 1 }, { scenarioId: "the-hunt-for-gollum", difficulty: "Nightmare" } as RoomView)).toThrow("not on this device");
    expect(asked).toEqual(["the-hunt-for-gollum"]);
    expect(config.expected.scenarioId).toBe("the-hunt-for-gollum");
  });

  it("takes the scenario and difficulty of a table opened from a stored copy from the copy's name of the game, and the room's picture wins when there is one", () => {
    const asked: string[] = [];
    const config = onlineConfig({ worldFor: (id) => (asked.push(id), null), nonce: "n" });
    expect(() => config.open({ decks: [deck, deck], seed: 1 }, null, { scenarioId: "the-hunt-for-gollum", difficulty: "Nightmare" })).toThrow("not on this device");
    expect(config.expected.scenarioId).toBe("the-hunt-for-gollum");
    expect(() => config.open({ decks: [deck, deck], seed: 1 }, { scenarioId: "a-shadow-of-the-past", difficulty: "Easy" } as RoomView, { scenarioId: "the-hunt-for-gollum", difficulty: "Nightmare" })).toThrow("not on this device");
    expect(asked).toEqual(["the-hunt-for-gollum", "a-shadow-of-the-past"]);
  });

  it("makes the loadout of two decks with the first seat's Ring-bearer", () => {
    const loadout = onlineLoadout("a-shadow-of-the-past", "Easy", [{ ...deck, ringBearer: "09001" }, deck]);
    expect(loadout.ringBearer).toBe("09001");
    expect(loadout.seats.map((seat) => seat.heroes)).toEqual([["01001"], ["01001"]]);
  });

  it("deals two decks that no saved deck holds on a real world, and holds the game it dealt", () => {
    const campaign = loadCampaign();
    const catalog = drizzle(new Database(temporaryCatalog(), { readonly: true }));
    const stealth = campaign.starterDecks.find((entry) => entry.id === "stealth-and-steadfastness");
    const wisdom = campaign.starterDecks.find((entry) => entry.id === "wisdom-and-wizardry");
    const asDeck = (starter: typeof stealth, ringBearer: string | null) => ({
      heroes: starter?.rows.filter((row) => row.type === "hero").map((row) => row.code) ?? [],
      deck: starter?.rows.filter((row) => row.type !== "hero").flatMap((row) => Array.from({ length: row.count }, () => row.code)) ?? [],
      side: [],
      ringBearer,
    });
    const decks: [ReturnType<typeof asDeck>, ReturnType<typeof asDeck>] = [asDeck(stealth, "141001"), asDeck(wisdom, null)];
    const codes = decks.flatMap((one) => [...one.heroes, ...one.deck, ...(one.ringBearer ? [one.ringBearer] : [])]);
    const config = onlineConfig({ worldFor: (id) => loadWorld(catalog, campaign, loadScenario(id), EFFECTS, codes), nonce: "n" });
    const state = config.open({ decks, seed: 7 }, { scenarioId: "a-shadow-of-the-past", difficulty: "Normal" } as RoomView);
    expect(state.seatCount).toBe(2);
    expect(config.dealt()?.loadout.seats.map((seat) => seat.deckId)).toEqual([ONLINE_DECK_ID, ONLINE_DECK_ID]);

    // The game one device keeps when the room closes opens as a two-handed standalone game (hand-over.ts).
    const dealt = config.dealt();
    expect(dealt).not.toBeNull();
    if (!dealt) return;
    const game = handOverGame({ code: "r", campaignId: campaign.id, loadout: dealt.loadout, active: freshActive(config, 7) });
    const world = loadWorld(catalog, campaign, loadScenario("a-shadow-of-the-past"), EFFECTS, dealtCodes(game.loadout));
    expect(resumeStandalone(game, world).ok).toBe(true);
  });
  it("deals a pre-built deck, whose minimum is 0, and sends it as 1 so an older app reads it too", () => {
    const campaign = loadCampaign();
    const catalog = drizzle(new Database(temporaryCatalog(), { readonly: true }));
    const cards = ["01013", "01014", "01015"].flatMap((code) => [code, code, code]);
    const host = onlineDeckOf({ deckId: "a", heroes: ["01001"], deck: cards, minimum: 0 }, "141001");
    const guest = onlineDeckOf({ deckId: "b", heroes: ["01004"], deck: cards, minimum: 0 }, null);
    expect([host.minimum, guest.minimum]).toEqual([1, 1]);
    const config = onlineConfig({ worldFor: (id, codes) => loadWorld(catalog, campaign, loadScenario(id), EFFECTS, codes), nonce: "n" });
    const room = { scenarioId: "a-shadow-of-the-past", difficulty: "Normal" } as RoomView;
    expect(config.open({ decks: [host, guest], seed: 7 }, room).seatCount).toBe(2);
    // A table dealt before the change holds the 0: it opens too.
    expect(config.open({ decks: [{ ...host, minimum: 0 }, { ...guest, minimum: 0 }], seed: 7 }, room).seatCount).toBe(2);
  });

  it("lists in a saga face the cards with a Ring-bearer's title, so the waiting room refuses them before the deal does", () => {
    const campaign = loadCampaign();
    const catalog = drizzle(new Database(temporaryCatalog(), { readonly: true }));
    const frodo = "307014";
    const guest = { ...deck, heroes: ["01004"], deck: [frodo, "01013"] };
    const world = loadWorld(catalog, campaign, loadScenario("a-shadow-of-the-past"), EFFECTS, ["01001", "01004", "01013", frodo, "141001"]);
    const faces = [faceOf(world, 0, { ...deck, ringBearer: "141001" }), faceOf(world, 1, guest)] as const;
    expect(faces[1].shared).toEqual([frodo]);
    expect(crossProblem(faces[0], faces[1], (code) => world.cards.get(code)?.name ?? code)).toContain("Frodo Baggins");
  });

  it("lists the deck's cards with their copies in a face only at a table with Open hands on", () => {
    const campaign = loadCampaign();
    const catalog = drizzle(new Database(temporaryCatalog(), { readonly: true }));
    const stealth = campaign.starterDecks.find((entry) => entry.id === "stealth-and-steadfastness");
    const heroes = stealth?.rows.filter((row) => row.type === "hero").map((row) => row.code) ?? [];
    const cards = stealth?.rows.filter((row) => row.type !== "hero").flatMap((row) => Array.from({ length: row.count }, () => row.code)) ?? [];
    const own = { heroes, deck: cards, side: [], ringBearer: "141001" };
    const world = loadWorld(catalog, campaign, loadScenario("a-shadow-of-the-past"), EFFECTS, [...heroes, ...cards, "141001"]);
    const closed = faceOf(world, 0, own);
    expect(closed.cards).toBeUndefined();
    const open = faceOf(world, 0, own, true);
    expect(open.cards).toEqual(countedCards(cards));
    expect(open.cards?.reduce((sum, [, copies]) => sum + copies, 0)).toBe(cards.length);
    expect({ ...open, cards: undefined }).toEqual({ ...closed, cards: undefined });
    expect(faceOf(world, 0, { ...own, deck: [...cards].reverse() }, true)).toEqual(open);
    expect(codesOfFace(open)).toEqual(expect.arrayContaining(cards));
    expect(codesOfFace(closed)).not.toEqual(expect.arrayContaining(cards));
  });
});

describe("Master Burglar in an online deck (503071:A:2)", () => {
  it("503071:A:2 the hero it goes on is part of the deck message and of the dealt loadout", () => {
    const sent = onlineDeckOf({ deckId: "saved", heroes: ["01001"], deck: ["01020"], masterBurglar: "01001" }, null);
    expect(sent.masterBurglar).toBe("01001");
    expect(parseOnlineDeck(JSON.parse(JSON.stringify(sent)))?.masterBurglar).toBe("01001");
    expect(onlineDeckOf({ deckId: "saved", heroes: ["01001"], deck: [] }, null)).not.toHaveProperty("masterBurglar");
    expect(onlineLoadout("the-hunt-for-gollum", "Normal", [sent, deck]).seats.map((seat) => seat.masterBurglar)).toEqual(["01001", undefined]);
  });
});

describe("the house rule number of starting resources at an online table (docs/brief.md, Core round)", () => {
  const options = { openHands: false, spectators: false };

  it("opens a table with the number only when it is not the printed one, and a table as printed opens with the spec it always had", () => {
    expect(openSpecOf("a-shadow-of-the-past", "Normal", options, false, false, 2).startingResources).toBe(2);
    expect(openSpecOf("a-shadow-of-the-past", "Easy", options, false, false, 3).startingResources).toBe(3);
    for (const printed of [openSpecOf("a-shadow-of-the-past", "Normal", options, false, false, 0), openSpecOf("a-shadow-of-the-past", "Easy", options, false, false, 1), openSpecOf("a-shadow-of-the-past", "Nightmare", options, false, false, 2), openSpecOf("a-shadow-of-the-past", "Normal", options)]) {
      expect(printed).not.toHaveProperty("startingResources");
    }
    expect(openSpecOf("a-shadow-of-the-past", "Normal", options, true, true)).toEqual({ scenarioId: "a-shadow-of-the-past", difficulty: "Normal", engineVersion: ENGINE_VERSION, isPublic: true, announce: true, options });
  });

  it("is a number the room allows exactly when the app's own rule says it is a house rule number", () => {
    for (const difficulty of [...DIFFICULTIES, "Heroic", null]) {
      for (const count of [0, 1, 2, 3, 4]) {
        const app = (DIFFICULTIES as readonly (string | null)[]).includes(difficulty) && count <= 3 && startingResourceChoices(difficulty as (typeof DIFFICULTIES)[number]).includes(count as 0) && isHouseRule(difficulty as (typeof DIFFICULTIES)[number], count as 0);
        expect(houseRuleAllowed(difficulty, count), `${difficulty} ${count}`).toBe(app);
        expect(OpenSpecSchema.safeParse({ ...openSpecOf("a-shadow-of-the-past", "Normal", options), difficulty, startingResources: count }).success, `${difficulty} ${count}`).toBe(app);
      }
    }
  });

  it("reads a room's number only when it is one the difficulty allows", () => {
    expect(resourcesOfRoom("Normal", 2)).toBe(2);
    expect(resourcesOfRoom("Easy", 1)).toBeUndefined();
    expect(resourcesOfRoom("Normal", undefined)).toBeUndefined();
    expect(resourcesOfRoom("Nightmare", 3)).toBeUndefined();
  });

  it("carries the dealt number to a Play again table only at the same difficulty", () => {
    expect(carriedResources({ difficulty: "Normal", startingResources: 2 }, "Normal")).toBe(2);
    expect(carriedResources({ difficulty: "Normal", startingResources: 2 }, "Easy")).toBeUndefined();
    expect(carriedResources({ difficulty: "Normal" }, "Normal")).toBeUndefined();
  });

  it("makes the loadout of both seats with the number, and none for a table as printed", () => {
    expect(onlineLoadout("a-shadow-of-the-past", "Normal", [deck, deck], 3).startingResources).toBe(3);
    expect(onlineLoadout("a-shadow-of-the-past", "Normal", [deck, deck])).not.toHaveProperty("startingResources");
  });

  it("deals the same game on the host's device and the guest's: both read the number from the room, and the heroes start with it", () => {
    const campaign = loadCampaign();
    const catalog = drizzle(new Database(temporaryCatalog(), { readonly: true }));
    const stealth = campaign.starterDecks.find((entry) => entry.id === "stealth-and-steadfastness");
    const wisdom = campaign.starterDecks.find((entry) => entry.id === "wisdom-and-wizardry");
    const asDeck = (starter: typeof stealth, ringBearer: string | null) => ({
      heroes: starter?.rows.filter((row) => row.type === "hero").map((row) => row.code) ?? [],
      deck: starter?.rows.filter((row) => row.type !== "hero").flatMap((row) => Array.from({ length: row.count }, () => row.code)) ?? [],
      side: [],
      ringBearer,
    });
    const decks: [ReturnType<typeof asDeck>, ReturnType<typeof asDeck>] = [asDeck(stealth, "141001"), asDeck(wisdom, null)];
    const codes = decks.flatMap((one) => [...one.heroes, ...one.deck, ...(one.ringBearer ? [one.ringBearer] : [])]);
    const worldFor = (id: string) => loadWorld(catalog, campaign, loadScenario(id), EFFECTS, codes);
    const room = { scenarioId: "a-shadow-of-the-past", difficulty: "Normal", startingResources: 3 } as RoomView;
    const host = onlineConfig({ worldFor, nonce: "h", difficulty: "Normal", openSpec: openSpecOf("a-shadow-of-the-past", "Normal", options, false, false, 3) });
    const guest = onlineConfig({ worldFor, nonce: "g" });
    const fromHost = host.open({ decks, seed: 7 }, room);
    const fromGuest = guest.open({ decks, seed: 7 }, room);
    expect(JSON.stringify(fromHost)).toBe(JSON.stringify(fromGuest));
    expect(host.dealt()?.startingResources).toBe(3);
    expect(guest.dealt()?.startingResources).toBe(3);
    expect(guest.dealt()?.loadout.startingResources).toBe(3);
    const resources = (state: typeof fromGuest) => state.seats.flatMap((seat) => seat.heroes.map((id) => state.cards[id]?.resources));
    expect(new Set(resources(fromGuest))).toEqual(new Set([3]));
    // A table as printed deals Normal's printed 0, and the same game opened from a stored copy's name of the game deals the number again.
    const printed = onlineConfig({ worldFor, nonce: "p" }).open({ decks, seed: 7 }, { scenarioId: "a-shadow-of-the-past", difficulty: "Normal" } as RoomView);
    expect(new Set(resources(printed))).toEqual(new Set([0]));
    const stored = onlineConfig({ worldFor, nonce: "s" });
    expect(JSON.stringify(stored.open({ decks, seed: 7 }, null, { scenarioId: "a-shadow-of-the-past", difficulty: "Normal", startingResources: 3 }))).toBe(JSON.stringify(fromGuest));
  });
});

describe("the Mirror log in an online deck (alep.the-mirror-of-galadriel-earning-a-boon)", () => {
  it("is part of the deck message and of the dealt loadout, and absent for an empty log", () => {
    const sent = onlineDeckOf({ deckId: "saved", heroes: ["01001"], deck: ["01020"], mirrorLog: { "505043": ["505011", "505011"], "506072": [] } }, null);
    expect(sent.mirrorLog).toEqual({ "505043": ["505011", "505011"] });
    expect(parseOnlineDeck(JSON.parse(JSON.stringify(sent)))?.mirrorLog).toEqual({ "505043": ["505011", "505011"] });
    expect(onlineDeckOf({ deckId: "saved", heroes: ["01001"], deck: [], mirrorLog: { "505043": [] } }, null)).not.toHaveProperty("mirrorLog");
    expect(onlineLoadout("the-mirror-of-galadriel", "Normal", [sent, deck]).seats.map((seat) => seat.mirrorLog)).toEqual([{ "505043": ["505011", "505011"] }, undefined]);
  });
});
