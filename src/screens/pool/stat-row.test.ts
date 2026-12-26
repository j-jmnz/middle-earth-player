import { describe, expect, it } from "vitest";

import { statColumns, statWordSize } from "./stat-row.ts";

const ENGLISH = ["Threat", "Willpower", "Attack", "Defense", "Hit points"];
const SPANISH = ["Amenaza", "Voluntad", "Ataque", "Defensa", "Puntos de impacto"];
const ITALIAN = ["Minaccia", "Volontà", "Attacco", "Difesa", "Punti ferita"];
const GERMAN = ["Bedrohung", "Willenskraft", "Angriff", "Verteidigung", "Trefferpunkte"];
// The card's column on a phone: the window less the page inset at Small on each side.
const room = (window: number) => window - 2 * 24 * 0.875;

describe("statColumns", () => {
  it("draws a hero's five stats on one row on the smallest phone in English", () => {
    expect(statColumns(ENGLISH, room(320), 0.875)).toBe(5);
    expect(statColumns(ENGLISH, room(390), 0.875)).toBe(5);
  });

  it("takes two rows, three over two, where a language's words do not fit one", () => {
    expect(statColumns(GERMAN, room(320), 0.875)).toBe(3);
    // A stat of several words wraps between them, so it takes no third row.
    for (const window of [320, 360, 390]) for (const s of [0.875, 1]) expect(statColumns(SPANISH, room(window), s), `${window} at ${s}`).toBeGreaterThanOrEqual(3);
    expect([3, 5]).toContain(statColumns(ITALIAN, room(320), 0.875));
    expect(statColumns(GERMAN, room(844), 0.875)).toBe(5);
  });

  it("gives a word at the phone's largest text a row that holds it", () => {
    const columns = statColumns(GERMAN, room(320), 0.875, 2);
    expect(columns).toBe(1);
    expect(statColumns(ENGLISH, room(320), 0.875, 1.5)).toBe(3);
  });

  it("keeps a lone stat, and a room not measured yet, on one row", () => {
    expect(statColumns(["Cost"], 40, 1)).toBe(1);
    expect(statColumns([], 300, 1)).toBe(1);
    expect(statColumns(ENGLISH, 0, 0.875)).toBe(5);
  });
});

describe("statWordSize", () => {
  it("is 13 at Medium and never under 12", () => {
    expect(statWordSize(1)).toBe(13);
    expect(statWordSize(0.875)).toBe(12);
    expect(statWordSize(1.3)).toBeCloseTo(16.9);
  });
});
