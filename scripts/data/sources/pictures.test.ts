import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";

import { describe, expect, it } from "vitest";

import { DATA_DIR } from "../paths.ts";
import { MEC108_CHANGED, MEC109_CHANGED, MEC112_CHANGED, MEC113_CHANGED } from "../printed/scope.ts";
import type { Card } from "../../../src/catalog/card-facts.ts";
import { backPictureOf } from "../back-picture.ts";
import { loadCards } from "../load-cards.ts";
import { pinsByCode, publisherPins } from "../printed/fan-made-pins.ts";
import { cardgameToolsFile, fallbackUrls, lettersOf, PDF_PAGES, pictureTargets, productsOfPacks } from "./pictures.ts";

describe("pictures", () => {
  it("files a printing under the cardgame.tools product of its pack", () => {
    const products = productsOfPacks(
      [
        { code: "RevCore", name: "Revised Core Set" },
        { code: "TBR", name: "The Black Riders" },
        { code: "MotKA", name: "Messenger of the King Allies" },
      ],
      [
        { code: "MEC101", name: "Revised Core Set", type: "Core" },
        { code: "MEC32", name: "The Black Riders", type: "Saga_Expansion" },
        { code: "uMEN19", name: "The Black Riders", type: "Nightmare_Expansion" },
        { code: "MEC16", name: "The Hobbit: Over Hill and Under Hill", type: "Saga_Expansion" },
      ],
    );
    expect(products.get("RevCore")).toBe("MEC101");
    expect(products.get("TBR")).toBe("MEC32");
    expect(products.get("OHaUH")).toBe("MEC16");
    expect(products.get("TFotR")).toBe("MEC109");
    expect(products.get("TTwT")).toBe("MEC112");
    expect(products.has("MotKA")).toBe(false);
  });

  it("takes a side's file from the first printing whose slug names the card, else the RingsDB picture", () => {
    const rows = new Map([
      ["MEC101 1", { slug: "Hero-Aragorn-Leadership", front: "MEC01-1-front-Hero-Aragorn-Leadership.jpg", back: null }],
      ["MEC102 51", { slug: "Campaign-The_Caves_of_Nibin-Dum", front: "front.jpg", back: "back.jpg" }],
    ]);
    const products = new Map([
      ["RevCore", "MEC101"],
      ["DoM", "MEC102"],
    ]);
    const printing = (pack: string, number: number) => ({ pack, number });
    const aragorn = { name: "Aragorn", printings: [printing("MotKA", 1), printing("RevCore", 1)] };
    expect(cardgameToolsFile(rows, products, aragorn, "A")).toBe("MEC01-1-front-Hero-Aragorn-Leadership.jpg");
    expect(cardgameToolsFile(rows, products, aragorn, "B")).toBeNull();
    expect(cardgameToolsFile(rows, products, { ...aragorn, name: "Théodred" }, "A")).toBeNull();
    expect(cardgameToolsFile(rows, products, { name: "The Caves of Nibin-Dûm", printings: [printing("DoM", 51)] }, "B")).toBe("back.jpg");
    expect(lettersOf("\u201cNo Time to Waste!\u201d")).toBe("notimetowaste");
    expect(
      fallbackUrls(
        {
          code: "9901014",
          type: "hero",
          back: null,
          imagesrc: "/bundles/cards/9901014.png",
          printings: [{ pack: "MotKA", number: 1, imageUrls: ["https://dragncards-lotrlcg.s3.amazonaws.com/cards/English/x.jpg", "https://s3.amazonaws.com/hallofbeorn-resources/x.jpg"] }],
        },
        "A",
      ),
    ).toEqual([
      "https://ringsdb.com/bundles/cards/9901014.png",
      "https://s3.amazonaws.com/hallofbeorn-resources/x.jpg",
      "https://dragncards-lotrlcg.s3.amazonaws.com/cards/English/x.jpg",
    ]);
  });

  it("finds a card that cardgame.tools files under another number than its printing", () => {
    const rows = new Map([
      ["MEC55 22", { slug: "EncounterSideQuest-Seek_Shade-Desert_Crossing", front: "seek-shade.jpg", back: null }],
      ["MEC55 28", { slug: "Treachery-Mirage-Desert_Crossing", front: "mirage.jpg", back: null }],
    ]);
    const file = (name: string, number: number) => cardgameToolsFile(rows, new Map([["TSoH", "MEC55"]]), { name, printings: [{ pack: "TSoH", number }] }, "A");
    expect(file("Mirage", 22)).toBe("mirage.jpg");
    expect(file("Seek Shade", 23)).toBe("seek-shade.jpg");
  });

  // A two-sided card outside the scan scope had no side B picture, so the Cards tab's Side B showed only its text (user report on A
  // Perilous Voyage, issue #414).
  it("pictures side B of a card whose side B the scan scope does not read, and keeps only the cards `--codes` names", () => {
    const hob = "https://s3.amazonaws.com/hallofbeorn-resources/Images/Cards/The-Hunt-for-the-Dreadnaught/A-Perilous-Voyage";
    const voyage = { code: "40047", type: "contract", back: { name: null, text: "x", questPoints: null, stage: null }, imagesrc: null, printings: [{ pack: "THftD", number: 47, imageUrls: [`${hob}-SideA.jpg`] }] } as unknown as Card;
    const hero = { code: "01001", type: "hero", back: null, imagesrc: null, printings: [{ pack: "Core", number: 1 }] } as unknown as Card;
    const cards = new Map([voyage, hero].map((card) => [card.code, card]));
    const keys = (codes: string[]) => pictureTargets(cards, [{ code: "01001", side: "A" }], codes).map((target) => `${target.code}.${target.side}${target.scoped ? " scoped" : ""}`);
    expect(keys([])).toEqual(["01001.A scoped", "40047.A", "40047.B"]);
    expect(keys(["40047"])).toEqual(["40047.A", "40047.B"]);
    expect(fallbackUrls(voyage, "B")).toEqual([`${hob}-SideB.jpg`]);
    expect(fallbackUrls(hero, "B")).toEqual([]);
  });

  // The pack bundles a side B only from a pin, and a release build fetches no picture: a card the catalog gives a side B picture with no
  // pin shows its side B as text alone.
  it("pins a side B picture for every card that has one", () => {
    const { sources } = JSON.parse(readFileSync(path.join(DATA_DIR, "sources.json"), "utf8")) as { sources: Record<string, { files: { path: string; url: string; sha256: string }[] } | undefined> };
    const pinned = new Set(["pictures", "scans", "nightmare"].flatMap((id) => sources[id]?.files ?? []).map((file) => /^(?:pictures|scans)\/(\w+)\.B\./.exec(file.path)?.[1]).filter((code) => code != null));
    // The Thing in the Depths (12049): its DragnCards `.B.jpg` answers 403, and Hall of Beorn lists no back for it.
    const unpictured = new Set(["12049"]);
    const missing = loadCards().filter((card) => backPictureOf(card, new Map()) !== null && !pinned.has(card.code) && !unpictured.has(card.code)).map((card) => card.code);
    expect(missing, "Run pnpm data sync pictures --codes <codes>").toEqual([]);
  });

  it("takes a double-sided card's back image for the card named by the slug's second title", () => {
    const rows = new Map([
      ["MEC108 158", { slug: "EncounterSideQuest-Protect_the_Innocent- Arnor_Ravaged-Intruders_in_Chetwood_Campaign", front: "158-front.jpg", back: "158-back.jpg" }],
    ]);
    const products = new Map([["AACE", "MEC108"]]);
    const printing = [{ pack: "AACE", number: 158 }];
    expect(cardgameToolsFile(rows, products, { name: "Protect the Innocent", printings: printing }, "A")).toBe("158-front.jpg");
    expect(cardgameToolsFile(rows, products, { name: "Arnor Ravaged", printings: printing }, "A")).toBe("158-back.jpg");
  });

  it("pins no picture to two cards, except the printings of one card face", () => {
    const { sources } = JSON.parse(readFileSync(path.join(DATA_DIR, "sources.json"), "utf8")) as { sources: Record<string, { files: { path: string; sha256: string }[] } | undefined> };
    const byHash = new Map<string, string[]>();
    for (const file of sources.pictures?.files ?? []) {
      const code = /^pictures\/(\w+)\.A\./.exec(file.path)?.[1];
      if (code) byHash.set(file.sha256, [...(byHash.get(file.sha256) ?? []), code]);
    }
    const names = new Map<string, string>();
    for (const file of readdirSync(path.join(DATA_DIR, "cards")).filter((name) => name.endsWith(".json"))) {
      for (const card of JSON.parse(readFileSync(path.join(DATA_DIR, "cards", file), "utf8")) as { code: string; name: string }[]) names.set(card.code, lettersOf(card.name));
    }
    // Two codes may share a picture only when they are one card's name (a reprint or a twin); another name is a side filed under the wrong card.
    const shared = [...byHash.values()].filter((codes) => new Set(codes.map((code) => names.get(code) ?? code)).size > 1);
    expect(shared).toEqual([]);
  });

  it("names one PDF page per side of the 21 campaign, boon and burden cards", () => {
    const keys = PDF_PAGES.map((entry) => `${entry.code}.${entry.side}`);
    expect(new Set(keys).size).toBe(keys.length);
    expect(new Set(PDF_PAGES.map((entry) => entry.code)).size).toBe(21);
    expect(keys.filter((key) => key.endsWith(".B")).sort()).toEqual(["01129.B", "01130.B", "01131.B", "41050.B", "41051.B"]);
  });

  // A card added to data/cards after the last `pnpm data sync pictures` has no picture pin, and the app bundles its small scan instead (the
  // Dream-chaser cards did, user report 2026-10-31). Every card in data/cards, which the Cards tab lists (Player, Scenario, Campaign and the
  // Messenger of the King heroes), has a side A picture, except the cards no source pictures (user decision, 2026-11-18).
  it("pins a picture for every card in data/cards", () => {
    const { sources } = JSON.parse(readFileSync(path.join(DATA_DIR, "sources.json"), "utf8")) as { sources: Record<string, { files: { path: string; url: string; sha256: string }[] } | undefined> };
    const pinned = new Set([...(sources.pictures?.files ?? []), ...(sources.nightmare?.files ?? [])].map((file) => /^pictures\/(\w+)\.A\./.exec(file.path)?.[1]).filter((code) => code != null));
    // The MEC108, MEC109, MEC112 and MEC113 printings whose wording differs keep their scan (MEC108_CHANGED, MEC109_CHANGED, MEC112_CHANGED, MEC113_CHANGED). Navigation (11084) is a rules card of The Grey Havens that
    // neither JvZijp nor cardgame.tools carries.
    // Ered Mithrin: no picture source carries the Campaign Expansion's own cards (cardgame.tools' MEC115 stops at the encounter cards, JvZijp's Drive holds
    // none of a campaign expansion's cards): the pack bundles their scan, Hall of Beorn's digital render (about 1020 × 1451), so each must have one.
    // The Campaign Expansion's 40 cards, by code (120165 is the Journey Up the Anduin campaign card; the rest are 12166 to 12204).
    // Rider of Mirkwood (51011) is the back of The Wizard's Quest's Rhosgobel on cardgame.tools, whose row names Rhosgobel only: the card keeps its scan (Hall of Beorn's, 1390 × 2083). Mendor (51111) is the back of The Woodland Realm's Spider Den the same way (scan 1464 × 2094). Chamber of Mazarbul (51211) is the back of The Mines of Moria's The Watcher the same way, and Durin's Bane (51311) the back of Escape from Khazad-dûm's Dark Pit.
    // The Crossroads Fort (17106, The Black Serpent's stage 1) and Gollum (21073, the enemy side of Sméagol / Gollum) are in the scan scope, which no picture source carries (JvZijp's Drive, FFG's PDFs and cardgame.tools hold neither): each keeps its scan,
    // Hall of Beorn's full-size card (2092 and 1472 px wide).
    const emce = ["120165", ...Array.from({ length: 39 }, (_, at) => String(12166 + at))];
    const unpictured = new Set([...MEC108_CHANGED, ...MEC109_CHANGED, ...MEC112_CHANGED, ...MEC113_CHANGED, "11084", "51011", "51111", "51211", "51311", "17106", "21073", ...emce]);
    const missing: string[] = [];
    // A fan-made card's picture is the publisher's pin in its own source (printed/fan-made-pins.ts), found through the uuid its printing carries; its side B too when it has one.
    const publisherPinned = new Map<string, ReadonlyMap<string, unknown>>();
    const pinOf = (card: Card, publisher: string) => {
      if (!publisherPinned.has(publisher)) publisherPinned.set(publisher, pinsByCode(publisherPins(sources, publisher), loadCards().filter((item) => item.origin?.publisher === publisher)));
      return publisherPinned.get(publisher)?.has(`${card.code}.A`) ?? false;
    };
    for (const file of readdirSync(path.join(DATA_DIR, "cards")).filter((name) => name.endsWith(".json"))) {
      for (const card of JSON.parse(readFileSync(path.join(DATA_DIR, "cards", file), "utf8")) as Card[]) {
        const covered = card.origin === undefined ? pinned.has(card.code) || unpictured.has(card.code) : pinOf(card, card.origin.publisher);
        if (!covered) missing.push(card.code);
      }
    }
    expect(missing, "Run pnpm data sync pictures").toEqual([]);
    const scanned = new Set((sources.scans?.files ?? []).map((file) => /^scans\/(\w+)\.A\./.exec(file.path)?.[1]).filter((code) => code != null));
    expect([...unpictured].filter((code) => !scanned.has(code) && !pinned.has(code)), "An unpictured card keeps its scan: run pnpm data sync scans").toEqual([]);
  });
});
