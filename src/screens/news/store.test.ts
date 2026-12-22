// The news mark in user.db (store.ts): who sees it first, and that showing the screen clears it for good.
import Database from "better-sqlite3";
import { drizzle } from "drizzle-orm/better-sqlite3";
import { beforeEach, describe, expect, it } from "vitest";

import migrations from "../../../drizzle/migrations";
import { settings, standaloneGames } from "../data/user-schema";
import { ANNOUNCEMENTS } from "./announcements";
import { allSeen } from "./news";
import { RELEASES } from "./releases";
import { bindNews, markNewsSeen, newsStore } from "./store";

const ALL = allSeen(RELEASES, ANNOUNCEMENTS);
const NONE = { version: null, announcement: null };

function openUser() {
  const sqlite = new Database(":memory:");
  for (const entry of migrations.journal.entries) {
    const key = `m${entry.idx.toString().padStart(4, "0")}` as keyof typeof migrations.migrations;
    for (const statement of migrations.migrations[key].split("--> statement-breakpoint")) if (statement.trim()) sqlite.exec(statement.trim());
  }
  return drizzle(sqlite);
}

const stored = (user: ReturnType<typeof openUser>) => user.select().from(settings).all().find(({ key }) => key === "news")?.value;
const warn = (message: string) => {
  throw new Error(message);
};

beforeEach(() => newsStore.setState({ seen: ALL }));

describe("the news mark", () => {
  it("shows nothing to a new player, and is stored so the next version is news to them", () => {
    const user = openUser();
    bindNews(user, warn)();
    expect(newsStore.getState().seen).toEqual(ALL);
    expect(stored(user)).toEqual(ALL);
  });

  it("shows everything to a player who has played and has no row yet, until the screen shows", () => {
    const user = openUser();
    user.insert(standaloneGames).values({ id: "g1", campaignId: "mirkwood-paths", scenarioId: "passage-through-mirkwood", seatCount: 1, loadout: {}, createdAt: 1 }).run();
    const stop = bindNews(user, warn);
    expect(newsStore.getState().seen).toEqual(NONE);
    expect(stored(user)).toBeUndefined();
    markNewsSeen();
    expect(stored(user)).toEqual(ALL);
    stop();
  });

  it("keeps what an older version stored", () => {
    const user = openUser();
    user.insert(settings).values({ key: "news", value: { version: "1.0.0", announcement: null } }).run();
    bindNews(user, warn)();
    expect(newsStore.getState().seen).toEqual({ version: "1.0.0", announcement: null });
  });
});
