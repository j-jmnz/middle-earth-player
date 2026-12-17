// The update state a screen draws (src/ui/update/state.ts has the rules): the running build's versions, the installer's store and the table's minimum read together.
import { useStore } from "zustand";

import { ENGINE_VERSION } from "../../campaign/replay";
import { PROTOCOL_VERSION } from "../../campaign/online/protocol";
import { installStore, type InstallState } from "../../ui/update/install";
import { updateState, type Build, type Minimum, type AppUpdateState } from "../../ui/update/state";

/** What this build plays. */
export const RUNNING_BUILD: Build = { engine: ENGINE_VERSION, protocol: PROTOCOL_VERSION };

/** The state for a table's minimum (null for Settings, which no table asks). Subscribed to each field, so a download's progress redraws nothing here. */
export function useUpdateState(minimum: Minimum | null): AppUpdateState {
  const update = useStore(installStore, (state) => state.update);
  const asked = useStore(installStore, (state) => state.asked);
  const inApp = useStore(installStore, (state) => state.inApp);
  return updateState({ running: RUNNING_BUILD, minimum, update, asked, inApp });
}

export function useInstallPhase(): InstallState["phase"] {
  return useStore(installStore, (state) => state.phase);
}

export function useInstallProgress(): number | null {
  return useStore(installStore, (state) => state.progress);
}
