import { describe, expect, it } from "vitest";

import { PNG } from "./test-images.ts";
import { askSpanish, askSpanishNames, namesOfPage, spanishCodes, spanishUrl } from "./spanish.ts";

const card = (code: string, type: string, origin?: object) => ({ code, type, ...(origin ? { origin } : {}) }) as Parameters<typeof spanishCodes>[0][number];

describe("the Spanish file rule", () => {
  it("is /images/cartas/<code>.png on the site", () => {
    expect(spanishUrl("01001")).toBe("https://susurrosdelbosqueviejo.com/images/cartas/01001.png");
    expect(spanishUrl("100158")).toBe("https://susurrosdelbosqueviejo.com/images/cartas/100158.png");
  });

  it("asks the official player cards only, once each", () => {
    const cards = [card("01001", "hero"), card("01001", "hero"), card("01075", "enemy"), card("02002", "event"), card("306183", "hero", { publisher: "x", version: "1" }), card("01129", "campaign")];
    expect(spanishCodes(cards)).toEqual(["01001", "02002"]);
  });
});

describe("asking the site", () => {
  const html = new TextEncoder().encode("<!DOCTYPE html><html>no</html>");
  const site = (answers: Record<string, { status: number; body: Uint8Array }>) => (url: string) => Promise.resolve(answers[url] ?? { status: 404, body: new Uint8Array() });

  it("keeps a picture, counts a 404 as not held and a 200 page as no picture", async () => {
    const run = await askSpanish(["02001", "01001", "01075", "26001"], site({ [spanishUrl("01001")]: { status: 200, body: PNG }, [spanishUrl("26001")]: { status: 200, body: html } }));
    expect(run.rows.map((item) => item.row.code)).toEqual(["01001"]);
    expect(run.rows[0]?.row).toMatchObject({ type: "png", width: 336, height: 480, url: spanishUrl("01001") });
    expect(run).toMatchObject({ asked: 4, notHeld: 3, notImages: ["26001"] });
  });

  it("fails on a status that is neither 200 nor 404", async () => {
    await expect(askSpanish(["01001"], site({ [spanishUrl("01001")]: { status: 403, body: new Uint8Array() } }))).rejects.toThrow("answered 403");
  });
});

describe("the card names", () => {
  const page = (...cards: [string, string][]) => `<table><tbody>${cards.map(([code, name]) => `<tr><td><a href="/index.php/juego/cartas?code=${code}" class="si-popup" data-code="${code}">${name}</a></td></tr>`).join("")}</tbody></table>`;

  it("reads the code and the name of each link of a result page, decoding entities", () => {
    expect(namesOfPage(page(["01001", "Aragorn"], ["01004", "Gimli &amp; Co.  &#39;X&#039;"], ["306183", "Águilas"]))).toEqual([["01001", "Aragorn"], ["01004", "Gimli & Co. 'X'"], ["306183", "Águilas"]]);
  });

  it("asks page after page until one names no card, keeping the first name of a code", async () => {
    const pages = [page(["01001", "Aragorn"]), page(["01002", "Théodred"], ["01001", "Other"]), page()];
    const asked: number[] = [];
    const names = await askSpanishNames(async (number) => (asked.push(number), pages[number] ?? page()));
    expect([...names]).toEqual([["01001", "Aragorn"], ["01002", "Théodred"]]);
    expect(asked).toEqual([0, 1, 2]);
  });

  it("stops at the page limit", async () => {
    expect((await askSpanishNames(async (number) => page([String(number), "N"]), 3)).size).toBe(3);
  });
});
