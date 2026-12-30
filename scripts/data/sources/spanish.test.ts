import { readFileSync } from "node:fs";

import { describe, expect, it } from "vitest";

import { keyOf, languageRawPath, type LanguageFile } from "./language-pictures.ts";
import { PNG } from "./test-images.ts";
import { askSpanish, getSpanish, spanishCards, spanishEncounterUrl, spanishPlayerRecordUrl, spanishRecordUrl, spanishSideBUrl, spanishUrl, type AskedCard } from "./spanish.ts";
import type { Log } from "../../log.ts";

const SITE = "https://susurrosdelbosqueviejo.com";
const card = (code: string, type: string, facts: Partial<AskedCard> = {}) => ({ code, type, engagementCost: null, threat: null, willpower: null, attack: null, defense: null, health: null, questPoints: null, stage: null, cost: null, sphere: null, back: null, ...facts }) as AskedCard;

describe("the Spanish file rule", () => {
  it("has a folder for player cards and one for encounter cards, with the site's record of an encounter code", () => {
    expect(spanishUrl("01001")).toBe("https://susurrosdelbosqueviejo.com/images/cartas/01001.png");
    expect(spanishEncounterUrl("01074")).toBe("https://susurrosdelbosqueviejo.com/images/cartasenc/01074.png");
    expect(spanishEncounterUrl("00001")).toBe("https://susurrosdelbosqueviejo.com/images/cartasenc/150101.png");
    expect(spanishRecordUrl("00001")).toBe("https://susurrosdelbosqueviejo.com/newHoverData.php?code=150101&modo=codee");
    expect(spanishPlayerRecordUrl("01001")).toBe("https://susurrosdelbosqueviejo.com/newHoverData.php?code=01001");
  });

  it("asks the official cards of every type, once each, by code", () => {
    const cards = [{ code: "02002" }, { code: "01001" }, { code: "01001" }, { code: "306183", origin: { publisher: "x", version: "1" } }, { code: "01129" }] as Parameters<typeof spanishCards>[0];
    expect(spanishCards(cards).map(({ code }) => code)).toEqual(["01001", "01129", "02002"]);
  });
});

describe("the committed list", () => {
  const { files } = JSON.parse(readFileSync(languageRawPath("spanish"), "utf8")) as { files: LanguageFile[] };

  it("has each side A from the address the site has our card under", () => {
    const wrong = files.filter((row) => row.side === "A" && row.url !== spanishUrl(row.code) && row.url !== spanishEncounterUrl(row.code));
    expect(wrong.map((row) => row.code)).toEqual([]);
  });

  it("names the seven player cards the site numbers in its own way", () => {
    const names = Object.fromEntries(files.map((row) => [row.code, row.name]));
    expect(["19004", "19005", "19006", "19007", "146009", "146010", "146013"].map((code) => names[code])).toEqual(["Cambiapieles Beórnida", "Cólera de Beorn", "Claro de Hombres del Bosque", "El Camino Oculto", "Disfraz de Orco", "Capitanes del Oeste", "Sublevar la Comarca"]);
  });
});

describe("asking the site", () => {
  const html = new TextEncoder().encode("<!DOCTYPE html><html>no</html>");
  const picture = { status: 200, body: PNG };
  const recordFor = (name: string, type: string, stats = "") => ({ status: 200, body: new TextEncoder().encode(JSON.stringify({ textout: `<h4 class="tcard-name">${name}</h4><div class="card-info">${type}</div><div class="card-stats">${stats}</div>` })) });
  const ask = async (cards: readonly AskedCard[], answers: Record<string, { status: number; body: Uint8Array }>) => {
    const asked: string[] = [];
    const kept: string[] = [];
    const run = await askSpanish(cards, (url) => (asked.push(url), Promise.resolve(answers[url] ?? { status: 404, body: new Uint8Array() })), (row) => void kept.push(keyOf(row)));
    return { run, asked, kept };
  };

  it("keeps a player picture, counts a 404 as not held and a 200 page as no picture", async () => {
    const { run, kept } = await ask([card("02001", "event"), card("01001", "hero"), card("26001", "ally")], { [spanishUrl("01001")]: picture, [spanishPlayerRecordUrl("01001")]: recordFor("Aragorn", "Héroe. Amenaza: 12"), [spanishUrl("26001")]: { status: 200, body: html } });
    expect(run.rows).toMatchObject([{ code: "01001", name: "Aragorn", type: "png", width: 336, height: 480, url: spanishUrl("01001") }]);
    expect(run).toMatchObject({ asked: 3, notHeld: 2, notImages: ["26001"], refused: [] });
    expect(kept).toEqual(["01001"]);
  });

  it("asks an encounter card in the encounter folder alone and names it from the site's record", async () => {
    const { run, asked } = await ask([card("01074", "enemy", { engagementCost: 20 })], { [spanishEncounterUrl("01074")]: picture, [spanishRecordUrl("01074")]: recordFor("Rey Araña", "Enemigo", "(20)") });
    expect(run.rows).toMatchObject([{ code: "01074", name: "Rey Araña", url: spanishEncounterUrl("01074") }]);
    expect(asked).toEqual([spanishEncounterUrl("01074"), spanishRecordUrl("01074")]);
  });

  it("keeps a renumbered card under our code", async () => {
    const { run } = await ask([card("00001", "enemy")], { [spanishEncounterUrl("00001")]: picture, [spanishRecordUrl("00001")]: recordFor("El Rey Brujo", "Enemigo") });
    expect(run.rows).toMatchObject([{ code: "00001", name: "El Rey Brujo", url: "https://susurrosdelbosqueviejo.com/images/cartasenc/150101.png" }]);
  });

  it("asks a player card the site numbers in its own way under the site's code, and keeps it under ours", async () => {
    const { run } = await ask([card("19004", "ally"), card("19006", "attachment")], { [`${SITE}/images/cartas/19006.png`]: picture, [`${SITE}/newHoverData.php?code=19006`]: recordFor("Cambiapieles Beórnida", "Aliado. Coste: 2"), [`${SITE}/images/cartas/19004.png`]: picture, [`${SITE}/newHoverData.php?code=19004`]: recordFor("Claro de Hombres del Bosque", "Vinculada. Coste: 0") });
    expect(run.rows.map((row) => [row.code, row.name])).toEqual([["19004", "Cambiapieles Beórnida"], ["19006", "Claro de Hombres del Bosque"]]);
  });

  it("refuses a player picture of another card, with the reason", async () => {
    const { run, kept } = await ask([card("19008", "ally")], { [spanishUrl("19008")]: picture, [spanishPlayerRecordUrl("19008")]: recordFor("Capa Gris", "Vinculada. Coste: 0") });
    expect(run.refused).toEqual([{ code: "19008", reason: expect.stringContaining("Capa Gris") }]);
    expect([run.rows, kept]).toEqual([[], []]);
  });

  it("asks a treasure and a boon in the player folder first, then in the encounter folder", async () => {
    const { run, asked } = await ask([card("131020", "treasure"), card("147024", "attachment")], { [spanishUrl("131020")]: picture, [spanishPlayerRecordUrl("131020")]: recordFor("Dardo", "Tesoro. Coste: 0"), [spanishEncounterUrl("147024")]: picture, [spanishRecordUrl("147024")]: recordFor("Viejas Historias de Miedo", "Vinculada") });
    expect(run.rows.map((row) => row.url)).toEqual([spanishUrl("131020"), spanishEncounterUrl("147024")]);
    expect(asked).toContain(spanishUrl("147024"));
    expect(asked).not.toContain(spanishEncounterUrl("131020"));
  });

  it("asks a card with a side B for it, beside side A in either folder, with side B's own name", async () => {
    const back = { name: null, text: "" } as unknown as AskedCard["back"];
    const quest = spanishEncounterUrl("19135");
    const contract = spanishUrl("22074");
    expect(spanishSideBUrl(quest)).toBe("https://susurrosdelbosqueviejo.com/images/cartasenc/19136.B.png");
    const { run, kept } = await ask([card("19135", "quest", { back }), card("22074", "contract", { back })], { [quest]: picture, [spanishSideBUrl(quest)]: picture, [spanishRecordUrl("19135")]: recordFor("Explorando Gundabad / Los Niveles Superiores", "Misión"), [contract]: picture, [spanishSideBUrl(contract)]: picture, [spanishPlayerRecordUrl("22074")]: recordFor("El Peregrino Gris", "Contrato. Coste: ") });
    expect(run.rows.map((row) => [row.code, row.side, row.name])).toEqual([["19135", "A", "Explorando Gundabad"], ["19135", "B", "Los Niveles Superiores"], ["22074", "A", "El Peregrino Gris"], ["22074", "B", "El Peregrino Gris"]]);
    expect([...kept].sort()).toEqual(["19135", "19135.B", "22074", "22074.B"]);
  });

  it("names the facedown side of an uncharted location Lost Island", async () => {
    const back = { name: null, text: "Uncharted.\nCannot have player card attachments." } as unknown as AskedCard["back"];
    const url = spanishEncounterUrl("11027");
    const { run } = await ask([card("11027", "location", { back })], { [url]: picture, [spanishSideBUrl(url)]: picture, [spanishRecordUrl("11027")]: recordFor("Templo de Morgoth", "Lugar") });
    expect(run.rows.map((row) => row.name)).toEqual(["Templo de Morgoth", "Isla Perdida"]);
  });

  it("keeps side A alone when the site lacks side B, and asks no side B of a one-sided or a refused card", async () => {
    const back = { name: null, text: "" } as unknown as AskedCard["back"];
    const { run, asked } = await ask([card("12122", "quest", { back }), card("01001", "hero"), card("01076", "quest", { back })], { [spanishEncounterUrl("12122")]: picture, [spanishRecordUrl("12122")]: recordFor("Q", "Misión"), [spanishUrl("01001")]: picture, [spanishPlayerRecordUrl("01001")]: recordFor("Aragorn", "Héroe. Amenaza: 12"), [spanishEncounterUrl("01076")]: picture });
    expect(run.rows.map(keyOf)).toEqual(["01001", "12122"]);
    expect(run.notHeld).toBe(0);
    expect(asked.filter((url) => url.endsWith(".B.png"))).toEqual([spanishSideBUrl(spanishEncounterUrl("12122"))]);
  });

  it("refuses a picture of another card, and one with no record, with the reason", async () => {
    const { run, kept } = await ask([card("10156", "campaign"), card("01076", "enemy")], { [spanishEncounterUrl("10156")]: picture, [spanishRecordUrl("10156")]: recordFor("Bruja de Angmar", "Enemigo"), [spanishEncounterUrl("01076")]: picture });
    expect(run.refused.map(({ code }) => code)).toEqual(["01076", "10156"]);
    expect(run.refused[1]?.reason).toContain("Bruja de Angmar");
    expect([run.rows, kept]).toEqual([[], []]);
  });

  it("never asks a code that is another card of ours on the site", async () => {
    const { run, asked } = await ask([card("10160", "encounter-side-quest"), card("101160", "location")], { [spanishEncounterUrl("101160")]: picture, [spanishRecordUrl("101160")]: recordFor("Salas Oscuras", "Lugar") });
    expect(run.rows.map((row) => [row.code, row.name])).toEqual([["101160", "Salas Oscuras"]]);
    expect(run.notHeld).toBe(1);
    expect(asked).toHaveLength(2);
  });

  it("asks a card whose number is another card's when both are renumbered", async () => {
    const { run } = await ask([card("16022", "treachery"), card("16028", "enemy")], { [spanishEncounterUrl("16022")]: picture, [spanishRecordUrl("16022")]: recordFor("Espejismo", "Traición"), [spanishEncounterUrl("16028")]: picture, [spanishRecordUrl("16028")]: recordFor("Gusano Cometierra", "Enemigo") });
    expect(run.rows.map((row) => [row.code, row.name])).toEqual([["16022", "Espejismo"], ["16028", "Gusano Cometierra"]]);
  });

  it("fails on a status that is neither 200 nor 404", async () => {
    await expect(ask([card("01001", "hero")], { [spanishUrl("01001")]: { status: 403, body: new Uint8Array() } })).rejects.toThrow("answered 403");
  });

  it("takes the 500 the site gives for a record it lacks as an answer, asked once", async () => {
    const log = { debug: () => {}, warn: () => {} } as unknown as Log;
    let sent = 0;
    const send = (() => ((sent += 1), Promise.resolve(new Response(null, { status: 500 })))) as typeof fetch;
    expect((await getSpanish(spanishRecordUrl("41051"), log, send)).status).toBe(404);
    expect(sent).toBe(1);
  });
});
