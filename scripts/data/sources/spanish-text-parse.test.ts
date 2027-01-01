// The Spanish card text parser on small records as the site writes them (spanish-text-parse.ts; docs/architecture.md, Spanish card text).
import { describe, expect, it } from "vitest";

import { balanced, textOf } from "./spanish-text-parse.ts";

const record = (blocks: string[], traits = "") =>
  `<h4 class="tcard-name">Rey Araña</h4><div class="card-info">Enemigo</div><div class="cardpanel-traits">${traits}</div>${blocks.map((block) => `<div class="cardtext">${block}</div>`).join("")}`;
const blocksOf = (...blocks: string[]) => textOf(record(blocks))?.blocks;

describe("textOf", () => {
  it("reads the name, the traits and each text block", () => {
    expect(textOf(record(["<p><strong>Al ser revelada:</strong> Agota 1 <em><b>Araña</b></em>.</p>", "<b>Sombra:</b> +1 <span class='icon icon-attack' title='Ataque'></span>."], "<i>Criatura. Araña.</i>"))).toEqual({
      name: "Rey Araña",
      nameB: "Rey Araña",
      traits: "Criatura. Araña.",
      blocks: ["<b>Al ser revelada:</b> Agota 1 <i><b>Araña</b></i>.", "<b>Sombra:</b> +1 [attack]."],
      errata: false,
    });
  });

  it("writes the icons in our marks and drops the unique mark", () => {
    expect(blocksOf(`<span class="icon-unique"></span>Bilbo gana +1 <span class='icon-willpower'></span> y 1 recurso de [Leadership] y +1 [Defence].`)).toEqual(["Bilbo gana +1 [willpower] y 1 recurso de [leadership] y +1 [defense]."]);
  });

  it("makes a line of each paragraph, a mistyped tag included, and drops struck text", () => {
    expect(blocksOf("<p>Uno.</p<<p>Dos <strike>nunca</strike>.</p><br/>Tres &quot;sí&quot;.<z/p>")).toEqual(['Uno.\nDos .\nTres "sí".']);
    expect(textOf(record(["<strike>Vieja.</strike>Nueva."]))?.errata).toBe(true);
    expect(textOf(record(["<span class=\"errata\">Nueva.</span>"]))).toMatchObject({ blocks: ["Nueva."], errata: true });
  });

  it("leaves a mark it does not know for the checks to hold", () => {
    expect(blocksOf("+2 [thread] y [Cloudy].")).toEqual(["+2 [thread] y [Cloudy]."]);
  });

  it("unquotes a spreadsheet cell and drops a mark left on a line", () => {
    expect(blocksOf('<p>"Gana: ""<b>Acción:</b> Roba.""".</p>')).toEqual(['Gana: "<b>Acción:</b> Roba.".']);
    expect(blocksOf('<p>"Cancela ""al ser revelada""."</p>', "<p>Uno.</p><p>\"</p>")).toEqual(['Cancela "al ser revelada".', "Uno."]);
    expect(blocksOf('"Uno" y "dos"')).toEqual(['"Uno" y "dos"']);
  });

  it("mends the old code page and its lost á before the spaces collapse", () => {
    expect(blocksOf("Despu\u201as, al  rea. L¡mite. Los dem s. est  aqu¡: ?<b>Obligado:</b> 1 m s.?.")).toEqual(['Después, al área. Límite. Los demás. está aquí: "<b>Obligado:</b> 1 más.".']);
    expect(blocksOf("¡Adelante!  real")).toEqual(["¡Adelante! real"]);
  });

  it("is null for an answer with no card", () => {
    expect(textOf("")).toBeNull();
  });
});

describe("balanced", () => {
  it.each([
    ["<b>Araña<b> enfrentada", "<b>Araña</b> enfrentada"],
    ["un <i><b>Orco</></> más", "un <i><b>Orco</b></i> más"],
    ["Sombra:</b> Ataca.", "<b>Sombra:</b> Ataca."],
    ["<b>Obligado: Ataca.", "<b>Obligado:</b> Ataca."],
    ["Ataca.</i> Fin <b>ya", "Ataca. Fin ya"],
  ])("mends %s", (typed, mended) => {
    expect(balanced(typed)).toBe(mended);
  });
});
