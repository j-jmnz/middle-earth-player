// What counts as news to the player (news.ts), and the lists the build carries.
import { describe, expect, it } from "vitest";

import { isNewer, parseVersion } from "../../ui/update/offer.ts";
import { LANGUAGE_OPTIONS, TABLES } from "../../ui/words/index.ts";
import { ANNOUNCEMENTS } from "./announcements.ts";
import { allSeen, newsDay, newsLine, parseSeen, unseenAnnouncements, unseenReleases, type Announcement, type ReleaseNews } from "./news.ts";
import { RELEASES } from "./releases.ts";

const w = TABLES.en;
const release = (version: string): ReleaseNews => ({ version, date: "2026-12-22", before: [], lines: ["A change"] });
const announcement = (id: string): Announcement => ({ id, date: "2026-12-22", title: () => id, body: () => id });
const releases = ["1.10.0", "1.9.1", "1.9.0"].map(release);
const announcements = ["c", "b", "a"].map(announcement);
const NONE = { version: null, announcement: null };

describe("the news a player has not read", () => {
  it("is every version later than the last one seen, by number and not by text", () => {
    expect(unseenReleases(releases, { version: "1.9.0", announcement: "c" }).map(({ version }) => version)).toEqual(["1.10.0", "1.9.1"]);
    expect(unseenReleases(releases, { version: "1.10.0", announcement: null })).toEqual([]);
    // A player who went back to an older build has seen its versions.
    expect(unseenReleases(releases, { version: "2.0.0", announcement: null })).toEqual([]);
    expect(unseenReleases(releases, NONE)).toHaveLength(3);
  });

  it("is every announcement over the last one seen, and none when that one was taken out", () => {
    expect(unseenAnnouncements(announcements, { version: null, announcement: "b" }).map(({ id }) => id)).toEqual(["c"]);
    expect(unseenAnnouncements(announcements, { version: null, announcement: "gone" })).toEqual([]);
    expect(unseenAnnouncements(announcements, NONE)).toHaveLength(3);
  });

  it("is named by its newest version, else as an announcement, and is over once all is seen", () => {
    expect(newsLine(releases, announcements, { version: "1.9.0", announcement: "c" }, w)).toBe("New in 1.10.0");
    expect(newsLine(releases, announcements, { version: "1.10.0", announcement: "a" }, w)).toBe("New announcement");
    expect(newsLine(releases, announcements, allSeen(releases, announcements), w)).toBeNull();
    expect(newsLine([], [], NONE, w)).toBeNull();
  });
});

describe("the stored row", () => {
  it("reads back what was written, and takes a malformed one as no row", () => {
    expect(parseSeen({ version: "1.9.0", announcement: "b" })).toEqual({ version: "1.9.0", announcement: "b" });
    expect(parseSeen({ version: "latest", announcement: "b" })).toEqual({ version: null, announcement: "b" });
    for (const bad of [null, 3, "1.9.0", {}, { version: 2 }]) expect(parseSeen(bad)).toBeNull();
  });
});

it("says a day in the menu's language", () => {
  expect(LANGUAGE_OPTIONS.map((language) => newsDay("2026-12-02", TABLES[language]))).toEqual(["2 December 2026", "2 dicembre 2026", "2 de diciembre de 2026", "2. Dezember 2026", "2 décembre 2026", "2 de dezembro de 2026"]);
});

describe("the lists in the build", () => {
  it("holds the versions newest first, each with a day", () => {
    const versions = RELEASES.map(({ version }) => parseVersion(version));
    for (const [index, version] of versions.entries()) {
      expect(version).not.toBeNull();
      const next = versions[index + 1];
      if (version && next) expect(isNewer(version, next)).toBe(true);
    }
    for (const { version, date } of RELEASES) expect(date, version).toMatch(/^\d{4}-\d{2}-\d{2}$/);
  });

  it("holds the announcements newest first, each id once", () => {
    const dates = ANNOUNCEMENTS.map(({ date }) => date);
    expect(dates).toEqual(dates.toSorted().toReversed());
    expect(new Set(ANNOUNCEMENTS.map(({ id }) => id)).size).toBe(ANNOUNCEMENTS.length);
  });
});
