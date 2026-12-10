// Which save is the latest (docs/architecture.md, Accounts): every row of the table, the device that never synced, and the tie.
import { describe, expect, it } from "vitest";

import type { SaveFacts } from "./facts";
import { compareLatest, laterSide, type LatestInput } from "./latest";

const online = (over: Partial<SaveFacts> = {}): SaveFacts => ({ revision: "r2", changedAt: 5000, size: 10, client: "web", appVersion: "1.0.0", uploadedAt: 6000, previous: null, ...over });
const input = (over: Partial<LatestInput> = {}): LatestInput => ({ deviceChangedAt: 4000, syncedRevision: "r2", syncedMarker: "m1", marker: "m1", hasSaves: true, online: online(), ...over });

describe("the five states", () => {
  it("is the same when neither side changed since the last sync", () => {
    expect(compareLatest(input())).toEqual({ state: "same" });
  });

  it("says the device changed when only its marker moved", () => {
    expect(compareLatest(input({ marker: "m2" }))).toEqual({ state: "device" });
  });

  it("says the online save changed when only its revision moved", () => {
    expect(compareLatest(input({ online: online({ revision: "r3" }) }))).toEqual({ state: "online" });
  });

  it("says both changed, and names the later side by the times of change", () => {
    const both = { marker: "m2", online: online({ revision: "r3", changedAt: 5000 }) };
    expect(compareLatest(input({ ...both, deviceChangedAt: 4000 }))).toEqual({ state: "both", later: "online" });
    expect(compareLatest(input({ ...both, deviceChangedAt: 9000 }))).toEqual({ state: "both", later: "device" });
  });

  it("says nothing is online when there is no online save, and whether the device has saves to upload", () => {
    expect(compareLatest(input({ online: null }))).toEqual({ state: "none-online", hasSaves: true });
    expect(compareLatest(input({ online: null, hasSaves: false, syncedRevision: null, syncedMarker: null }))).toEqual({ state: "none-online", hasSaves: false });
    // The online save was deleted after a sync: nothing is online, whatever the device last synced with.
    expect(compareLatest(input({ online: null, marker: "m9" }))).toEqual({ state: "none-online", hasSaves: true });
  });
});

describe("a device that never synced", () => {
  const never = { syncedRevision: null, syncedMarker: null };

  it("with saves and an online save is in the both-changed state, so nothing is replaced without a choice", () => {
    expect(compareLatest(input({ ...never, deviceChangedAt: 1000 }))).toEqual({ state: "both", later: "online" });
    expect(compareLatest(input({ ...never, deviceChangedAt: 9000 }))).toEqual({ state: "both", later: "device" });
  });

  it("with no saves takes the online save as the latest", () => {
    expect(compareLatest(input({ ...never, hasSaves: false, deviceChangedAt: null }))).toEqual({ state: "online", empty: true });
  });

  it("with saves and no online save offers the upload", () => {
    expect(compareLatest(input({ ...never, online: null }))).toEqual({ state: "none-online", hasSaves: true });
  });
});

describe("a device with no saves", () => {
  // A reinstalled app keeps its stored revision on a phone whose secure storage outlives it; its database is empty. It never counts as the latest.
  it("takes the online save as the latest, whatever it last synced with", () => {
    expect(compareLatest(input({ hasSaves: false, deviceChangedAt: null }))).toEqual({ state: "online", empty: true });
    expect(compareLatest(input({ hasSaves: false, deviceChangedAt: null, marker: "empty" }))).toEqual({ state: "online", empty: true });
    expect(compareLatest(input({ hasSaves: false, deviceChangedAt: null, syncedMarker: null, online: online({ revision: "r9" }) }))).toEqual({ state: "online", empty: true });
  });
});

describe("the later side", () => {
  it("goes to the device on a tie, and to the online save when the device has no change time", () => {
    expect(laterSide(5000, 5000)).toBe("device");
    expect(laterSide(null, 5000)).toBe("online");
  });

  it("treats a synced revision with no stored marker as a changed device, never as the same", () => {
    expect(compareLatest(input({ syncedMarker: null }))).toEqual({ state: "device" });
  });
});
