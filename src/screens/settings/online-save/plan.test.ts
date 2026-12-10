// The Online save group's plan (online-save/plan.ts): which side carries Latest, what each state offers, the other provider's button and the join's order. Times are compared through the
// same words the page uses, so the test holds in any time zone.
import { describe, expect, it } from "vitest";

import type { DeviceChange } from "../../account/device-change";
import type { SaveFacts } from "../../account/facts";
import { NOW } from "../../account/test-io";
import { deviceLine, deviceSide, joinSide, onlineLine, onlineSide, uploadedLine, withLatest } from "../../account/words";
import { joinPlan, latestOf, latestSide, planOf, type JoinState } from "./plan";

const PLACE = "this device";
const T1 = NOW - 3_600_000;
const T2 = NOW - 60_000;
const change = (changedAt: number | null): DeviceChange => ({ changedAt, marker: "m", hasSaves: true });
const online = (changedAt: number): SaveFacts => ({ revision: "r1", changedAt, size: 10, client: "web", appVersion: "1.0.0", uploadedAt: changedAt, previous: null });

describe("latestOf and latestSide", () => {
  it("compares through the comparison of section 6 and names the side that is the latest", () => {
    expect(latestOf(change(T1), { revision: null, marker: null }, null)).toEqual({ state: "none-online", hasSaves: true });
    expect(latestOf(change(T1), { revision: "r1", marker: "m" }, online(T1))).toEqual({ state: "same" });
    expect(latestOf(change(T1), { revision: "r1", marker: "old" }, online(T1))).toEqual({ state: "device" });
    expect(latestOf(change(T1), { revision: "r0", marker: "m" }, online(T2))).toEqual({ state: "online" });
    expect(latestOf(change(T1), { revision: "r0", marker: "old" }, online(T2))).toEqual({ state: "both", later: "online" });
    expect(latestSide({ state: "device" })).toBe("device");
    expect(latestSide({ state: "online" })).toBe("online");
    expect(latestSide({ state: "both", later: "device" })).toBe("device");
    expect(latestSide({ state: "same" })).toBeNull();
    expect(latestSide({ state: "none-online", hasSaves: true })).toBeNull();
  });
});

describe("planOf", () => {
  it("says it is checking before the first read, with nothing to press", () => {
    const plan = planOf({ read: { kind: "none" }, now: NOW }, "google", ["google"], PLACE);
    expect(plan).toMatchObject({ tiles: null, words: null, retry: false, add: "discord", line: { text: "Checking the online save.", failed: false } });
  });

  it("shows the time of the last upload that worked, and nothing before the first", () => {
    const read = { kind: "ready", online: online(T1), latest: { state: "same" }, change: change(T1) } as const;
    expect(planOf({ read, now: NOW }, "google", ["google"], PLACE).uploaded).toBeNull();
    expect(planOf({ read, now: NOW, uploadedAt: null }, "google", ["google"], PLACE).uploaded).toBeNull();
    expect(planOf({ read, now: NOW, uploadedAt: T2 }, "google", ["google"], PLACE).uploaded).toBe(uploadedLine(T2, NOW, PLACE));
    expect(planOf({ read: { kind: "none" }, now: NOW, uploadedAt: T2 }, "google", ["google"], PLACE).uploaded).toBe(uploadedLine(T2, NOW, PLACE));
  });

  it("offers Check again with the sentence and the device's line after a failed read", () => {
    const plan = planOf({ read: { kind: "failed", say: { text: "The account server cannot be reached.", failed: true }, change: change(T1) }, now: NOW }, "google", ["google", "discord"], PLACE);
    expect(plan.tiles).toEqual({ device: { ...deviceSide(T1, NOW, PLACE), latest: false, said: deviceLine(T1, NOW, PLACE) }, online: null });
    expect(plan).toMatchObject({ retry: true, words: null, add: null, line: { failed: true } });
  });

  it("marks the later side Latest in text, in the states that have one, with one line and at most one button", () => {
    const base = { change: change(T1), now: NOW } as const;
    const device = planOf({ read: { kind: "ready", online: online(T1), latest: { state: "device" }, change: base.change }, now: base.now }, "google", ["google", "discord"], PLACE);
    expect([device.tiles?.device.said, device.tiles?.online?.said]).toEqual([withLatest(deviceLine(T1, NOW, PLACE), true), onlineLine(online(T1), NOW)]);
    expect(device.tiles?.device).toMatchObject({ latest: true, ...deviceSide(T1, NOW, PLACE) });
    expect(device.tiles?.online).toMatchObject({ latest: false, ...onlineSide(online(T1), NOW) });
    expect(device.words?.button).toEqual({ label: "Upload this device's saves", ask: null });
    const onlineLater = planOf({ read: { kind: "ready", online: online(T2), latest: { state: "online" }, change: base.change }, now: base.now }, "google", ["google", "discord"], PLACE);
    expect(onlineLater.tiles?.online?.said).toContain("Latest");
    expect([onlineLater.tiles?.online?.latest, onlineLater.tiles?.device.latest]).toEqual([true, false]);
    expect(onlineLater.words?.button?.label).toBe("Get the online save");
    expect(onlineLater.words?.button?.ask).toMatch(/replaces everything on this device/);
    const same = planOf({ read: { kind: "ready", online: online(T1), latest: { state: "same" }, change: base.change }, now: base.now }, "google", ["google", "discord"], PLACE);
    expect([same.tiles?.device.said, same.tiles?.online?.said].join()).not.toContain("Latest");
    expect([same.tiles?.device.latest, same.tiles?.online?.latest]).toEqual([false, false]);
    expect(same.words?.button).toBeNull();
    expect(same.line?.text).toBe("Both are the same.");
  });

  it("gives the both-changed state two choices, the later one first and marked", () => {
    const plan = planOf({ read: { kind: "ready", online: online(T2), latest: { state: "both", later: "online" }, change: change(T1) }, now: NOW }, "google", ["google", "discord"], PLACE);
    expect(plan.words?.button).toBeNull();
    expect(plan.later).toBe("online");
    expect(plan.words?.choices?.map((choice) => [choice.side, choice.latest])).toEqual([["online", true], ["device", false]]);
    expect(plan.tiles?.online?.said).toContain("Latest");
  });

  it("names the other provider when nothing is online and the account has one provider, and offers the other one's button", () => {
    const none = { kind: "ready", online: null, latest: { state: "none-online", hasSaves: true }, change: change(T1) } as const;
    const one = planOf({ read: none, now: NOW }, "google", ["google"], PLACE);
    expect(one.words?.extra).toBe("If you used Discord before, tap Add Discord. It joins the two accounts.");
    expect(one.words?.button).toEqual({ label: "Upload this device's saves", ask: null });
    expect(one.tiles?.online).toMatchObject({ said: "Online: nothing yet", ...onlineSide(null, NOW) });
    expect(one.add).toBe("discord");
    const two = planOf({ read: none, now: NOW }, "discord", ["google", "discord"], PLACE);
    expect(two.words?.extra).toBeNull();
    expect(two.add).toBeNull();
    expect(planOf({ read: none, now: NOW }, "discord", ["discord"], PLACE).add).toBe("google");
  });

  it("says no changes yet for a device with none", () => {
    const plan = planOf({ read: { kind: "ready", online: null, latest: { state: "none-online", hasSaves: false }, change: { changedAt: null, marker: "m", hasSaves: false } }, now: NOW }, "google", ["google"], PLACE);
    expect(plan.tiles?.device).toMatchObject({ said: "This device: No changes yet", time: "No changes yet", source: null });
    expect(plan.words?.button).toBeNull();
  });
});

describe("joinPlan", () => {
  const state = (mine: SaveFacts | null, other: SaveFacts | null): JoinState => ({ kind: "joining", ticket: "t", expiresAt: NOW + 1000, label: "Frodo", provider: "discord", providers: ["google"], mine, other });

  it("puts the later online save first, names each side by its provider and marks the later one", () => {
    const plan = joinPlan(state(online(T1), online(T2)), NOW);
    expect(plan.map((choice) => [choice.side, choice.latest])).toEqual([["theirs", true], ["mine", false]]);
    expect(plan[0]?.text).toBe(`${joinSide(["discord"], online(T2), NOW)}\u00a0·\u00a0Latest`);
    expect(plan[0]?.text).toMatch(/^Your Discord account: /);
    expect(plan[1]?.text).toBe(joinSide(["google"], online(T1), NOW));
    expect(plan[1]?.text).not.toContain("Latest");
    expect(plan.map((choice) => [choice.tile.name, choice.kept])).toEqual([["Your Discord account", ["discord"]], ["Your Google account", ["google"]]]);
  });

  it("says which account's online save a choice deletes", () => {
    const plan = joinPlan(state(online(T1), online(T2)), NOW);
    expect(plan[0]).toMatchObject({ side: "theirs", deleted: ["google"], deletedFacts: online(T1) });
    expect(plan[1]).toMatchObject({ side: "mine", deleted: ["discord"], deletedFacts: online(T2) });
  });

  it("names the signed-in side by the other provider when the list holds only the new one", () => {
    const plan = joinPlan({ ...state(online(T1), online(T2)), providers: ["discord"] }, NOW);
    expect(plan.find((choice) => choice.side === "mine")?.text).toMatch(/^Your Google account: /);
  });

  it("gives a tie to the account that is signed in, and a missing save never wins", () => {
    expect(joinPlan(state(online(T1), online(T1)), NOW)[0]?.side).toBe("mine");
    expect(joinPlan(state(null, online(T1)), NOW)[0]).toMatchObject({ side: "theirs", latest: true });
    expect(joinPlan(state(online(T1), null), NOW)[0]).toMatchObject({ side: "mine", latest: true });
    const none = joinPlan(state(null, null), NOW);
    expect(none.map((choice) => choice.latest)).toEqual([false, false]);
    expect(none[0]?.text).toContain("nothing online");
  });
});
