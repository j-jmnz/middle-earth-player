// Which record of the site is the text of which card (spanish-text.ts): the folder asked, the renumbered codes and the refusals.
import { existsSync, mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { describe, expect, it } from "vitest";

import { askSpanishText, cachedHover, readSpanishText } from "./spanish-text.ts";
import type { Folder } from "./spanish-text-parse.ts";
import type { MatchCard } from "./spanish-match.ts";
import { createLog } from "../../log.ts";
import { loadCards } from "../load-cards.ts";

const byCode = new Map(loadCards().map((card) => [card.code, card]));
const ours = (code: string): MatchCard => byCode.get(code) ?? (() => { throw new Error(`no card ${code}`); })();
const hover = (name: string, type: string) => `<h4 class="tcard-name">${name}</h4><div class="card-info">${type}</div><div class="card-stats">&nbsp;</div><div class="cardtext">Texto.</div>`;

describe("askSpanishText", () => {
  it("asks a player card in the player folder first, and keeps only our card", async () => {
    const asked: string[] = [];
    const answers: Record<string, string> = { "player/10157": hover("Otra", "Enemigo"), "encounter/10157": hover("Otra", "Enemigo"), "encounter/01096": hover("Rey Araña", "Enemigo") };
    const run = await askSpanishText([ours("10157"), ours("01096")], async (folder: Folder, code) => {
      asked.push(`${folder}/${code}`);
      return answers[`${folder}/${code}`] ?? "";
    });
    expect(asked.sort()).toEqual(["encounter/01096", "encounter/10157", "player/10157"]);
    expect(run.rows.map((row) => row.code)).toEqual(["01096"]);
    expect(run.refused).toEqual([{ code: "10157", reason: expect.stringContaining("Enemigo") }]);
  });

  it("does not ask a campaign card, nor the code the site gives to another of our cards", async () => {
    const asked: string[] = [];
    await askSpanishText([ours("10156"), ours("10160"), ours("101160")], async (folder, code) => {
      asked.push(`${folder}/${code}`);
      return "";
    });
    expect(asked.filter((entry) => entry === "encounter/10160")).toEqual([]);
    expect(asked.filter((entry) => entry.endsWith("/10156"))).toEqual([]);
    expect(asked).toContain("encounter/101160");
  });
});

describe("the kept records", () => {
  const rows = new Map(readSpanishText().map((row) => [row.code, row]));

  it.each([
    ["04076", "Háma"],
    ["22074", "El Peregrino Gris"],
    ["19004", "Cambiapieles Beórnida"],
    ["19005", "Cólera de Beorn"],
    ["19006", "Claro de Hombres del Bosque"],
    ["19007", "El Camino Oculto"],
    ["146009", "Disfraz de Orco"],
    ["146010", "Capitanes del Oeste"],
    ["146013", "Sublevar la Comarca"],
  ])("give %s its own card's name", (code, name) => {
    expect(rows.get(code)?.name).toBe(name);
  });

  it("give 10156 to 10164 no other card's words", () => {
    expect(Array.from({ length: 9 }, (_, at) => String(10156 + at)).filter((code) => rows.has(code))).toEqual([]);
  });
});

describe("cachedHover", () => {
  it("keeps an answer and asks again after a 500", async () => {
    const dir = mkdtempSync(path.join(tmpdir(), "spanish-text-"));
    let asked = 0;
    const send = (async (url: string | URL | Request) => {
      asked += 1;
      return String(url).includes("99999") ? new Response(null, { status: 500 }) : new Response(JSON.stringify({ textout: "carta" }));
    }) as typeof fetch;
    const hover = cachedHover(createLog("test"), dir, send, 0);
    expect([await hover("encounter", "01096"), await hover("encounter", "01096"), await hover("encounter", "99999"), await hover("encounter", "99999")]).toEqual(["carta", "carta", "", ""]);
    expect(asked).toBe(3);
    expect(existsSync(path.join(dir, "encounter", "99999.html"))).toBe(false);
  });
});
