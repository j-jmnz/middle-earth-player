import { describe, expect, it } from "vitest";

import { sha256 } from "../data/sources/fetch.ts";
import { checkedLanguageBody, languagePlan, pushes, unprepared, unpreparedMessage } from "./language-push.ts";

const body = new TextEncoder().encode("jpeg");
const row = (key: string, sha: string) => ({ key, sha256: sha, size: body.length, width: 1, height: 1 });
const rows = [row("01001", "1".repeat(64)), row("01002", "2".repeat(64)), row("01003", "1".repeat(64)), row("01004", "3".repeat(64))];

describe("the files a language lists", () => {
  it("are keyed by language and hash, each file once", () => {
    expect(pushes("es", rows).map((push) => push.key)).toEqual([`es/${"1".repeat(64)}`, `es/${"2".repeat(64)}`, `es/${"3".repeat(64)}`]);
    expect(pushes("de", rows.slice(0, 1))[0]?.key).toBe(`de/${"1".repeat(64)}`);
  });
});

describe("what the push stores", () => {
  const all = [...pushes("es", rows), ...pushes("de", rows)];

  it("stores only the files the bucket lacks, in the list's order", () => {
    const { store, present } = languagePlan(all, (key) => key === `es/${"2".repeat(64)}` || key === `de/${"1".repeat(64)}`);
    expect(store.map((push) => push.key)).toEqual([`es/${"1".repeat(64)}`, `es/${"3".repeat(64)}`, `de/${"2".repeat(64)}`, `de/${"3".repeat(64)}`]);
    expect(present.map((push) => push.key)).toEqual([`es/${"2".repeat(64)}`, `de/${"1".repeat(64)}`]);
  });

  it("lists every file when the bucket was not asked", () => {
    expect(languagePlan(all, null)).toEqual({ store: all, present: [] });
  });

  it("names a listed file the prepared folder lacks and the command that makes it", () => {
    const missing = unprepared(all, (code, sha) => !(code === "de" && sha === "3".repeat(64)));
    expect(missing.map((push) => push.key)).toEqual([`de/${"3".repeat(64)}`]);
    expect(unpreparedMessage(missing)).toMatch(/1 listed language pictures are not in .cache\/language-prepared.*pnpm assets language first/);
    expect(unprepared(all, () => true)).toEqual([]);
  });
});

describe("a body checked against its name", () => {
  it("passes the file its hash names and refuses any other bytes", () => {
    const [push] = pushes("es", [row("a", sha256(body))]);
    expect(() => checkedLanguageBody(push!, body)).not.toThrow();
    expect(() => checkedLanguageBody(push!, new TextEncoder().encode("changed"))).toThrow(/es\/.* has sha256 .*pnpm assets language/);
  });
});
