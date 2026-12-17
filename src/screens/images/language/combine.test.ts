// combineBackends (combine.ts): each call goes to the language whose list names the hash; a stale hash goes to the folder that held it.
import { describe, expect, it } from "vitest";

import type { Backend } from "../fan-made/run";
import { combineBackends } from "./combine";

const sha = (digit: string): string => digit.repeat(64);

function fake(name: string, files: Record<string, number>, calls: string[]): Backend {
  const held = new Map(Object.entries(files));
  return {
    held: () => Promise.resolve(new Map(held)),
    fetch: (sha256) => {
      calls.push(`${name}.fetch.${sha256[0]}`);
      return Promise.resolve(null);
    },
    remove: (sha256) => {
      calls.push(`${name}.remove.${sha256[0]}`);
      held.delete(sha256);
      return Promise.resolve();
    },
    uri: (sha256) => `${name}://${sha256[0]}`,
    free: () => Promise.resolve(name === "es" ? null : 99),
  };
}

describe("combineBackends", () => {
  it("routes a listed hash to its language and merges what each folder holds", async () => {
    const calls: string[] = [];
    const it = fake("it", { [sha("1")]: 10, [sha("9")]: 5 }, calls);
    const es = fake("es", { [sha("2")]: 20 }, calls);
    const both = combineBackends([
      { backend: it, listed: new Set([sha("1")]) },
      { backend: es, listed: new Set([sha("2")]) },
    ]);
    expect([...(await both.held()).entries()].sort()).toEqual([
      [sha("1"), 10],
      [sha("2"), 20],
      [sha("9"), 5],
    ]);
    await both.fetch(sha("2"), 20);
    await both.fetch(sha("1"), 10);
    expect(both.uri(sha("2"))).toBe(`es://2`);
    expect(await both.fetch(sha("7"), 1)).toBe("failed");
    // A stale file goes back to the folder that held it, and no other folder is touched.
    await both.remove(sha("9"));
    expect(calls).toEqual(["es.fetch.2", "it.fetch.1", "it.remove.9"]);
    expect(await both.free()).toBe(99);
  });

  it("removes a hash nobody owns from every folder", async () => {
    const calls: string[] = [];
    const both = combineBackends([
      { backend: fake("it", {}, calls), listed: new Set() },
      { backend: fake("es", {}, calls), listed: new Set() },
    ]);
    await both.remove(sha("5"));
    expect(calls.sort()).toEqual(["es.remove.5", "it.remove.5"]);
  });
});
