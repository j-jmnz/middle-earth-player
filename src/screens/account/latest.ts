// Which save is the latest (docs/architecture.md, Accounts), a pure comparison of the device's saves with the online save and with the state the device last synced at. One of five
// states; each has one line and at most one button in words.ts. Nothing here reads a database or the network.
import type { SaveFacts } from "./facts";

export type Latest =
  /** Both are the same: nothing changed on either side since the last sync. */
  | { state: "same" }
  /** The device changed since the last sync; the online save did not. Upload needs no question. */
  | { state: "device" }
  /** The online save changed since the last sync; the device did not. Getting it asks, since it replaces everything on the device. Also a device with no saves, whatever it last synced with: `empty` says so, since nothing on the device changed and the line must not claim that. */
  | { state: "online"; empty?: true }
  /** Both changed (or the device never synced, has saves, and an online save exists). `later` is the side with the later time of change; the page puts it first and marks it Latest. */
  | { state: "both"; later: "device" | "online" }
  /** There is no online save. `hasSaves` says whether the device has anything to upload. */
  | { state: "none-online"; hasSaves: boolean };

export type LatestInput = {
  /** The time of the last change on the device (device-change.ts), or null when there is none. */
  deviceChangedAt: number | null;
  /** The revision of the online save the device last synced with, or null when it never did. */
  syncedRevision: string | null;
  /** The device's change marker at that sync. */
  syncedMarker: string | null;
  /** The device's change marker now. */
  marker: string;
  /** Whether the device holds saves. */
  hasSaves: boolean;
  /** The online save's facts, or null when there is none. */
  online: SaveFacts | null;
};

/** The later side. A tie goes to the device: the player is holding it. */
export function laterSide(deviceChangedAt: number | null, onlineChangedAt: number): "device" | "online" {
  return deviceChangedAt !== null && deviceChangedAt >= onlineChangedAt ? "device" : "online";
}

export function compareLatest(input: LatestInput): Latest {
  const { online } = input;
  if (!online) return { state: "none-online", hasSaves: input.hasSaves };
  // A device with no saves never counts as the latest when an online save exists, whatever it last synced with (a reinstalled app, a wiped device): the online save is what it should offer, and
  // nothing here lets an empty database replace it.
  if (!input.hasSaves) return { state: "online", empty: true };
  // A device that never synced holds no revision to compare: with saves it is the both-changed state, so a first sign-in on a second device never replaces anything without a choice.
  if (input.syncedRevision === null) return { state: "both", later: laterSide(input.deviceChangedAt, online.changedAt) };
  const onlineChanged = online.revision !== input.syncedRevision;
  const deviceChanged = input.syncedMarker === null || input.marker !== input.syncedMarker;
  if (onlineChanged && deviceChanged) return { state: "both", later: laterSide(input.deviceChangedAt, online.changedAt) };
  if (onlineChanged) return { state: "online" };
  return deviceChanged ? { state: "device" } : { state: "same" };
}
