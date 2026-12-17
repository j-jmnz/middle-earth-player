// The display name's rules: what is accepted, what is refused, and the folded key that makes look-alike names one.
import { describe, expect, it } from "vitest";

import { NAME_MAX } from "./limits.ts";
import { nameKey, readName } from "./name-rules.ts";

const fault = (value: unknown): string | null => {
  const read = readName(value);
  return "fault" in read ? read.fault : null;
};

describe("readName", () => {
  it("accepts letters, digits, one space, a hyphen and an apostrophe, and trims", () => {
    for (const name of ["Frodo", "  Frodo  ", "Bilbo Baggins", "Aragorn-2", "O'Hara", "Éowyn", "Ольга", "abc", "a".repeat(NAME_MAX)]) expect(fault(name), name).toBeNull();
    expect((readName("  Bilbo Baggins ") as { name: string }).name).toBe("Bilbo Baggins");
  });

  it("normalises with NFKC and makes the typographic apostrophe the plain one", () => {
    expect((readName("Ｆrodo") as { name: string }).name).toBe("Frodo");
    expect((readName("O’Hara") as { name: string }).name).toBe("O'Hara");
    // A letter and its accent as two characters is one character after NFKC.
    expect((readName("Eo\u0301wyn") as { name: string }).name).toBe("E\u00f3wyn");
  });

  it("refuses a name under 3 and over 20 characters, counted as characters", () => {
    expect(fault("ab")).toBe("too_short");
    expect(fault("   ab  ")).toBe("too_short");
    expect(fault("a".repeat(NAME_MAX + 1))).toBe("too_long");
    expect(fault("😀".repeat(3))).toBe("characters");
    expect(fault("a".repeat(5000))).toBe("too_long");
  });

  it("refuses other characters, a start or an end that is not a letter or digit, and a mark nothing absorbs", () => {
    for (const name of ["Fro<do>", "Frodo!", "a_b_c", "-Frodo", "Frodo-", "'Frodo", "Frodo'", "Fro\tdo", "Fro\ndo", "Fro​do", "Frodó́́́", "Fro😀do", "a/b/c", "Frodo.Baggins"]) expect(fault(name), name).toBe("characters");
    expect(fault(null)).toBe("characters");
    expect(fault(12345)).toBe("characters");
    expect(fault({ name: "Frodo" })).toBe("characters");
  });

  it("allows one inner space at most", () => {
    expect(fault("Bilbo Baggins")).toBeNull();
    expect(fault("Bilbo  Baggins")).toBe("spaces");
    expect(fault("The Hobbit Frodo")).toBe("spaces");
  });
});

describe("nameKey", () => {
  it("makes one key of case, accents, separators and the look-alikes 0/o, 1/l/i and 5/s", () => {
    const same = ["Frodo", "FRODO", "frodo", "Fr0d0", "Frodó", "Fr-o'do", "Fr odo", "Ｆrodo"];
    for (const name of same) expect(nameKey(name), name).toBe(nameKey("Frodo"));
    for (const name of ["Bilbo", "BiIbo", "B1lbo", "BiIb0", "bl1b0"]) expect(nameKey(name), name).toBe(nameKey("Bilbo"));
    for (const name of ["Sam", "5am", "SAM"]) expect(nameKey(name), name).toBe(nameKey("Sam"));
  });

  it("folds Cyrillic and Greek letters that are drawn like Latin ones", () => {
    expect(nameKey("аragorn")).toBe(nameKey("aragorn"));
    expect(nameKey("Frоdо")).toBe(nameKey("Frodo"));
    expect(nameKey("сео")).toBe(nameKey("ceo"));
    expect(nameKey("Frοdo")).toBe(nameKey("Frodo"));
  });

  it("keeps names that differ apart", () => {
    expect(nameKey("Frodo")).not.toBe(nameKey("Frodi2"));
    expect(nameKey("Sam")).not.toBe(nameKey("Sami"));
    expect(nameKey("Merry")).not.toBe(nameKey("Pippin"));
    expect(nameKey("Elf2")).not.toBe(nameKey("Elf3"));
  });
});
