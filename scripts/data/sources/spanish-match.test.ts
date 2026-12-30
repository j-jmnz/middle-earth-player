// Which of our cards a picture of the site is (spanish-match.ts): the renumbered codes, the site's record and the match.
import { describe, expect, it } from "vitest";

import { loadCards } from "../load-cards.ts";
import { mismatch, recordOf, siteCodeOf, type MatchCard } from "./spanish-match.ts";

const official = loadCards().filter((card) => card.origin === undefined);
const byCode = new Map(official.map((card) => [card.code, card]));
const ours = (code: string): MatchCard => byCode.get(code) ?? (() => { throw new Error(`no card ${code}`); })();

// The hover text as the site writes it.
const hover = (name: string, type: string, stats: string) => `<div class="content-thumbnail3x"></div><h4 class="tcard-name">${name}</h4><div class="card-info">${type}</div><div class="card-stats">${stats}&nbsp;</div><div class="cardtext">(3)</div>`;
const stat = (value: string, title: string) => `&nbsp;${value} <span class='icon' title='${title}'></span>`;
const KING_SPIDER = hover("Rey Araña", "Enemigo", `(20)${stat("2", "Amenaza")}${stat("3", "Ataque")}${stat("1", "Defensa")}${stat("3", "Puntos de impacto")}`);
const player = (name: string, type: string, cost: string, sphere: string) => `<h4 class="tcard-name">${name}</h4><div class="card-info"><span class='card-type'>${type}. </span> ${cost}</div><div class="card-stats">&nbsp;</div><span class="card-sphere">${sphere}</span>`;
const DARK_HALLS = hover("Salas Oscuras", "Lugar", `${stat("2", "Amenaza")}&nbsp;(4)&nbsp;`);

describe("the site's codes", () => {
  it("are ours but for the packs it renumbers", () => {
    expect(["01074", "146041", "00019", "50224", "50301", "147001", "148021", "50630", "50701", "50832", "101156", "101164"].map(siteCodeOf)).toEqual(["01074", "146041", "150119", "150224", "150301", "150401", "150521", "150630", "150701", "150832", "10156", "10164"]);
  });

  it("number the Nightmare decks up to Into Fangorn by cycle and scenario", () => {
    expect(["900102", "900305", "900402", "901202", "901302", "902702", "903014"].map(siteCodeOf)).toEqual(["201102", "201305", "202102", "203302", "204102", "206602", "207314"]);
    expect(["903102", "907208"].map(siteCodeOf)).toEqual(["903102", "907208"]);
  });

  it("put a few cards in each other's place", () => {
    expect(["16022", "16023", "16028"].map((code) => [ours(code).type, siteCodeOf(code)])).toEqual([["treachery", "16028"], ["encounter-side-quest", "16022"], ["enemy", "16023"]]);
    expect(["03070", "03071", "03072", "03073", "03074"].map(siteCodeOf)).toEqual(["03074", "03070", "03072", "03071", "03073"]);
  });

  it("are the printed numbers for the player cards of two packs whose codes here leave them", () => {
    const names = { "19004": "Beorning Skin-changer", "19005": "Beorn's Rage", "19006": "Woodmen's Clearing", "19007": "The Hidden Way", "146009": "Orc Disguise", "146010": "Captains of the West", "146013": "Raise the Shire" };
    expect(Object.keys(names).map((code) => byCode.get(code)?.name)).toEqual(Object.values(names));
    expect(Object.keys(names).map(siteCodeOf)).toEqual(["19006", "19007", "19004", "19005", "146013", "146009", "146010"]);
    // The site's own number is the one printed on the card.
    for (const code of Object.keys(names)) expect(byCode.get(code)?.printings.some((printing) => Number(siteCodeOf(code).slice(-3)) === printing.number), code).toBe(true);
  });

  it("give no two cards of ours one code but those The Dread Realm's cards take", () => {
    const seen = new Map<string, string[]>();
    for (const { code } of official) seen.set(siteCodeOf(code), [...(seen.get(siteCodeOf(code)) ?? []), code]);
    expect([...seen.values()].filter((codes) => codes.length > 1).flat().filter((code) => !/^1011(5[6-9]|6[0-4])$/.test(code) && !/^101(5[6-9]|6[0-4])$/.test(code))).toEqual([]);
  });
});

describe("the site's record", () => {
  it("gives the name, the type and the numbers", () => {
    expect(recordOf(KING_SPIDER)).toEqual({ name: "Rey Araña", nameB: "Rey Araña", type: "Enemigo", numbers: { engagementCost: 20, threat: 2, attack: 3, defense: 1, health: 3 }, stage: null });
    expect(recordOf(DARK_HALLS)).toEqual({ name: "Salas Oscuras", nameB: "Salas Oscuras", type: "Lugar", numbers: { threat: 2, questPoints: 4 }, stage: null });
  });

  it("gives each side's name, the last bracket of a side quest and a quest's stage, without the unique mark or the victory points", () => {
    expect(recordOf(hover("<span class='icon-unique'></span>Asaltar el Castillo / Sin Cuartel", "Misión Secundaria", '(0)&nbsp;(12) <span class="pull-right">Victoria: 10 (9)</span>'))).toEqual({ name: "Asaltar el Castillo", nameB: "Sin Cuartel", type: "Misión Secundaria", numbers: { questPoints: 12 }, stage: null });
    expect(recordOf(hover("Reunir la Leva", "Misión", "(1 C-D)&nbsp;(-)"))).toEqual({ name: "Reunir la Leva", nameB: "Reunir la Leva", type: "Misión", numbers: {}, stage: "1C" });
  });

  it("gives a player card's cost and sphere, and a hero's Threat", () => {
    expect(recordOf(player("Cambiapieles Beórnida", "Aliado", "Coste: 2", "Táctica"))).toMatchObject({ name: "Cambiapieles Beórnida", type: "Aliado", cost: "2", sphere: "Táctica" });
    const hero = recordOf(player("Aragorn", "Héroe", "Amenaza: 12", "Liderazgo"));
    expect(hero).toMatchObject({ type: "Héroe", sphere: "Liderazgo", numbers: { threat: 12 } });
    expect(mismatch(ours("01001"), hero)).toBeNull();
    expect(mismatch(ours("01001"), recordOf(player("Otro", "Héroe", "Amenaza: 9", "Liderazgo")))).toContain("threat 9 on the site, 12 here");
    expect(recordOf(hover("Otro", "Aliado. Coste: 2", stat("1", "Voluntad")))?.numbers).toEqual({ willpower: 1 });
    expect(hero?.cost).toBeUndefined();
  });

  it("mends the accents of an old code page, and leaves a right name alone", () => {
    expect(recordOf(hover("L\u00a0tigo del Se¤or", "Traici¢n", ""))).toMatchObject({ name: "Látigo del Señor", type: "Traición" });
    expect(recordOf(hover("¡Tuk Estúpido!", "Traición", ""))).toMatchObject({ name: "¡Tuk Estúpido!" });
  });

  it("is null for a page with no card", () => {
    expect(recordOf("")).toBeNull();
  });
});

describe("the match", () => {
  it("takes the same card, in Spanish or with the English type word the site has on a few", () => {
    expect(mismatch(ours("01074"), recordOf(KING_SPIDER))).toBeNull();
    expect(mismatch(ours("101160"), recordOf(DARK_HALLS))).toBeNull();
    expect(mismatch(ours("41002"), recordOf(hover("Bosque Negro", "Quest", "(2 A-B)&nbsp;(12)")))).toBeNull();
  });

  it("refuses another type, another number and another stage", () => {
    expect(mismatch(ours("10160"), recordOf(DARK_HALLS))).toContain("ours is of type encounter-side-quest");
    expect(mismatch(ours("01074"), recordOf(KING_SPIDER.replace("(20)", "(25)")))).toContain("engagementCost 25 on the site, 20 here");
    expect(mismatch(ours("41002"), recordOf(hover("Bosque Negro", "Misión", "(3 A-B)&nbsp;(12)")))).toContain("stage 3A on the site, 2A here");
  });

  it("does not compare the numbers of a card whose record has one typed wrong, but still its type", () => {
    const orc = hover("Orco Merodeador", "Enemigo", "(35)");
    expect(mismatch(ours("06072"), recordOf(orc))).toBeNull();
    expect(mismatch(ours("06072"), recordOf(orc.replace("Enemigo", "Lugar")))).toContain("ours is of type enemy");
  });

  it("holds a player card against its type, its sphere and its cost", () => {
    expect(mismatch(ours("19004"), recordOf(player("Cambiapieles Beórnida", "Aliado", "Coste: 2", "Táctica")))).toBeNull();
    expect(mismatch(ours("19004"), recordOf(player("Claro de Hombres del Bosque", "Vinculada", "Coste: 0", "Saber")))).toContain("ours is of type ally");
    expect(mismatch(ours("19005"), recordOf(player("El Camino Oculto", "Evento", "Coste: 2", "Saber")))).toContain("of Saber on the site, tactics here");
    expect(mismatch(ours("19005"), recordOf(player("Otro", "Evento", "Coste: 2", "Táctica")))).toContain("costs 2 on the site, 1 here");
  });

  it("does not compare a cost that is no number, and knows a side quest and a contract", () => {
    expect(mismatch(ours("19035"), recordOf(player("Águila del Norte", "Aliado", "Coste: 0", "Neutral")))).toBeNull();
    expect(mismatch(ours("12002"), recordOf(player("Vara del Senescal", "Vinculada", "Coste: ", "Liderazgo")))).toBeNull();
    expect(mismatch(ours("09014"), recordOf(player("Reunir información", "Misión de jugador", "Coste: 0", "Neutral")))).toBeNull();
    expect(mismatch(ours("22024"), recordOf(player("Le Toca al Saqueador", "Contrato", "Coste: ", "Neutral")))).toBeNull();
  });

  it("takes a campaign card only when the site has no record, and any other card only when it has one", () => {
    expect(mismatch(ours("41051"), null)).toBeNull();
    expect(mismatch(ours("10156"), recordOf(KING_SPIDER))).toContain("campaign card");
    expect(mismatch(ours("01074"), null)).toContain("no record");
  });
});
