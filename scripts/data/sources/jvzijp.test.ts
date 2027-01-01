import { readFileSync } from "node:fs";
import path from "node:path";

import { describe, expect, it } from "vitest";

import { HttpError } from "./fetch.ts";
import { DATA_DIR } from "../paths.ts";
import { loadCards } from "../load-cards.ts";
import { driveFileUrl, isDriveRefusal, jvzijpFile, jvzijpPictures, namesMatch, NotAnImageError, onDriveRefusal, parseDriveFolder, isDriveListing, REMADE_CODES } from "./jvzijp.ts";

const packs = [
  { code: "Core", name: "Core Set" },
  { code: "TBR", name: "The Black Riders" },
  { code: "TWitW", name: "The Watcher in the Water" },
  { code: "TLD", name: "The Long Dark" },
  { code: "THftD", name: "The Hunt for the Dreadnaught" },
];

const files = [
  { path: "Version 2023/01 - Core Set/Player/001 - Aragorn.jpg", id: "aragorn" },
  { path: "Version 2023/01 - Core Set/Player/036 - Thicket of Spears.jpg", id: "thicket" },
  { path: "Version 2023/01 - Core Set/Player/036 - Thicket of Spears (errata).jpg", id: "thicket-errata" },
  { path: "Version 2023/01 - Core Set/Quest/119 - 1A - Flies and Spiders.jpg", id: "flies-a" },
  { path: "Version 2023/01 - Core Set/Quest/119 - 1B - Flies and Spiders.jpg", id: "flies-b" },
  { path: "Version 2023/01 - Core Set/Quest/core_set_campaign_cards-23.jpg", id: "page-23" },
  { path: "Version 2023/01 - Core Set/Quest/sharpen-Heading.jpg", id: "working-file" },
  { path: "Version 2023/04 - Dwarrowdelf/03 - The Watcher in the Water/Player/053 - Aragorn.jpg", id: "aragorn-lore" },
  { path: "Version 2023/20 - The Lord of the Rings Saga/01 - The Black Riders/Player/017 -Mr. Underhill.jpg", id: "underhill" },
  { path: "Version 2023/20 - The Lord of the Rings Saga/01 - The Black Riders/Encounter/A Knife in the Dark/051 - Bill Fenry.jpg", id: "ferny" },
  { path: "Version 2023/04 - Dwarrowdelf/04 - The Long Dark/Player/079 - Erebor Battle Master (errata 1).jpg", id: "master-errata-1" },
  { path: "Version 2023/04 - Dwarrowdelf/04 - The Long Dark/Player/079 - Erebor Battle Master (errata 2).jpg", id: "master-errata-2" },
  { path: "Version 2023/04 - Dwarrowdelf/04 - The Long Dark/Player/079 - Erebor Battle Master.jpg", id: "master" },
  { path: "Remade Proxies 2026/04 - Dwarrowdelf/04 - The Long Dark/Player/079 - Erebor Battle Master.jpg", id: "master-remade" },
  { path: "Remade Proxies 2026/01 - Core Set/Player/043 - Wandering Took.jpg", id: "took-remade" },
  { path: "Remade Proxies 2026/Ancient Mathoms/01 - Core Set/Player/043 - Wandering Took.jpg", id: "took-rewritten" },
  { path: "Version 2023/01 - Core Set/Player/043 - Wandering Took.jpg", id: "took" },
  { path: "Version 2023/23 - The Hunt for the Dreadnaught/Player/047a - A Perilous Voyage (Side A).jpg", id: "voyage-a" },
  { path: "Version 2023/23 - The Hunt for the Dreadnaught/Player/047b - A Perilous Voyage (Side B)_1.jpg", id: "voyage-b" },
];

const card = (name: string, printings: [string, number][], hasErrata = false, code = "") => ({ code, name, hasErrata, printings: printings.map(([pack, number]) => ({ pack, number })) });

describe("JvZijp's Drive", () => {
  it("reads the files and folders of Drive's embedded folder view", () => {
    const html = `<div class="flip-entry"><a href="https://drive.google.com/drive/folders/1abc" target="_blank"><div class="flip-entry-title">01 - Core Set</div></a></div>
<div class="flip-entry"><a href="https://drive.google.com/file/d/2def/view?usp=drive_web" target="_blank"><div class="flip-entry-title">036 - Gandalf&#39;s Search.jpg</div></a></div>`;
    expect(parseDriveFolder(html)).toEqual([
      { name: "01 - Core Set", kind: "folder", id: "1abc" },
      { name: "036 - Gandalf's Search.jpg", kind: "file", id: "2def" },
    ]);
  });

  it("files each picture under the pack its deepest folder names, and leaves working files out", () => {
    const pictures = jvzijpPictures(files, packs);
    expect(pictures.find((picture) => picture.id === "aragorn-lore")).toMatchObject({ kind: "card", pack: "TWitW", number: 53, side: "A" });
    expect(pictures.find((picture) => picture.id === "underhill")).toMatchObject({ pack: "TBR", number: 17, name: "Mr. Underhill" });
    expect(pictures.find((picture) => picture.id === "voyage-b")).toMatchObject({ pack: "THftD", number: 47, side: "B", name: "A Perilous Voyage" });
    expect(pictures.find((picture) => picture.id === "page-23")).toEqual({ kind: "pdfPage", page: 23, id: "page-23", path: files[5]?.path });
    expect(pictures.some((picture) => picture.id === "working-file")).toBe(false);
  });

  it("matches a side by pack and number when the title names the card, typos allowed", () => {
    const pictures = jvzijpPictures(files, packs);
    const id = (name: string, printings: [string, number][], side: "A" | "B" = "A", hasErrata = false) =>
      jvzijpFile(pictures, card(name, printings, hasErrata), side, null)?.id ?? null;
    // The Revised Core Set's Aragorn is the Core Set's file.
    expect(id("Aragorn", [["RevCore", 1]])).toBe("aragorn");
    expect(id("Aragorn", [["TWitW", 53]])).toBe("aragorn-lore");
    expect(id("Théodred", [["Core", 1]])).toBeNull();
    expect(id("Bill Ferny", [["TBR", 51]])).toBe("ferny");
    expect(id("Flies and Spiders", [["Core", 119]], "B")).toBe("flies-b");
    expect(id("A Perilous Voyage", [["THftD", 47]], "B")).toBe("voyage-b");
    // A card with errata takes its errata file, any other the printed one.
    expect(id("Thicket of Spears", [["Core", 36]], "A", true)).toBe("thicket-errata");
    expect(id("Thicket of Spears", [["Core", 36]])).toBe("thicket");
    // With two errata files it takes the last (04079).
    expect(id("Erebor Battle Master", [["TLD", 79]], "A", true)).toBe("master-errata-2");
    expect(id("Erebor Battle Master", [["TLD", 79]])).toBe("master");
    expect(jvzijpFile(pictures, card("Appointed by Fate", [["RevCore", 134]]), "A", 23)?.id).toBe("page-23");
    expect(namesMatch("Stricken Dumb", "Sticken Dumb")).toBe(true);
    expect(namesMatch("Gandalf", "Galadriel")).toBe(false);
  });

  // The 2023 set has Wandering Took (01043) only without its "(Limit once per round.)"; the remade set has the errata wording.
  it("takes the remade set's file only for the cards listed for it, and never one with rewritten rules", () => {
    const pictures = jvzijpPictures(files, packs);
    const took = (code: string) => jvzijpFile(pictures, card("Wandering Took", [["Core", 43]], true, code), "A", null)?.id;
    expect(took("01043")).toBe("took-remade");
    expect(took("")).toBe("took");
    expect(pictures.some((picture) => picture.id === "took-rewritten")).toBe(false);
    // A listed card with no remade file stops the sync: its other pictures show the first wording.
    expect(() => jvzijpFile(pictures, card("Dáin Ironfoot", [["RtM", 116]], true, "02116"), "A", null)).toThrow("REMADE_CODES");
  });

  it("stops at a card under a set folder it does not know, and passes over other folders", () => {
    const renamed = { path: "Remade Proxies 2027/01 - Core Set/Player/001 - Aragorn.jpg", id: "aragorn-2027" };
    expect(() => jvzijpPictures([...files, renamed], packs)).toThrow("a set folder the sync does not know");
    expect(jvzijpPictures([{ path: "Card Backs/Original/cardback_player.jpg", id: "back" }], packs)).toEqual([]);
  });

  it("reads the campaign card pages of the 2023 set only", () => {
    const remade = { path: "Remade Proxies 2026/01 - Core Set/Quest/core_set_campaign_cards-23.jpg", id: "page-23-remade" };
    expect(jvzijpPictures([remade, ...files], packs).flatMap((picture) => (picture.kind === "pdfPage" ? [picture.id] : []))).toEqual(["page-23"]);
  });

  it("lists for the remade set only cards with errata, each pinned to a Drive picture", () => {
    const cards = new Map(loadCards().map((item) => [item.code, item]));
    expect([...REMADE_CODES].filter((code) => cards.get(code)?.hasErrata !== true)).toEqual([]);
    const { sources } = JSON.parse(readFileSync(path.join(DATA_DIR, "sources.json"), "utf8")) as { sources: Record<string, { files: { path: string; url: string }[] } | undefined> };
    const urls = new Map((sources.pictures?.files ?? []).map((file) => [file.path, file.url]));
    const [drive] = driveFileUrl("").split("?");
    expect([...REMADE_CODES].filter((code) => !urls.get(`pictures/${code}.A.jpg`)?.startsWith(`${drive}?`))).toEqual([]);
  });
});

describe("onDriveRefusal", () => {
  it("refuses a lower source for a pinned picture", () => {
    expect(onDriveRefusal({ sha256: "aa" })).toBe("refuse");
  });

  it("lets a card with no pin fall back to the next source", () => {
    expect(onDriveRefusal(undefined)).toBe("fallback");
  });
});

describe("isDriveRefusal", () => {
  it("reads the quota page, a 403, a 429, a 5xx and a timeout as a refusal", () => {
    expect(isDriveRefusal(new NotAnImageError("not a JPEG or PNG"))).toBe(true);
    for (const status of [403, 429, 500, 503]) expect(isDriveRefusal(new HttpError(`GET x answered ${status}`, status)), String(status)).toBe(true);
    expect(isDriveRefusal(new Error("GET x timed out after 2 min", { cause: new DOMException("timed out", "TimeoutError") }))).toBe(true);
  });

  it("reads a missing file or a dropped connection as no refusal", () => {
    expect(isDriveRefusal(new HttpError("GET x answered 404", 404))).toBe(false);
    expect(isDriveRefusal(new Error("GET x failed", { cause: new Error("ECONNRESET") }))).toBe(false);
    expect(isDriveRefusal("text")).toBe(false);
  });
});

describe("the pinned listing", () => {
  // The asset mirror spares a listing (scripts/data/mirror/run.ts): every other cached pin stays required.
  it("is the only cached pin of data/sources.json marked as one", () => {
    const { sources } = JSON.parse(readFileSync(path.join(DATA_DIR, "sources.json"), "utf8")) as { sources: Record<string, { files: { path: string; url: string }[] }> };
    const marked = Object.values(sources).flatMap((record) => record.files.filter((file) => !file.path.startsWith("raw/") && isDriveListing(file)).map((file) => file.path));
    expect(marked).toEqual(["pictures/jvzijp.json"]);
  });
});
