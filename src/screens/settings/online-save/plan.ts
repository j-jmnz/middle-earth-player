// What the Saves page's Online save group shows, as plain functions of what was read (docs/plans/accounts.md, sections 5 and 6): the state of the comparison, the lines with the word Latest on the
// later side, the button or the two choices, the other provider's button, and the join's two choices. The page draws a plan and writes no sentence of its own (words.ts has them all).
import type { DeviceChange } from "../../account/device-change";
import type { Provider, SaveFacts } from "../../account/facts";
import { compareLatest, laterSide, type Latest } from "../../account/latest";
import type { SessionState } from "../../account/session";
import type { Stored } from "../../account/stored";
import { CHECKING_LINE, deviceLine, joinChoice, onlineLine, otherProvider, stateWords, uploadedLine, withLatest, type Say, type StateWords } from "../../account/words";

/** What the group read the last time it looked. `none` is before it read, or while signed out. */
export type OnlineRead =
  | { kind: "none" }
  | { kind: "failed"; say: Say; change: DeviceChange }
  | { kind: "ready"; online: SaveFacts | null; change: DeviceChange; latest: Latest };

/** The read, the Upload automatically switch, the time of the last upload that worked (null for none) and the clock at the read, so the times of a draw do not move with the render. */
export type OnlineView = { read: OnlineRead; auto: boolean; uploadedAt: number | null; now: number };

export const EMPTY_VIEW: OnlineView = { read: { kind: "none" }, auto: false, uploadedAt: null, now: 0 };

/** The comparison of the device's saves with the online save, from what the device last synced with. */
export function latestOf(change: DeviceChange, stored: Pick<Stored, "revision" | "marker">, online: SaveFacts | null): Latest {
  return compareLatest({ deviceChangedAt: change.changedAt, syncedRevision: stored.revision, syncedMarker: stored.marker, marker: change.marker, hasSaves: change.hasSaves, online });
}

/** The side that carries the word Latest, or null when there is none to name (the same, or nothing online). */
export function latestSide(latest: Latest): "device" | "online" | null {
  if (latest.state === "device") return "device";
  if (latest.state === "online") return "online";
  return latest.state === "both" ? latest.later : null;
}

export type SignedInPlan = {
  /** `This device: 14:05`, with `· Latest` on the later side; null before the device's change was read. */
  device: string | null;
  /** `Online: 14:05, from the web app`; null while the online save is not known. */
  online: string | null;
  /** `Last upload from this device: 14:05`; null when this device has not uploaded. */
  uploaded: string | null;
  /** The state's line, or the sentence of a read that is under way or failed. */
  line: { text: string; failed: boolean } | null;
  /** The state's button and choices, or null while there is nothing to press. */
  words: (StateWords & { extra: string | null }) | null;
  /** True after a failed read: the page offers Check again. */
  retry: boolean;
  /** The provider whose button the page offers, or null once both are added. */
  add: Provider | null;
};

export function planOf({ read, now, uploadedAt }: Pick<OnlineView, "read" | "now"> & { uploadedAt?: number | null }, provider: Provider, providers: readonly Provider[]): SignedInPlan {
  const add = providers.length < 2 ? otherProvider(provider) : null;
  const uploaded = uploadedAt === undefined || uploadedAt === null ? null : uploadedLine(uploadedAt, now);
  if (read.kind === "none") return { device: null, online: null, uploaded, line: { text: CHECKING_LINE, failed: false }, words: null, retry: false, add };
  const device = deviceLine(read.change.changedAt, now);
  if (read.kind === "failed") return { device, online: null, uploaded, line: read.say, retry: true, words: null, add };
  const side = latestSide(read.latest);
  const words = stateWords(read.latest, providers);
  return { device: withLatest(device, side === "device"), online: withLatest(onlineLine(read.online, now), side === "online"), uploaded, line: { text: words.line, failed: false }, words, retry: false, add };
}

export type JoinState = Extract<SessionState, { kind: "joining" }>;

export type JoinPlan = { side: "mine" | "theirs"; text: string; latest: boolean };

/** The join's two online saves, the later one first and marked Latest (a tie goes to the account that is signed in; with no save on either side nothing is marked). */
export function joinPlan(state: JoinState, now: number): JoinPlan[] {
  const times = { mine: state.mine?.changedAt ?? null, theirs: state.other?.changedAt ?? null };
  const later: "mine" | "theirs" = times.mine !== null && (times.theirs === null || laterSide(times.mine, times.theirs) === "device") ? "mine" : "theirs";
  const hasLatest = times.mine !== null || times.theirs !== null;
  const order: ("mine" | "theirs")[] = later === "mine" ? ["mine", "theirs"] : ["theirs", "mine"];
  return order.map((side) => ({ side, text: withLatest(joinChoice(side, side === "mine" ? state.mine : state.other, now), hasLatest && side === later), latest: hasLatest && side === later }));
}
