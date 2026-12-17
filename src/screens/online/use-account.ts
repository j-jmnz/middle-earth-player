// The online screens' view of the account (docs/architecture.md, Online session, The screens): the device's io, made when a screen first asks for it, and whether a player is signed in. The session store is read from the record on the
// device once when a screen mounts; nothing is sent. Used only where online play is live.
import { useEffect, useState } from "react";

import { deviceIo } from "../account/device-io";
import type { AccountIo } from "../account/io";
import { sessionStore, useSession, type SessionState } from "../account/session";
import { loadSession } from "../account/sign-in-run";

/** The device's io and the sign-in's state. `state.kind` is `signed-in` when a player can open or join a table. */
export function useOnlineAccount(): { io: AccountIo; state: SessionState } {
  const [io] = useState(deviceIo);
  const state = useSession((current) => current);
  useEffect(() => {
    // A session store that already holds a state (the Saves page ran, or a sign-in is waiting) is left as it is.
    if (sessionStore.getState().state.kind === "signed-out") void loadSession(io);
  }, [io]);
  return { io, state };
}
