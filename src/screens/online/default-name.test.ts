// The Discord name fitted to the display name rules (docs/architecture.md, Accounts, Profile): every fitted name passes the server's own check.
import { describe, expect, it } from "vitest";

import { readName } from "../../../accounts/name-rules";
import type { SessionState } from "../account/session";
import { fitName, suggestedName } from "./default-name";

describe("fitName", () => {
  it("keeps a name the rules accept", () => {
    expect(fitName("Frodo")).toBe("Frodo");
    expect(fitName("Éowyn")).toBe("Éowyn");
    expect(fitName("O’Hara")).toBe("O'Hara");
  });
  it("removes emoji, dots and underscores", () => {
    expect(fitName("Frodo 🧙")).toBe("Frodo");
    expect(fitName("frodo.baggins")).toBe("frodobaggins");
    expect(fitName("_frodo_")).toBe("frodo");
    expect(fitName("🧙gandalf_the_grey")).toBe("gandalfthegrey");
  });
  it("keeps accents and other scripts, and joins a combining mark to its letter", () => {
    expect(fitName("Ольга")).toBe("Ольга");
    expect(fitName("Frodó")).toBe("Frodó");
  });
  it("gives nothing when fewer than 3 characters remain", () => {
    expect(fitName("ab")).toBeNull();
    expect(fitName("🧙🧙🧙")).toBeNull();
    expect(fitName("a.b")).toBeNull();
  });
  it("cuts to 20 characters and leaves no space or hyphen at the end", () => {
    expect(fitName("a".repeat(40))).toBe("a".repeat(20));
    expect(fitName("Bilbo Baggins of Bag-End")).toBe("Bilbo Baggins");
    expect(fitName("abcdefghijklmnopqrs tuv")).toBe("abcdefghijklmnopqrs");
    expect(fitName("abcdefghijklmnopqrs-tuv")).toBe("abcdefghijklmnopqrs");
  });
  it("collapses spaces and keeps at most one", () => {
    expect(fitName("  Bilbo    Baggins  ")).toBe("Bilbo Baggins");
    expect(fitName("John Ronald Tolkien")).toBe("John Ronald");
  });
  it("drops a word with no letter or digit", () => {
    expect(fitName("Jo - Ann")).toBe("Jo Ann");
    expect(fitName("ab - cd")).toBe("ab cd");
    expect(fitName("a ' b")).toBe("a b");
    expect(fitName("- - Frodo Baggins Sam")).toBe("Frodo Baggins");
  });
  it("always gives a name that readName accepts", () => {
    for (const label of ["Frodo 🧙", "x".repeat(300), "-a-b-", "A  B  C  D", "名前テスト", "Ａｂｃ", "a’b’c", "'''abc'''", "ab c", "é".repeat(30), "ᄀ.ᅡ.ᄀ", "ᄀ🧙ᅡᄀ", "Jo - Ann", "a ' b"]) {
      const fitted = fitName(label);
      if (fitted !== null) expect(readName(fitted), label).toEqual({ name: fitted });
    }
  });
});

const SIGNED_IN: Extract<SessionState, { kind: "signed-in" }> = { kind: "signed-in", provider: "discord", providers: ["discord"], label: "", expiresAt: 0 };

describe("suggestedName", () => {
  it("fits the label of a Discord sign-in", () => {
    expect(suggestedName({ ...SIGNED_IN, provider: "discord", label: "Frodo 🧙" })).toBe("Frodo");
  });
  it("gives nothing for the other provider, no session or a name that cannot be fitted", () => {
    expect(suggestedName({ ...SIGNED_IN, provider: "google", label: "frodo@example.com" })).toBeNull();
    expect(suggestedName({ kind: "signed-out" })).toBeNull();
    expect(suggestedName({ ...SIGNED_IN, provider: "discord", label: "🧙" })).toBeNull();
  });
});
