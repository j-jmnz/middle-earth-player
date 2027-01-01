import { describe, expect, it } from "vitest";

import { sha256 } from "../data/sources/fetch.ts";
import { checkedLanguageBody, lostRows, rowCounts, languagePlan, manifestBody, manifestKey, parseManifest, pushes, pushLanguages, unprepared, unpreparedMessage } from "./language-push.ts";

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

describe("a language's manifest", () => {
  it("is keyed beside the pictures, and reads back the rows it was written from", () => {
    expect(manifestKey("de")).toBe("de/files.json");
    expect(parseManifest(manifestBody(rows), "x")).toEqual(rows);
  });

  it("refuses a body that is no list of rows, never reads it as empty", () => {
    expect(() => parseManifest("nope", "x")).toThrow(/not JSON/);
    expect(() => parseManifest('{"a":1}', "x")).toThrow(/not a list/);
    expect(() => parseManifest('[{"key":"a","sha256":"zz","size":1,"width":1,"height":1}]', "x")).toThrow(/not a list/);
  });
});

describe("the push", () => {
  const lists = { es: rows, de: rows.slice(0, 1) };
  const io = (events: string[], failOn?: string) => ({
    has: (key: string) => key === `es/${"2".repeat(64)}`,
    put: (push: { key: string }) => {
      if (push.key === failOn) throw new Error(`could not store ${push.key}`);
      events.push(`put ${push.key}`);
    },
    putManifest: (code: string, text: string) => void events.push(`manifest ${code} ${JSON.parse(text).length}`),
  });

  it("writes each manifest after the last file", async () => {
    const events: string[] = [];
    expect(await pushLanguages(lists, io(events))).toEqual({ stored: 3, present: 1 });
    expect(events.map((event) => event.split(" ")[0])).toEqual(["put", "put", "put", "manifest", "manifest"]);
    expect(events.slice(3)).toEqual(["manifest es 4", "manifest de 1"]);
  });

  it("writes no manifest when a file failed to store", async () => {
    const events: string[] = [];
    await expect(pushLanguages(lists, io(events, `es/${"3".repeat(64)}`))).rejects.toThrow(/could not store/);
    expect(events.some((event) => event.startsWith("manifest"))).toBe(false);
  });

  it("writes no manifest for a language with no row", async () => {
    const events: string[] = [];
    await pushLanguages({ es: [], de: rows.slice(0, 1) }, io(events));
    expect(events.filter((event) => event.startsWith("manifest"))).toEqual(["manifest de 1"]);
  });
});

describe("a manifest that would lose a row", () => {

  it("names the rows the new list lacks, none for a changed or an added row or a first push", () => {
    expect(lostRows(rows, [rows[0]!, { ...rows[1]!, sha256: "9".repeat(64) }])).toEqual(["01003", "01004"]);
    expect(lostRows(rows, [...rows, row("040076", "4".repeat(64))])).toEqual([]);
    expect(lostRows(null, rows)).toEqual([]);
  });

  it("counts the rows kept, changed and added against it", () => {
    expect(rowCounts(rows, [rows[0]!, { ...rows[1]!, sha256: "9".repeat(64) }, row("040076", "4".repeat(64))])).toEqual({ kept: 1, changed: 1, added: 1 });
    expect(rowCounts(null, rows)).toEqual({ kept: 0, changed: 0, added: 4 });
  });

  it("needs a kept row's file in the bucket when the folder here lacks it", () => {
    const all = pushes("es", rows);
    const here = (_code: string, sha: string) => sha === "1".repeat(64);
    expect(unprepared(all, here, (key) => key === `es/${"2".repeat(64)}`).map((push) => push.key)).toEqual([`es/${"3".repeat(64)}`]);
    expect(unprepared(all, here, () => true)).toEqual([]);
    expect(unprepared(all, here, null)).toHaveLength(2);
  });
});
