// The public tables' calls (api.ts, answers-lobby.ts) over the module's own fake fetch: what each sends, what it reads and what it refuses (accounts/routes-lobby.ts, routes-blocks.ts).
import { describe, expect, it } from "vitest";

import { askTicket, blockPlayer, listBlocks, listPublicTables, previewTable, unblockPlayer } from "./api";
import { ACCOUNT_HOST } from "./host";
import { reply, signedInIo, testIo } from "./test-io";

const ID = "A".repeat(22);
const CODE = "B".repeat(22);
const table = { code: CODE, state: "open", scenarioId: "a-journey-along-the-anduin", difficulty: "Normal", host: { publicId: ID, displayName: "Bree-Anna" }, guest: null, heroes: ["01001", "01002"], threat: 28, options: { openHands: false, spectators: true }, engine: 27, createdAt: 1000, updatedAt: 2000 };

describe("the public list", () => {
  it("asks with the token and reads the tables with the server's clock", async () => {
    const seen: { url: string; headers: Record<string, string> }[] = [];
    const io = await signedInIo({ fetch: async (url, init) => (seen.push({ url, headers: init.headers as Record<string, string> }), reply(200, { now: 5000, tables: [table] })) });
    expect(await listPublicTables(io)).toEqual({ ok: true, value: { now: 5000, tables: [table] } });
    expect(seen[0]?.url).toBe(`${ACCOUNT_HOST}/rooms/public?resources=1`);
    expect(seen[0]?.headers["authorization"]).toMatch(/^Bearer /);
    expect(await listPublicTables(testIo())).toEqual({ ok: false, refusal: { reason: "unauthorized" } });
  });

  it("reads the house rule number of a table, and reads a table with no number or a number it does not know as a table as printed", async () => {
    const answer = async (row: Record<string, unknown>) => {
      const read = await listPublicTables(await signedInIo({ fetch: async () => reply(200, { now: 5000, tables: [{ ...table, ...row }] }) }));
      return read.ok ? read.value.tables[0] : null;
    };
    expect((await answer({ startingResources: 3 }))?.startingResources).toBe(3);
    for (const unknown of [{}, { startingResources: 0 }, { startingResources: 4 }, { startingResources: "2" }, { startingResources: null }]) expect(await answer(unknown)).not.toHaveProperty("startingResources");
    expect(await answer({})).toEqual(table);
  });

  it("refuses an answer that is not a list, and reads a rate limit with its wait", async () => {
    for (const bad of [{ now: 1, tables: [{ ...table, code: "x" }] }, { now: 1, tables: [{ ...table, state: "closed" }] }, { now: 1, tables: [{ ...table, heroes: ["a b"] }] }, { tables: [] }, { now: 1, tables: [{ ...table, host: { publicId: ID } }] }]) {
      expect(await listPublicTables(await signedInIo({ fetch: async () => reply(200, bad) }))).toEqual({ ok: false, refusal: { reason: "bad_answer" } });
    }
    const limited = await signedInIo({ fetch: async () => reply(429, { error: "rate_limited", message: "m" }, { "retry-after": "40" }) });
    expect(await listPublicTables(limited)).toEqual({ ok: false, refusal: { reason: "rate_limited", retryAfter: 40 } });
  });
});

describe("Block", () => {
  it("blocks and unblocks by public id and lists the blocked players", async () => {
    const seen: [string, string, unknown][] = [];
    const io = await signedInIo({ fetch: async (url, init) => (seen.push([init.method as string, url, init.body === undefined ? null : JSON.parse(String(init.body))]), init.method === "GET" ? reply(200, { blocks: [{ publicId: ID, displayName: "Grima", blockedAt: 9 }] }) : reply(204, null)) });
    expect(await blockPlayer(io, ID)).toEqual({ ok: true, value: true });
    expect(await unblockPlayer(io, ID)).toEqual({ ok: true, value: true });
    expect(await listBlocks(io)).toEqual({ ok: true, value: [{ publicId: ID, displayName: "Grima", blockedAt: 9 }] });
    expect(seen).toEqual([["POST", `${ACCOUNT_HOST}/blocks`, { publicId: ID }], ["DELETE", `${ACCOUNT_HOST}/blocks?id=${ID}`, null], ["GET", `${ACCOUNT_HOST}/blocks`, null]]);
  });
});

describe("the invite preview", () => {
  it("reads the house rule number of the table", async () => {
    const io = testIo({ fetch: async () => reply(200, { scenarioId: "a-shadow-of-the-past", difficulty: "Normal", startingResources: 2, hostName: "Aragorn", heroes: ["01001"], threat: 29 }) });
    expect(await previewTable(io, CODE)).toEqual({ ok: true, value: { scenarioId: "a-shadow-of-the-past", difficulty: "Normal", startingResources: 2, hostName: "Aragorn", heroes: ["01001"], threat: 29 } });
  });

  it("asks with no token and reads only what the page shows", async () => {
    const seen: { url: string; headers: Record<string, string> }[] = [];
    const io = testIo({ fetch: async (url, init) => (seen.push({ url, headers: init.headers as Record<string, string> }), reply(200, { scenarioId: "a-shadow-of-the-past", difficulty: "Normal", hostName: "Aragorn", heroes: ["01001"], threat: 29 })) });
    expect(await previewTable(io, CODE)).toEqual({ ok: true, value: { scenarioId: "a-shadow-of-the-past", difficulty: "Normal", hostName: "Aragorn", heroes: ["01001"], threat: 29 } });
    expect(seen[0]?.url).toBe(`${ACCOUNT_HOST}/rooms/preview?code=${CODE}&resources=1`);
    expect(seen[0]?.headers["authorization"]).toBeUndefined();
  });
  it("is not found for no table", async () => {
    const io = testIo({ fetch: async () => reply(404, { error: "not_found", message: "m" }) });
    expect(await previewTable(io, CODE)).toEqual({ ok: false, refusal: { reason: "not_found" } });
  });
});

describe("a join ticket the host refused", () => {
  it("reads table_full", async () => {
    const io = await signedInIo({ fetch: async () => reply(409, { error: "table_full", message: "m" }) });
    expect(await askTicket(io, { purpose: "join", room: CODE })).toEqual({ ok: false, refusal: { reason: "table_full" } });
  });
});
