// What the News screen and the marks that lead to it say (docs/design-system.md, News): the versions this build carries (releases.ts), the
// announcements (announcements.ts) and which of them the player has seen. Pure, so a test reads every rule; the stored row is store.ts.
import { isNewer, parseVersion } from "../../ui/update/offer.ts";
import type { Words } from "../../ui/words/index.ts";

/** One version as `pnpm release news` writes it: its day (UTC, `2026-12-22`), what to know before it, and what is new in it (English, as the release notes are). */
export type ReleaseNews = { version: string; date: string; before: readonly string[]; lines: readonly string[] };

/** One announcement, its words read from the menu words. `id` never changes once it is out: the seen mark holds it. */
export type Announcement = { id: string; date: string; link?: "discord"; title: (w: Words) => string; body: (w: Words) => string };

/** What user.db keeps (key "news"): the newest version and the newest announcement the News screen has shown. */
export type SeenNews = { version: string | null; announcement: string | null };

/** The stored row read back, or null for no row or a malformed one. */
export function parseSeen(raw: unknown): SeenNews | null {
  if (raw == null || typeof raw !== "object") return null;
  const value = raw as Record<string, unknown>;
  const version = typeof value.version === "string" && parseVersion(value.version) ? value.version : null;
  const announcement = typeof value.announcement === "string" ? value.announcement : null;
  return version === null && announcement === null ? null : { version, announcement };
}

/** Everything seen: the newest of both lists, which are newest first. */
export function allSeen(releases: readonly ReleaseNews[], announcements: readonly Announcement[]): SeenNews {
  return { version: releases[0]?.version ?? null, announcement: announcements[0]?.id ?? null };
}

/** The versions later than the last one seen; every version for a player who has seen none. */
export function unseenReleases(releases: readonly ReleaseNews[], seen: SeenNews): ReleaseNews[] {
  const last = seen.version === null ? null : parseVersion(seen.version);
  return releases.filter(({ version }) => {
    const at = parseVersion(version);
    return at !== null && (last === null || isNewer(at, last));
  });
}

/** The announcements over the last one seen. One that is no longer in the list was taken out as old, so nothing under it is new again. */
export function unseenAnnouncements(announcements: readonly Announcement[], seen: SeenNews): Announcement[] {
  if (seen.announcement === null) return [...announcements];
  const at = announcements.findIndex(({ id }) => id === seen.announcement);
  return announcements.slice(0, Math.max(0, at));
}

/** The menu's line under News, or null with nothing new: the newest version not seen, else that there is an announcement. */
export function newsLine(releases: readonly ReleaseNews[], announcements: readonly Announcement[], seen: SeenNews, w: Words): string | null {
  const version = unseenReleases(releases, seen)[0]?.version;
  if (version !== undefined) return w.newsNewIn({ version });
  return unseenAnnouncements(announcements, seen).length > 0 ? w.newsNewAnnouncement : null;
}

/** A day as the News screen says it ("22 December 2026"). */
export function newsDay(date: string, w: Words): string {
  const [year = "0", month = "1", day = "1"] = date.split("-");
  return w.newsDay({ day: Number(day), month: w.updateMonth[String(Number(month) - 1)] ?? "", year: Number(year) });
}
