import { describe, expect, it } from "vitest";

import { createLog } from "../../log.ts";
import { fileUrls, germanFile, GERMAN_PACKS, listPages, pageProduct, parseInfobox, planGerman, readGerman, type Page } from "./german.ts";
import { PNG, WEBP_LOSSY } from "./test-images.ts";

const log = createLog("german-test");
const printing = (pack: string, number: number) => ({ pack, number });
const cards = [
  { code: "01001", type: "hero", origin: undefined, printings: [printing("Core", 1), printing("RevCore", 1)] },
  { code: "01099", type: "location", origin: undefined, printings: [printing("RevCore", 99)] },
  { code: "01108", type: "objective", origin: undefined, printings: [printing("RevCore", 108)] },
  { code: "02051", type: "attachment", origin: undefined, printings: [printing("JtR", 51)] },
  { code: "141084", type: "treachery", origin: undefined, printings: [printing("TRotK", 84)] },
  { code: "306001", type: "hero", origin: { publisher: "x", version: "1" }, printings: [printing("CoE", 1)] },
] as unknown as Parameters<typeof planGerman>[1];

const infobox = (fields: string) => `{{Infobox_Karte|${fields}}}\nText`;
const page = (title: string, text: string, category = "Spielerkarte"): Page => ({ title, category, text });

const ARAGORN = `{{Infobox_Karte|image1=<gallery>\nAragorn (Führung)-Karte.jpg|Deutsche Karte\nAragorn Führung.jpg|Englische Karte</gallery>\n|karten-art=[[Held]]|sphäre=[[Führung]]|karten-nummer=1|enthalten_in=[[Grundspiel]]|stückzahl_pro_set=1}}`;

describe("the infobox", () => {
  it("reads the fields of a one-line and a multi-line template, and a gallery value whole", () => {
    const parsed = parseInfobox(ARAGORN);
    expect(parsed?.fields.get("karten-nummer")).toBe("1");
    expect(parsed?.fields.get("enthalten_in")).toBe("[[Grundspiel]]");
    expect(parsed?.fields.get("image1")).toContain("Aragorn (Führung)-Karte.jpg|Deutsche Karte");
    expect(parseInfobox("{{Infobox Karte\n|karten-art=[[Ort]]\n|karten-nummer=99\n|enthalten_in=[[Grundspiel]]\n}}text")?.fields.get("karten-art")).toBe("[[Ort]]");
    expect(parseInfobox("no template here")).toBeNull();
  });

  it("finds the German file in a gallery, a tabber, a lone name and a link, and none for an English one", () => {
    expect(germanFile("<gallery>\nAragorn (Führung)-Karte.jpg|Deutsche Karte\nAragorn Führung.jpg|Englische Karte</gallery>")).toBe("Aragorn (Führung)-Karte.jpg");
    expect(germanFile("<gallery>\n Denethor (Wissen)-Karte.jpg|Deutsche Karte\n Denethor-card.png|Englische Karte\n </gallery>")).toBe("Denethor (Wissen)-Karte.jpg");
    expect(germanFile("<tabber>\n|-|Deutsche Karte=[[Datei:Beravor1-Karte.jpg]]\n|-|Englische Karte=[[Datei:Beravor-card.jpg]]\n</tabber>")).toBe("Beravor1-Karte.jpg");
    expect(germanFile("Eleanor-Karte.jpg")).toBe("Eleanor-Karte.jpg");
    expect(germanFile("Bleiche Klinge.jpg|")).toBe("Bleiche Klinge.jpg");
    expect(germanFile("[[Für Gondor!-Karte.jpg]]")).toBe("Für Gondor!-Karte.jpg");
    expect(germanFile("Datei:Spottlied.jpg")).toBe("Spottlied.jpg");
    expect(germanFile("Beravor-card.jpg")).toBeNull();
    expect(germanFile(undefined)).toBeNull();
  });
});

describe("the pack map", () => {
  it("maps the German products to RingsDB packs and leaves a product it does not know unmapped", () => {
    expect(GERMAN_PACKS.Grundspiel).toBe("Core");
    expect(GERMAN_PACKS["Der Kampf am Carrock"]).toBe("CatC");
    expect(pageProduct(parseInfobox(ARAGORN)!)).toEqual({ product: "Grundspiel", pack: "Core", number: 1 });
    expect(pageProduct(parseInfobox(infobox("karten-nummer=7 (Die Hügel von Emyn Muil)\n8 (Traumjäger)|enthalten_in=[[Nachfahren von Eorl]]"))!)).toEqual({ product: "Nachfahren von Eorl", pack: null, number: 7 });
    expect(pageProduct(parseInfobox(infobox("karten-nummer=14 (A) bzw. 41 (B)|enthalten_in=[[Grundspiel]]"))!).number).toBeNull();
  });

  it("places each page on a card by its product and number, and lists what it cannot place", () => {
    const pages = [
      page("Aragorn (Führung)", ARAGORN),
      page("Alte Waldstraße", infobox("image1=Alte Waldstraße-Karte.jpg|karten-art=[[Ort]]|karten-nummer=99|enthalten_in=[[Grundspiel]]")),
      page("Abenteuer der Dúnedain", infobox("image1=Abenteuer der Dúnedain-Karte.jpg|karten-art=[[Verstärkung]]|karten-nummer=51|enthalten_in=[[Die Reise nach Rhosgobel]]")),
      page("Ingold", infobox("image1=Ingold.jpg|karten-art=[[Held]]|karten-nummer=1|enthalten_in=[[Nachfahren von Eorl]]")),
      page("Dúnhere", infobox("image1=Dúnhere-Karte.jpg|karten-art=[[Held]]|karten-nummer=9|enthalten_in=")),
      page("Phantom", infobox("image1=Phantom.jpg|karten-art=[[Held]]|karten-nummer=77|enthalten_in=[[Grundspiel]]")),
      page("Ereignis", "[[Datei:Finte-Karte.jpg|mini]] Eine Kartenart."),
    ];
    const plan = planGerman(pages, cards);
    expect(plan.files.map((entry) => `${entry.code} ${entry.pack} ${entry.file}`)).toEqual([
      "01001 Core Aragorn (Führung)-Karte.jpg",
      "01099 Core Alte Waldstraße-Karte.jpg",
      "02051 JtR Abenteuer der Dúnedain-Karte.jpg",
    ]);
    expect(plan.unmapped.map((entry) => entry.title).sort()).toEqual(["Dúnhere", "Ingold", "Phantom"]);
    expect(plan.notCardPages).toEqual(["Ereignis"]);
  });

  it("drops a page whose type is not the card's, or whose RingsDB link names another card", () => {
    const wrongType = page("Falsch", infobox("image1=F.jpg|karten-art=[[Held]]|karten-nummer=51|enthalten_in=[[Die Reise nach Rhosgobel]]"));
    const wrongLink = page("Verlinkt", infobox("image1=V.jpg|karten-art=[[Verstärkung]]|karten-nummer=51|enthalten_in=[[Die Reise nach Rhosgobel]]\n|x=ringsdb.com/card/02052"));
    const plan = planGerman([wrongType, wrongLink], cards);
    expect(plan.files).toEqual([]);
    expect(plan.typeMismatch).toEqual([{ title: "Falsch", code: "02051", german: "Held", ours: "attachment" }]);
    expect(plan.codeMismatch).toEqual([{ title: "Verlinkt", code: "02051", linked: "02052" }]);
  });

  it("keeps the Core Set page when the Revised one claims the same card, and neither page of two in one product", () => {
    const core = page("Aragorn Alt", ARAGORN);
    const revised = page("Aragorn Neu", infobox("image1=Neu.jpg|karten-art=[[Held]]|karten-nummer=1|enthalten_in=[[Grundspiel (Neuauflage)]]"));
    expect(planGerman([revised, core], cards)).toMatchObject({ files: [{ code: "01001", pack: "Core" }], superseded: [{ title: "Aragorn Neu", code: "01001" }] });
    const twin = page("Aragorn Zwilling", ARAGORN);
    const both = planGerman([core, twin, page("Aragorn Dritte", ARAGORN)], cards);
    expect(both.files).toEqual([]);
    expect(both.unmapped).toHaveLength(3);
  });
});

describe("the wiki API", () => {
  const body = (value: unknown) => ({ status: 200, body: new TextEncoder().encode(JSON.stringify(value)) });

  it("lists a category across its continuation pages", async () => {
    const seen: string[] = [];
    const get = ((url: string) => {
      seen.push(url);
      return Promise.resolve(url.includes("cmcontinue") ? body({ query: { categorymembers: [{ title: "B" }] } }) : body({ continue: { cmcontinue: "x|1", continue: "-||" }, query: { categorymembers: [{ title: "A" }] } }));
    }) as unknown as Parameters<typeof listPages>[2];
    expect(await listPages("Spielerkarte", log, get)).toEqual(["A", "B"]);
    expect(seen[0]).toContain("Kategorie%3ASpielerkarte");
  });

  it("gives each file's address under the name the page used, and nothing for a missing file", async () => {
    const get = (() =>
      Promise.resolve(
        body({
          query: {
            normalized: [{ from: "Datei:aragorn.jpg", to: "Datei:Aragorn.jpg" }],
            pages: [{ title: "Datei:Aragorn.jpg", imageinfo: [{ url: "https://static.example/a.jpg" }] }, { title: "Datei:Weg.jpg", missing: true }],
          },
        }),
      )) as unknown as Parameters<typeof fileUrls>[2];
    expect(await fileUrls(["aragorn.jpg", "Weg.jpg"], log, get)).toEqual(new Map([["aragorn.jpg", "https://static.example/a.jpg"]]));
  });
});

describe("reading the files", () => {
  it("keeps a WebP served under a .jpg name as a WebP, and lists a 404 and a page in place of a picture", async () => {
    const pages = [
      page("Aragorn (Führung)", ARAGORN),
      page("Alte Waldstraße", infobox("image1=Alte Waldstraße-Karte.jpg|karten-art=[[Ort]]|karten-nummer=99|enthalten_in=[[Grundspiel]]")),
      page("Abenteuer der Dúnedain", infobox("image1=Abenteuer der Dúnedain-Karte.jpg|karten-art=[[Verstärkung]]|karten-nummer=51|enthalten_in=[[Die Reise nach Rhosgobel]]")),
    ];
    const files: Record<string, { status: number; body: Uint8Array }> = {
      "https://static.example/aragorn.jpg": { status: 200, body: WEBP_LOSSY },
      "https://static.example/waldstrasse.jpg": { status: 404, body: new Uint8Array() },
      "https://static.example/duenedain.jpg": { status: 200, body: new TextEncoder().encode("<html>login</html>") },
    };
    const addresses = new Map([
      ["Aragorn (Führung)-Karte.jpg", "https://static.example/aragorn.jpg"],
      ["Alte Waldstraße-Karte.jpg", "https://static.example/waldstrasse.jpg"],
      ["Abenteuer der Dúnedain-Karte.jpg", "https://static.example/duenedain.jpg"],
    ]);
    const get = ((url: string) => {
      if (url.includes("api.php")) {
        const titles = new URL(url).searchParams.get("titles")?.split("|") ?? [];
        const found = titles.flatMap((title) => (addresses.has(title.replace("Datei:", "")) ? [{ title, imageinfo: [{ url: addresses.get(title.replace("Datei:", "")) }] }] : []));
        return Promise.resolve({ status: 200, body: new TextEncoder().encode(JSON.stringify({ query: { pages: found } })) });
      }
      return Promise.resolve(files[url] ?? { status: 404, body: PNG });
    }) as unknown as Parameters<typeof readGerman>[3];
    const run = await readGerman(pages, cards, log, get);
    expect(run.rows.map((item) => item.row)).toMatchObject([{ code: "01001", type: "webp", width: 2188, height: 3097, url: "https://static.example/aragorn.jpg" }]);
    expect(run.notHeld).toEqual(["Alte Waldstraße (Alte Waldstraße-Karte.jpg)"]);
    expect(run.notImages).toEqual(["Abenteuer der Dúnedain (Abenteuer der Dúnedain-Karte.jpg)"]);
  });
});
