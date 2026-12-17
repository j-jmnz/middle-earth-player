// The room server and the account server share no code, so the RPC between them is written twice (accounts/room-desk.ts, `RoomDesk`; rooms/env.ts, `RoomDeskService`). This holds the two shapes equal, and the two
// wrangler.toml files to the names each side binds.
import { readFileSync } from "node:fs";
import path from "node:path";

import { describe, expect, expectTypeOf, it } from "vitest";

import type { BanNotice as AccountBan, ChatReportOut as AccountChatReport } from "../../accounts/chat-types.ts";
import type { ChatReportResult, RedeemedChat as AccountRedeemedChat, RoomDesk } from "../../accounts/room-desk.ts";
import type { RoomWrite, WriteOutcome as AccountWriteOutcome } from "../../accounts/store-rooms.ts";
import type { BanNotice } from "../../src/campaign/online/protocol/index.ts";
import type { ChatReportOutcome, RoomDeskService } from "../../rooms/env.ts";
import type { ChatReportOut, RedeemedChat, RoomRow, WriteOutcome } from "../../rooms/types.ts";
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
