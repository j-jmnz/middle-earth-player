// The fault report the room server hands on (accounts/room-desk.ts, `RoomDesk.reportFault`): counted for the player, shaped by the text, posted by the bot with no name in it.
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { MAX_REPORT_BYTES, RATES } from "./limits.ts";
import { reportText } from "./report-text.ts";
import { RoomDesk } from "./room-desk.ts";
import { makeKit, send, signIn, stubProviders, type Kit } from "./test-kit.ts";

let kit: Kit;
let desk: RoomDesk;
let publicId: string;
const report = { version: 1, scenarioId: "the-thing-in-the-depths", difficulty: null, seed: 5, decks: [{}, {}], startN: 0, entries: [{ n: 1 }], digests: [], faults: [{ kind: "difference", n: 4, reason: "digest" }], stamp: { engine: 12, world: "ab" }, roomStamp: null };

beforeEach(async () => {
  kit = makeKit();
  desk = new RoomDesk({ waitUntil: () => undefined } as never, kit.env);
  stubProviders({ "g-1": { provider: "google", id: "google-sub-1", label: "frodo@shire.example" } });
  const { token } = await signIn(kit.env, "google", "g-1");
  publicId = String((await send(kit.env, "GET", "/profile", { token })).at("publicId"));
  await send(kit.env, "PUT", "/profile/name", { token, json: { name: "Frodo" } });
});
afterEach(() => vi.unstubAllGlobals());

describe("reportText", () => {
  it("names the faults, the scenario and the build, and nothing of the player", () => {
    const text = reportText(report) ?? "";
    expect(text).toContain("difference at 4");
    expect(text).toContain("the-thing-in-the-depths");
    expect(text).not.toContain("Frodo");
  });
  it("refuses a value that is not a report", () => {
    expect(reportText(null)).toBeNull();
    expect(reportText({ ...report, version: 2 })).toBeNull();
    expect(reportText({ ...report, faults: [] })).toBeNull();
    expect(reportText({ ...report, faults: [{ kind: "other", n: null }] })).toBeNull();
  });
});

describe("RoomDesk.reportFault", () => {
  it("posts the text and the file with the bot", async () => {
    expect(await desk.reportFault(publicId, report)).toEqual({ ok: true });
    expect(kit.bot.reports).toHaveLength(1);
    expect(JSON.parse(kit.bot.reports[0]?.json ?? "null")).toEqual(report);
    expect(kit.bot.reports[0]?.summary).not.toContain("Frodo");
  });
  it("refuses a public id no account holds", async () => {
    expect(await desk.reportFault("A".repeat(22), report)).toEqual({ ok: false, reason: "unknown_player" });
    expect(kit.bot.reports).toHaveLength(0);
  });
  it("refuses a sixth report in a day", async () => {
    for (let i = 0; i < RATES.report.max; i++) expect(await desk.reportFault(publicId, report)).toEqual({ ok: true });
    expect(await desk.reportFault(publicId, report)).toEqual({ ok: false, reason: "rate_limited" });
    expect(kit.bot.reports).toHaveLength(RATES.report.max);
  });
  it("refuses a report over the size limit or of the wrong shape", async () => {
    expect(await desk.reportFault(publicId, { ...report, entries: ["x".repeat(MAX_REPORT_BYTES)] })).toEqual({ ok: false, reason: "too_big" });
    expect(await desk.reportFault(publicId, { nothing: 1 })).toEqual({ ok: false, reason: "too_big" });
  });
  it("says so when the bot has no channel, and when the bot is down", async () => {
    kit.bot.reportAnswer = { ok: false, reason: "not-configured", message: "unset" };
    expect(await desk.reportFault(publicId, report)).toEqual({ ok: false, reason: "not_configured" });
    kit.bot.reportAnswer = { ok: true };
    kit.bot.down = true;
    expect(await desk.reportFault(publicId, report)).toEqual({ ok: false, reason: "unavailable" });
  });
  it("is not configured with no bot binding", async () => {
    const bare = new RoomDesk({ waitUntil: () => undefined } as never, { ...kit.env, BOT: undefined });
    expect(await bare.reportFault(publicId, report)).toEqual({ ok: false, reason: "not_configured" });
  });
});
