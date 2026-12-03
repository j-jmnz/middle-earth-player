// The web app smoke's network tracking (webapp-smoke-offline.ts): the decision on a failed request, and the order in which the tracker's flag moves.
import type { BrowserContext, Request } from "playwright";
import { describe, expect, it } from "vitest";

import { expectedFailure, offlineDuring, trackOffline, type Stamp } from "./webapp-smoke-offline.ts";

const online: Stamp = { offline: false, switchedOff: 0 };
const off: Stamp = { offline: true, switchedOff: 1 };
const backOnline: Stamp = { offline: false, switchedOff: 1 };

describe("offlineDuring", () => {
  it("is false for a request that began and failed online with no switch between", () => {
    expect(offlineDuring(online, online)).toBe(false);
    expect(offlineDuring(backOnline, backOnline)).toBe(false);
  });

  it("is true when the request began offline, even if the network is back when it fails", () => {
    expect(offlineDuring(off, backOnline)).toBe(true);
  });

  it("is true when the network was switched off while the request lived", () => {
    expect(offlineDuring(online, backOnline)).toBe(true);
    expect(offlineDuring(online, off)).toBe(true);
  });
});

describe("expectedFailure", () => {
  const file = { scan: false, largeFile: true };

  it("expects a large file whose request was offline when it began, though the failure is reported online", () => {
    expect(expectedFailure({ ...file, start: off, now: backOnline })).toBe(true);
  });

  it("does not expect a large file that failed with the network on the whole time", () => {
    expect(expectedFailure({ ...file, start: backOnline, now: backOnline })).toBe(false);
  });

  it("does not expect a shell file, offline or not", () => {
    expect(expectedFailure({ scan: false, largeFile: false, start: off, now: off })).toBe(false);
    expect(expectedFailure({ scan: false, largeFile: false, start: off, now: backOnline })).toBe(false);
  });

  it("expects a card picture the device does not hold at any time", () => {
    expect(expectedFailure({ scan: true, largeFile: true, start: online, now: online })).toBe(true);
  });
});

// A context whose setOffline resolves on demand, as the real one does a moment after the page has been told.
function fakeContext(): { context: BrowserContext; settle: () => void; calls: boolean[] } {
  const calls: boolean[] = [];
  let release: () => void = () => undefined;
  const context = {
    setOffline: (value: boolean) => {
      calls.push(value);
      return new Promise<void>((resolve) => {
        release = resolve;
      });
    },
  } as unknown as BrowserContext;
  return { context, settle: () => release(), calls };
}

describe("trackOffline", () => {
  it("keeps the flag on until the call that turns the network back on has resolved", async () => {
    const { context, settle, calls } = fakeContext();
    const tracker = trackOffline(context);
    const going = context.setOffline(true);
    expect(tracker.offline()).toBe(true);
    settle();
    await going;
    const coming = context.setOffline(false);
    expect(tracker.offline()).toBe(true);
    settle();
    await coming;
    expect(tracker.offline()).toBe(false);
    expect(calls).toEqual([true, false]);
  });

  it("calls a request that began offline offline after the network came back, and one that began online not", async () => {
    const { context, settle } = fakeContext();
    const tracker = trackOffline(context);
    const early = {} as Request;
    const late = {} as Request;
    tracker.started(early);
    const going = context.setOffline(true);
    settle();
    await going;
    const during = {} as Request;
    tracker.started(during);
    const coming = context.setOffline(false);
    settle();
    await coming;
    tracker.started(late);
    expect(tracker.wasOffline(during)).toBe(true);
    // The request that began online when the network was switched off lived through an offline period.
    expect(tracker.wasOffline(early)).toBe(true);
    expect(tracker.wasOffline(late)).toBe(false);
  });

  it("judges a request it never saw start by the network now", async () => {
    const { context, settle } = fakeContext();
    const tracker = trackOffline(context);
    expect(tracker.wasOffline({} as Request)).toBe(false);
    const going = context.setOffline(true);
    settle();
    await going;
    expect(tracker.wasOffline({} as Request)).toBe(true);
  });
});
