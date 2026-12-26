// The gamepad's words (pad-words.ts): the list, whole in every language, and Press for Tap.
import { describe, expect, it } from "vitest";

import { TABLES } from "../../words/index.ts";
import { clickChildren } from "../click-words.ts";
import { PAD_ROWS, padRows, pressWords } from "./pad-words.ts";

describe("padRows", () => {
  it("names every button in every language", () => {
    for (const table of Object.values(TABLES)) {
      const rows = padRows(false, table);
      expect(rows).toHaveLength(PAD_ROWS.length);
      for (const [index, row] of rows.entries()) expect([row.keys, row.does]).not.toContain(PAD_ROWS[index]!.length > 1 ? PAD_ROWS[index] : "");
      expect(new Set(rows.map((row) => row.does)).size).toBe(rows.length);
    }
  });

  it("swaps what A and B do, not their names", () => {
    const plain = padRows(false, TABLES.en);
    const swap = padRows(true, TABLES.en);
    expect(swap.map((row) => row.keys)).toEqual(plain.map((row) => row.keys));
    expect(swap[1]?.does).toBe(plain[2]?.does);
    expect(swap[2]?.does).toBe(plain[1]?.does);
    expect(swap.slice(3)).toEqual(plain.slice(3));
  });
});

describe("pressWords", () => {
  it("says Press in each language", () => {
    expect(pressWords("Tap again: planning ends")).toBe("Press again: planning ends");
    expect(pressWords("Hold a card to read it")).toBe("Press Y on a card to read it");
    expect(pressWords("Tocca di nuovo", "it")).toBe("Premi di nuovo");
    expect(pressWords("Toca de nuevo la carta", "es")).toBe("Pulsa de nuevo la carta");
    expect(pressWords("Tippe auf einen Helden", "de")).toBe("Drücke auf einen Helden");
    expect(pressWords("Tipp: lies die Karte", "de")).toBe("Tipp: lies die Karte");
    expect(pressWords("Touchez à nouveau pour passer", "fr")).toBe("Appuyez à nouveau pour passer");
    expect(pressWords("Touchez un héros pour prendre une ressource dans sa réserve.", "fr")).toBe("Appuyez sur un héros pour prendre une ressource dans sa réserve.");
    expect(pressWords("Mise en place · touchez pour voir la carte", "fr")).toBe("Mise en place · appuyez pour voir la carte");
    expect(pressWords("Toque de novo: {label}", "pt")).toBe("Pressione de novo: {label}");
    expect(pressWords("Toque nos personagens que vão para a missão.", "pt")).toBe("Pressione os personagens que vão para a missão.");
    expect(pressWords("Toque em um herói para tirar um recurso da reserva dele.", "pt")).toBe("Pressione um herói para tirar um recurso da reserva dele.");
  });

  it("is what a Text says while the pad is in use, and Click else", () => {
    expect(clickChildren("Tap to skip", "en", true)).toBe("Press to skip");
    expect(clickChildren("Tap to skip", "en")).toBe("Click to skip");
  });
});
