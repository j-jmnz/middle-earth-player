// Whether the phone is in Low Power Mode (iOS) or Battery Saver (Android): the fog holds still there (docs/design-system.md, Backdrops).
// One module store with one listener however many fogs read it, started by the first reader and removed with the last. A browser reports
// no such mode, so the web and the desktop read false and load nothing.
import * as Battery from "expo-battery";
import { useSyncExternalStore } from "react";
import { Platform } from "react-native";

let lowPower = false;
const listeners = new Set<() => void>();
let stop: (() => void) | null = null;

function set(next: boolean): void {
  if (next === lowPower) return;
  lowPower = next;
  for (const listener of [...listeners]) listener();
}

// A phone that cannot answer (a module missing from an older build) reads as not in the mode.
function start(): () => void {
  try {
    void Battery.isLowPowerModeEnabledAsync().then(set, () => undefined);
    const heard = Battery.addLowPowerModeListener((event) => set(event.lowPowerMode));
    return () => heard.remove();
  } catch {
    return () => undefined;
  }
}

function subscribe(listener: () => void): () => void {
  if (Platform.OS === "web") return () => undefined;
  if (listeners.size === 0) stop = start();
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
    if (listeners.size === 0) {
      stop?.();
      stop = null;
    }
  };
}

const current = (): boolean => lowPower;
const never = (): boolean => false;

/** Whether the phone saves power now. */
export function useLowPower(): boolean {
  return useSyncExternalStore(subscribe, current, never);
}
