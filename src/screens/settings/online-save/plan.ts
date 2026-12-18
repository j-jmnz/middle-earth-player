// What the Saves page's Online save group shows, as plain functions of what was read (docs/architecture.md, Accounts): the state of the comparison, the lines with the word Latest on the
// later side, the button or the two choices, the other provider's button, and the join's two choices. The page draws a plan and writes no sentence of its own (words.ts has them all).
import type { DeviceChange } from "../../account/device-change";
import type { Provider, SaveFacts } from "../../account/facts";
import { compareLatest, laterSide, type Latest } from "../../account/latest";
import type { SessionState } from "../../account/session";
import type { Stored } from "../../account/stored";
import { wordsNow, type Words } from "../../../ui/words";
import { deviceLine, deviceSide, joinSide, joinTile, onlineLine, onlineSide, otherProvider, stateWords, uploadedLine, withLatest, type Place, type Say, type SideWords, type StateWords } from "../../account/words";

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

/** A side tile: its words, whether it carries the word Latest, and the whole line a screen reader hears (`This device: 14:05 · Latest`, `Online: 14:05, from the web app`). */
export type SideFacts = SideWords & { latest: boolean; said: string };

export type SignedInPlan = {
  /** The device's tile and the online save's, side by side; the device's alone after a failed read, none before the device's change was read. */
  tiles: { device: SideFacts; online: SideFacts | null } | null;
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
  /** The side that changed later when both did, which the questions of the two choices name; null in every other state. */
  later: "device" | "online" | null;
};

export function planOf({ read, now, uploadedAt }: Pick<OnlineView, "read" | "now"> & { uploadedAt?: number | null }, provider: Provider, providers: readonly Provider[], place: Place, w: Words = wordsNow()): SignedInPlan {
  const add = providers.length < 2 ? otherProvider(provider) : null;
  const uploaded = uploadedAt === undefined || uploadedAt === null ? null : uploadedLine(uploadedAt, now, place, w);
  if (read.kind === "none") return { tiles: null, uploaded, line: { text: w.acctChecking, failed: false }, words: null, retry: false, add, later: null };
  const device = deviceLine(read.change.changedAt, now, place, w);
  const deviceWords = deviceSide(read.change.changedAt, now, place, w);
  if (read.kind === "failed") return { tiles: { device: { ...deviceWords, latest: false, said: device }, online: null }, uploaded, line: read.say, retry: true, words: null, add, later: null };
  const side = latestSide(read.latest);
  const words = stateWords(read.latest, providers, place, w);
  const deviceSaid = withLatest(device, side === "device", w);
  const onlineSaid = withLatest(onlineLine(read.online, now, w), side === "online", w);
  const tiles = { device: { ...deviceWords, latest: side === "device", said: deviceSaid }, online: { ...onlineSide(read.online, now, w), latest: side === "online", said: onlineSaid } };
  return { tiles, uploaded, line: { text: words.line, failed: false }, words, retry: false, add, later: read.latest.state === "both" ? read.latest.later : null };
}

export type JoinState = Extract<SessionState, { kind: "joining" }>;

export type JoinPlan = {
  side: "mine" | "theirs";
  /** `Your Google account: 14:05, from the web app`, with `· Latest` on the later one. */
  text: string;
  /** The side as a tile: its name, time and source. */
  tile: SideWords;
  /** The providers of the account the choice keeps; the button names them. */
  kept: readonly Provider[];
  latest: boolean;
  /** The providers of the account whose online save the choice deletes, and that save (null when it has none). */
  deleted: readonly Provider[];
  deletedFacts: SaveFacts | null;
};

/** The join's two online saves, each named by its account's provider, the later one first and marked Latest (a tie goes to the account that is signed in; with no save on either side nothing is marked). */
export function joinPlan(state: JoinState, now: number, w: Words = wordsNow()): JoinPlan[] {
  const times = { mine: state.mine?.changedAt ?? null, theirs: state.other?.changedAt ?? null };
  const later: "mine" | "theirs" = times.mine !== null && (times.theirs === null || laterSide(times.mine, times.theirs) === "device") ? "mine" : "theirs";
  const hasLatest = times.mine !== null || times.theirs !== null;
  // The signed-in account holds the providers it had before this sign-in; the other account is the one the new sign-in met.
  // An account that met a conflict holds the other provider, so a list that names only the new one still gives the signed-in side a name.
  const before = state.providers.filter((provider) => provider !== state.provider);
  const own = before.length > 0 ? before : [otherProvider(state.provider)];
  const providersOf = { mine: own, theirs: [state.provider] } as const;
  const factsOf = { mine: state.mine, theirs: state.other } as const;
  const order: ("mine" | "theirs")[] = later === "mine" ? ["mine", "theirs"] : ["theirs", "mine"];
  return order.map((side) => {
    const gone = side === "mine" ? "theirs" : "mine";
    return { side, text: withLatest(joinSide(providersOf[side], factsOf[side], now, w), hasLatest && side === later, w), tile: joinTile(providersOf[side], factsOf[side], now, w), kept: providersOf[side], latest: hasLatest && side === later, deleted: providersOf[gone], deletedFacts: factsOf[gone] };
  });
}
