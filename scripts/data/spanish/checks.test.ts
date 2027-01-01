// Each check of a Spanish card text with a text that fails it (checks.ts; docs/architecture.md, Spanish card text).
import { describe, expect, it } from "vitest";

import { iconNames, textProblems, type Check, type TextFields } from "./checks.ts";

const fields = (text: string, shadow = "", textB = ""): TextFields => ({ text, shadow, textB });

describe("textProblems", () => {
  it("passes a Spanish text that says the same", () => {
    const english = fields("<b>Combat Action:</b> Draw five cards. +2 [attack] and X Willpower.");
    const spanish = fields("<b>Acción de Combate:</b> Roba 5 cartas. +2 [attack] y X [willpower].");
    expect(textProblems(english, spanish)).toEqual([]);
  });

  it.each<[Check, string, string]>([
    ["missing", "Draw 1 card.", ""],
    ["icons", "+1 [attack] and +1 [defense].", "+1 [defense] y +1 [attack]."],
    ["labels", "<b>Response:</b> Draw 1 card.", "<b>Acción:</b> Roba 1 carta."],
    ["numbers", "Deal 3 damage.", "Inflige 2 puntos de daño."],
    ["markup", "Deal damage.", "Inflige [thread] de daño."],
    ["markup", "Deal damage.", "<b>Inflige daño."],
    ["english", "Draw a card.", "Roba una carta with the hero."],
    ["accents", "Move on.", "Avanza a la misi?n."],
    ["accents", "After that.", "Despu\u201as de eso."],
    ["accents", "Limit once.", "L¡mite de una vez."],
    ["accents", "To the South!", "¡Lejos al Sur¡"],
    ["accents", 'With the text: "Forced: Deal damage."', "Con el texto: ?<b>Obligado:</b> inflige daño."],
    ["accents", "Controls it.", "Que controles.?."],
    ["accents", "To the staging area.", "Al  rea de preparación."],
    ["accents", "Each other player.", "Los dem s jugadores."],
    ["accents", "If it is engaged.", "Si no est  enfrentado."],
    ["markup", "Cancel the effect.", 'Cancela ""al ser revelada"".'],
    ["markup", "Cancel the effect.", 'Cancela el efecto.\n"'],
    ["english", "Attach to the Ring-bearer.", "Vincula al Ring-bearer."],
    ["numbers", "Gets +1 [attack].", "Recibe -1 [attack]."],
    ["numbers", "Gets -1 Willpower.", "Recibe 1 [willpower]."],
    ["keywords", "Surge. Doomed 1.", "Oleada."],
    ["keywords", "Peril.\nRanged.", "A Distancia."],
    ["keywords", "Sentinel.", "Centinela.\nRestringido."],
    ["keywords", "Immune to player card effects.", "No se puede."],
    ["spacing", "Each <b><i>Camp</i></b> location is immune.", "Cada lugar <b>Campamento</b>es inmune."],
    ["spacing", "When a <b><i>Goblin</i></b> engages.", "Cuando un Enemigo<b><i>Trasgo</i></b> se enfrente."],
  ])("fails %s", (check, english, spanish) => {
    expect(textProblems(fields(english), fields(spanish))).toContain(check);
  });

  it("compares a counts-as attachment through the trait's word", () => {
    const english = fields("Counts as a <b><i>Condition</i></b> attachment.");
    const traits = { Condition: "Estado" };
    expect(textProblems(english, fields("Cuenta como una carta Vinculada de <b>Estado</b>."), [], traits)).toEqual([]);
    expect(textProblems(english, fields("Cuenta como una carta Vinculada de <b>Arma</b>."), [], traits)).toEqual(["attachment"]);
  });

  it("reads a keyword once and a sentence that only names one not at all", () => {
    expect(textProblems(fields("Ranged.\nRanged. Response: Draw 1 card."), fields("A distancia.\nRespuesta: Roba 1 carta."))).toEqual([]);
    expect(textProblems(fields("Gains ranged and sentinel."), fields("Gana A distancia y Centinela."))).toEqual([]);
  });

  it("takes a tag that has its space or its mark beside it", () => {
    expect(textProblems(fields("Forced: Each Goblin (Goblin)."), fields("<b>Obligado:</b> Cada <b><i>Trasgo</i></b> (<i>Trasgo</i>)."))).toEqual([]);
  });

  it("holds each field against its own", () => {
    expect(textProblems(fields("Draw.", "Shadow: Attack."), fields("Roba."))).toEqual(["missing"]);
  });

  it("counts no icon in a card's name or a lower-case word", () => {
    const names = iconNames(["Frodo Baggins"]);
    expect(textProblems(fields("Frodo Baggins does not raise your threat."), fields("Frodo Bolsón no sube tu amenaza."), names)).toEqual([]);
  });
});
