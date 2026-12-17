// Takes the place an update restarted the app from (src/screens/update/resume.ts) once the navigation is ready, and goes there: the table or the invite link the player was at.
// Renders nothing. A place is taken once, so a later start never repeats it.
import { useRootNavigationState, useRouter } from "expo-router";
import { useEffect } from "react";

import { useDatabases } from "../data/databases";
import { takeReturn } from "./resume";

export function UpdateReturn() {
  const { user } = useDatabases();
  const router = useRouter();
  const ready = useRootNavigationState()?.key != null;
  useEffect(() => {
    if (!ready) return;
    const path = takeReturn(user, Date.now());
    if (path !== null) router.push(path as `/online/${string}`);
  }, [ready, user, router]);
  return null;
}
