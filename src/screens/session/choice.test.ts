// The rules of a choice made on a table or result screen (choice.ts).
import { describe, expect, it } from "vitest";

import { afterChoice, carriedOut, dealGuard, landsOnUndo } from "./choice.ts";
import { cannotRestart } from "./stale-words.ts";

describe("a choice", () => {
  it("that throws is refused with the sentence of a refused restart", () => {
    const thrown = () => {
      throw new Error("disk I/O error");
    };
    expect(carriedOut(thrown)).toEqual({ ok: false, message: cannotRestart() });
    const told: string[] = [];
    carriedOut(thrown, (message) => told.push(message));
    expect(told).toEqual([cannotRestart()]);
  });

  it("that another screen replaces keeps the loading frame: the game is not opened again", () => {
    expect(afterChoice(null)).toEqual({ kind: "replaced" });
    expect(afterChoice({ ok: true })).toEqual({ kind: "reopen" });
    expect(afterChoice({ ok: false, message: "No." })).toEqual({ kind: "refused", message: "No." });
  });

  it("opens a game that does not land where an Undo left the one before it", () => {
    expect(landsOnUndo(true, 0)).toBe(true);
    expect(landsOnUndo(true, 1)).toBe(false);
    expect(landsOnUndo(false, 0)).toBe(false);
  });

  it("that runs answers as it did", () => {
    expect(carriedOut(() => ({ ok: true }))).toEqual({ ok: true });
    expect(carriedOut(() => null)).toBeNull();
  });
});

describe("a result screen's Restart", () => {
  it("lets the screen write until it has dealt, and nothing after", () => {
    const guard = dealGuard();
    const written: string[] = [];
    guard.write(() => written.push("before"));
    expect(guard.isDealt()).toBe(false);
    guard.dealt();
    guard.write(() => written.push("after"));
    expect(guard.isDealt()).toBe(true);
    expect(written).toEqual(["before"]);
  });
});
