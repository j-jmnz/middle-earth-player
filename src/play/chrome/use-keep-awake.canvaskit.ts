// The table's screen lock on the web and the desktop (use-keep-awake.ts is the phone's, unchanged; metro.config.js serves this file in its place on the web platform only). The desktop and the
// browser dev build keep the phone's way (expo-keep-awake, which holds one Screen Wake Lock and never takes it again). The web app's build holds the lock itself and takes it again whenever the page is
// shown, since a browser lets go of it when the page is hidden (src/ui/web/wake-lock.ts).
import { useEffect } from "react";
import { useStore } from "zustand";

import { tableSettings } from "../../ui/table-settings.ts";
import { browserLockHost, holdWakeLock } from "../../ui/web/wake-lock.ts";
import { holdAwake as holdPhoneAwake } from "./use-keep-awake";

/** Takes the lock; the returned function releases it, even if the request has not settled yet. */
export function holdAwake(): () => void {
  return process.env.EXPO_PUBLIC_WEBAPP === "1" ? holdWakeLock(browserLockHost()) : holdPhoneAwake();
}

export function useKeepAwake(): void {
  const keepAwake = useStore(tableSettings, (state) => state.settings.keepAwake);
  useEffect(() => (keepAwake ? holdAwake() : undefined), [keepAwake]);
}
