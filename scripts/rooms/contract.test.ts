// The room server and the account server share no code, so the RPC between them is written twice (accounts/room-desk.ts, `RoomDesk`; rooms/env.ts, `RoomDeskService`). This holds the two shapes equal, and the two
// wrangler.toml files to the names each side binds. The same for the room server's call to the stats Worker (stats/ingest.ts, `Ingest.recordOnline`; rooms/env.ts, `StatsService`).
import { readFileSync } from "node:fs";
import path from "node:path";

import { describe, expect, expectTypeOf, it } from "vitest";

import type { BanNotice as AccountBan, ChatReportOut as AccountChatReport } from "../../accounts/chat-types.ts";
import type { ChatReportResult, RedeemedChat as AccountRedeemedChat, RoomDesk } from "../../accounts/room-desk.ts";
import { houseRuleAllowed as accountAllows, type RoomWrite, type WriteOutcome as AccountWriteOutcome } from "../../accounts/store-rooms.ts";
import { houseRuleAllowed, MAX_RESULT_ROUNDS, type BanNotice } from "../../src/campaign/online/protocol/index.ts";
import { MAX_MINUTES, MINUTES_STEP } from "../../rooms/ends.ts";
import type { ChatReportOutcome, RoomDeskService, StatsService } from "../../rooms/env.ts";
import { END_KINDS, type ChatReportOut, type OnlineEnd, type RedeemedChat, type RoomRow, type WriteOutcome } from "../../rooms/types.ts";
import type { Ingest } from "../../stats/ingest.ts";
import { MAX_ONLINE_MINUTES, MAX_ROUNDS, MINUTES_STEP as STATS_MINUTES_STEP } from "../../stats/limits.ts";
import { ONLINE_ENDS, type OnlineEnd as StatsOnlineEnd } from "../../stats/online.ts";
import { targetPart } from "../accounts/config.ts";

const read = (...parts: string[]) => readFileSync(path.resolve(import.meta.dirname, "..", "..", ...parts), "utf8");

describe("the room server's RPC to the account server", () => {
  it("takes and returns what RoomDesk says", () => {
    expectTypeOf<RoomRow>().toEqualTypeOf<RoomWrite>();
    expectTypeOf<WriteOutcome>().toEqualTypeOf<AccountWriteOutcome>();
    expectTypeOf<RoomDeskService["redeemTicket"]>().toEqualTypeOf<RoomDesk["redeemTicket"]>();
    expectTypeOf<RoomDeskService["deleteRoom"]>().toEqualTypeOf<RoomDesk["deleteRoom"]>();
    expectTypeOf<RoomDeskService["recordWrongCode"]>().toEqualTypeOf<RoomDesk["recordWrongCode"]>();
    expectTypeOf<RoomDeskService["reportFault"]>().toEqualTypeOf<RoomDesk["reportFault"]>();
    expectTypeOf<RoomDeskService["acceptChatRules"]>().toEqualTypeOf<RoomDesk["acceptChatRules"]>();
    expectTypeOf<RoomDeskService["chatStatus"]>().toEqualTypeOf<RoomDesk["chatStatus"]>();
    expectTypeOf<RoomDeskService["reportChat"]>().toEqualTypeOf<RoomDesk["reportChat"]>();
    expectTypeOf<ChatReportOutcome>().toEqualTypeOf<ChatReportResult>();
    expectTypeOf<ChatReportOut>().toEqualTypeOf<AccountChatReport>();
    expectTypeOf<BanNotice>().toEqualTypeOf<AccountBan>();
    expectTypeOf<RedeemedChat>().toEqualTypeOf<AccountRedeemedChat>();
    expectTypeOf<Parameters<RoomDesk["writeRoom"]>>().toEqualTypeOf<[row: unknown]>();
    expectTypeOf<ReturnType<RoomDesk["writeRoom"]>>().toEqualTypeOf<Promise<AccountWriteOutcome>>();
  });

  it("allows the same house rule numbers on both sides", () => {
    for (const difficulty of ["Easy", "Normal", "Nightmare", "Heroic", null]) {
      for (const count of [0, 1, 2, 3, 4]) expect(accountAllows(difficulty, count), `${difficulty} ${count}`).toBe(houseRuleAllowed(difficulty, count));
    }
  });
});

describe("the room server's RPC to the stats Worker", () => {
  it("sends the end Ingest checks, with its kinds and bounds", () => {
    expectTypeOf<Parameters<StatsService["recordOnline"]>[0]>().toEqualTypeOf<OnlineEnd>();
    // The stats Worker takes the end as unknown and checks it (stats/online.ts): the room sends the same fields.
    expectTypeOf<keyof OnlineEnd>().toEqualTypeOf<keyof StatsOnlineEnd>();
    expectTypeOf<Parameters<Ingest["recordOnline"]>[0]>().toBeUnknown();
    expectTypeOf<Awaited<ReturnType<StatsService["recordOnline"]>>>().toEqualTypeOf<Awaited<ReturnType<Ingest["recordOnline"]>>>();
    expectTypeOf<StatsOnlineEnd["end"]>().toEqualTypeOf<OnlineEnd["end"]>();
    expect([...END_KINDS]).toEqual([...ONLINE_ENDS]);
    expect([MINUTES_STEP, MAX_MINUTES, MAX_RESULT_ROUNDS]).toEqual([STATS_MINUTES_STEP, MAX_ONLINE_MINUTES, MAX_ROUNDS]);
  });
});

describe("rooms/wrangler.toml", () => {
  const toml = read("rooms", "wrangler.toml");
  const accounts = read("accounts", "wrangler.toml");
  const nameOf = (text: string) => /^name\s*=\s*"([^"]+)"/m.exec(text)?.[1];
  const bound = (part: string) => /binding\s*=\s*"DESK"\s*\nservice\s*=\s*"([^"]+)"\s*\nentrypoint\s*=\s*"([^"]+)"/.exec(part)?.slice(1);

  it("binds each target to the account server of its own target and its RoomDesk class", () => {
    expect(bound(targetPart(toml, "test"))).toEqual([nameOf(targetPart(accounts, "test")), "RoomDesk"]);
    expect(bound(targetPart(toml, "production"))).toEqual([/^\[env\.production\]\s*\nname\s*=\s*"([^"]+)"/m.exec(accounts)?.[1], "RoomDesk"]);
  });

  it("binds each target to the stats Worker of its own target and its Ingest class", () => {
    const stats = read("stats", "wrangler.toml");
    const statsBound = (part: string) => /binding\s*=\s*"STATS"\s*\nservice\s*=\s*"([^"]+)"\s*\nentrypoint\s*=\s*"([^"]+)"/.exec(part)?.slice(1);
    expect(statsBound(targetPart(toml, "test"))).toEqual([nameOf(targetPart(stats, "test")), "Ingest"]);
    expect(statsBound(targetPart(toml, "production"))).toEqual([/^\[env\.production\]\s*\nname\s*=\s*"([^"]+)"/m.exec(stats)?.[1], "Ingest"]);
  });

  it("names the Durable Object class the Worker exports, with a SQLite migration, for both targets", () => {
    expect(read("rooms", "worker.ts")).toContain('export { RoomObject } from "./shell.ts"');
    for (const target of ["test", "production"] as const) {
      const part = targetPart(toml, target);
      expect(part).toContain('class_name = "RoomObject"');
      expect(part).toContain('new_sqlite_classes = ["RoomObject"]');
      expect(part).toContain("analytics_engine_datasets");
    }
  });

  it("allows the desktop app's origin and the web origin of its target", () => {
    expect(targetPart(toml, "test")).toContain(/^WEB_ORIGIN\s*=\s*"([^"]+)"/m.exec(targetPart(accounts, "test"))?.[1] ?? "missing");
    expect(targetPart(toml, "production")).toContain(/^WEB_ORIGIN\s*=\s*"([^"]+)"/m.exec(targetPart(accounts, "production"))?.[1] ?? "missing");
    expect(toml.match(/app:\/\/middle-earth-player/g)).toHaveLength(2);
  });
});
