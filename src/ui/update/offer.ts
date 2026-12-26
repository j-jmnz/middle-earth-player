// A newer release of the app (docs/architecture.md, Update check; docs/design-system.md, Update ribbon): what the last check found, which version
// the player closed the ribbon for, and the pure rules over them. The request and user.db are src/screens/update/check.ts; this module store is
// here, in src/ui, so the table menu (src/play) and the screens read the same offer. Pure but for the store, so a test reads every rule.
import { createStore } from "zustand/vanilla";

import { wordsNow, type Words } from "../words";

/** The repository whose GitHub releases are the app's (the same one Settings' links name, src/screens/settings/links.ts). */
export const RELEASE_REPOSITORY = "j-jmnz/middle-earth-player";
/** The one request the check makes: the latest published release, neither a draft nor a prerelease, through GitHub's public API. */
export const LATEST_RELEASE_URL = `https://api.github.com/repos/${RELEASE_REPOSITORY}/releases/latest`;
/** How long an answer stands in an app that stays open: a return to the app asks again only once a day has passed since the last answer. A launch always asks. */
export const CHECK_INTERVAL_MS = 24 * 60 * 60 * 1000;

const SEMVER = /^v?(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)$/;

export type Version = readonly [number, number, number];

/** A version or a `v` tag (`v0.5.0`) as its three numbers, or null when it is not plain semver (a dev build's "unknown", a prerelease tag). */
export function parseVersion(text: string): Version | null {
  const match = SEMVER.exec(text.trim());
  return match ? [Number(match[1]), Number(match[2]), Number(match[3])] : null;
}

/** Whether `a` is a later version than `b`. */
export function isNewer(a: Version, b: Version): boolean {
  for (let i = 0; i < 3; i++) if (a[i] !== b[i]) return a[i] > b[i];
  return false;
}

/** A release as the check keeps it: its version without the `v`, and when GitHub published it (ISO 8601, or null when the answer had none). */
export type Release = { version: string; publishedAt: string | null };

/** The release in GitHub's answer to LATEST_RELEASE_URL, or null when the body is not a published, semver-tagged release. Only the tag and the date are read. */
export function parseLatestRelease(body: unknown): Release | null {
  if (body == null || typeof body !== "object") return null;
  const value = body as Record<string, unknown>;
  if (value.draft === true || value.prerelease === true || typeof value.tag_name !== "string") return null;
  const version = parseVersion(value.tag_name);
  if (!version) return null;
  return { version: version.join("."), publishedAt: typeof value.published_at === "string" ? value.published_at : null };
}

/** The release page Download and the ribbon's Download open: built from the repository and the version, never from a URL in the answer, so the app opens only its own GitHub. */
export function releasePageUrl(version: string): string {
  return `https://github.com/${RELEASE_REPOSITORY}/releases/tag/v${version}`;
}

/** The page of the newest release, for a table that needs a new install: the update sheet opens it when no version is known. */
export const LATEST_RELEASE_PAGE = `https://github.com/${RELEASE_REPOSITORY}/releases/latest`;

/** The page that lists every release (the News screen's Older versions). */
export const RELEASES_PAGE = `https://github.com/${RELEASE_REPOSITORY}/releases`;

/** What user.db keeps (key "update"): when the last answer came, the release it named (null for none) and the version whose ribbon the player closed. */
export type StoredUpdate = { checkedAt: number | null; latest: Release | null; dismissed: string | null };

export const EMPTY_UPDATE: StoredUpdate = { checkedAt: null, latest: null, dismissed: null };

/** The stored row read back: a missing or malformed field is empty, so a bad row means one more check, never a crash. */
export function parseStoredUpdate(raw: unknown): StoredUpdate {
  const value = raw != null && typeof raw === "object" ? (raw as Record<string, unknown>) : {};
  const latest = value.latest != null && typeof value.latest === "object" ? (value.latest as Record<string, unknown>) : null;
  const version = latest && typeof latest.version === "string" && parseVersion(latest.version) ? latest.version : null;
  return {
    checkedAt: typeof value.checkedAt === "number" && Number.isFinite(value.checkedAt) ? value.checkedAt : null,
    latest: version ? { version, publishedAt: typeof latest?.publishedAt === "string" ? latest.publishedAt : null } : null,
    dismissed: typeof value.dismissed === "string" ? value.dismissed : null,
  };
}

/** Whether a check is due in an app that has had its launch's answer: never asked, a day or more since the last answer, or a clock set back past it. */
export function checkDue(checkedAt: number | null, now: number): boolean {
  return checkedAt == null || now - checkedAt >= CHECK_INTERVAL_MS || now < checkedAt;
}

/** Whether this build checks at all: a release build, whose version is plain semver above 0.0.0. A development build (app.json's 0.0.0) never asks. */
export function checksFor(current: string): boolean {
  const version = parseVersion(current);
  return version != null && isNewer(version, [0, 0, 0]);
}

/** The newer version to offer, or null: the check is on, this build checks, and the release found is later than the one running. */
export function offerOf(stored: StoredUpdate, current: string, enabled: boolean): string | null {
  if (!enabled || !stored.latest) return null;
  const running = parseVersion(current);
  const found = parseVersion(stored.latest.version);
  if (!running || !found || !checksFor(current)) return null;
  return isNewer(found, running) ? stored.latest.version : null;
}

/** The ribbon shows the offer until the player closes it for that version; a later version shows it again. */
export function ribbonShows(offer: string | null, dismissed: string | null): boolean {
  return offer != null && offer !== dismissed;
}

/** The words the ribbon, the table menu and Settings say. A render passes the table it reads (`w`); code that speaks at event time leaves it out and gets the table of the moment. */
export const offerTitle = (version: string, w: Words = wordsNow()) => w.updateOfferTitle({ version });
export const offerDetail = (current: string, w: Words = wordsNow()) => w.updateOfferDetail({ current });
export const offerLinkHint = (w: Words = wordsNow()) => w.updateLinkHint;
/** What a screen reader hears for Download, and for the table menu's row. */
export const offerLinkLabel = (version: string, w: Words = wordsNow()) => w.updateLinkLabel({ version });

/** The release date as Settings says it ("Released 15 November 2026"), or null without one. */
export function releasedLine(publishedAt: string | null, w: Words = wordsNow()): string | null {
  if (!publishedAt) return null;
  const date = new Date(publishedAt);
  if (Number.isNaN(date.getTime())) return null;
  return w.updateReleased({ day: date.getUTCDate(), month: w.updateMonth[String(date.getUTCMonth())] ?? "", year: date.getUTCFullYear() });
}

/** Where Settings' Check now stands: not pressed, asking, answered (the stored row says what was found) or no usable answer. Not saved. */
export type ManualCheck = "idle" | "checking" | "answered" | "failed";

/** The line under Check now, or null before it is pressed; `offer` is the version it found, if any. A dev build says why it never asks. */
export function manualLine(manual: ManualCheck, offer: string | null, checks: boolean, w: Words = wordsNow()): string | null {
  if (!checks) return w.updateNotRelease;
  if (manual === "checking") return w.updateAsking;
  if (manual === "failed") return w.updateFailed;
  if (manual === "answered" && !offer) return w.updateLatest;
  return null;
}

export type UpdateState = { stored: StoredUpdate; manual: ManualCheck; set: (stored: StoredUpdate) => void; setManual: (manual: ManualCheck) => void };

/** The app's one update store: hydrated from user.db and set after each answer or a closed ribbon (src/screens/update/check.ts writes `stored` back). */
export const updateStore = createStore<UpdateState>()((set) => ({
  stored: EMPTY_UPDATE,
  manual: "idle",
  set: (stored) => set({ stored }),
  setManual: (manual) => set({ manual }),
}));
