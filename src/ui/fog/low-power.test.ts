// The fog's Low Power store: one expo-battery listener however many fogs read it, started by the first reader and removed with the last.
import { beforeEach, describe, expect, it, vi } from "vitest";

import { useLowPower } from "./low-power.ts";

const phone = vi.hoisted(() => ({ os: "ios", mode: false, listeners: [] as ((event: { lowPowerMode: boolean }) => void)[], removed: 0 }));

vi.mock("react-native", () => ({ Platform: { get OS() { return phone.os; } } }));
vi.mock("expo-battery", () => ({
  isLowPowerModeEnabledAsync: () => Promise.resolve(phone.mode),
  addLowPowerModeListener: (listener: (event: { lowPowerMode: boolean }) => void) => {
    phone.listeners.push(listener);
    return { remove: () => { phone.removed += 1; phone.listeners.splice(phone.listeners.indexOf(listener), 1); } };
  },
}));
const store = vi.hoisted(() => ({ subscribe: null as null | ((listener: () => void) => () => void), read: null as null | (() => boolean) }));
vi.mock("react", () => ({
  useSyncExternalStore: (subscribe: (listener: () => void) => () => void, read: () => boolean) => {
    store.subscribe = subscribe;
    store.read = read;
    return read();
  },
}));

describe("the fog's Low Power store", () => {
  beforeEach(() => {
    phone.os = "ios";
    phone.mode = false;
    phone.removed = 0;
    useLowPower();
  });

  it("listens once for every reader, tells them of a change and stops with the last", async () => {
    let told = 0;
    const first = store.subscribe?.(() => told++);
    const second = store.subscribe?.(() => told++);
    expect(phone.listeners).toHaveLength(1);
    phone.listeners[0]?.({ lowPowerMode: true });
    expect(store.read?.()).toBe(true);
    expect(told).toBe(2);
    phone.listeners[0]?.({ lowPowerMode: true });
    expect(told).toBe(2);
    first?.();
    expect(phone.removed).toBe(0);
    phone.listeners[0]?.({ lowPowerMode: false });
    second?.();
    expect(phone.removed).toBe(1);
    expect(phone.listeners).toHaveLength(0);
  });

  it("reads the phone's mode when the first reader comes", async () => {
    phone.mode = true;
    const stop = store.subscribe?.(() => undefined);
    await Promise.resolve();
    expect(store.read?.()).toBe(true);
    phone.listeners[0]?.({ lowPowerMode: false });
    stop?.();
  });

  it("asks a browser nothing", () => {
    phone.os = "web";
    const stop = store.subscribe?.(() => undefined);
    expect(phone.listeners).toHaveLength(0);
    stop?.();
  });
});
