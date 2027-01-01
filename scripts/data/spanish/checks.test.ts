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
  ])("fails %s", (check, english, spanish) => {
    expect(textProblems(fields(english), fields(spanish))).toContain(check);
  });

  it("holds each field against its own", () => {
    expect(textProblems(fields("Draw.", "Shadow: Attack."), fields("Roba."))).toEqual(["missing"]);
  });

  it("counts no icon in a card's name or a lower-case word", () => {
    const names = iconNames(["Frodo Baggins"]);
    expect(textProblems(fields("Frodo Baggins does not raise your threat."), fields("Frodo Bolsón no sube tu amenaza."), names)).toEqual([]);
  });
});
