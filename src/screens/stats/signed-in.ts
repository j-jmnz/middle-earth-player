// Whether this device holds a session of the account server (src/screens/account/stored.ts): a signed-in player's games are read from the online save, so the device sends none, shows no sheet and sends the count
// signal from its first open. This is the one file of the statistics module that reads the account's record (scripts/checks/account-contained.test.ts lists it); it reads the token and when it ends and nothing else.
import { createStore } from "zustand/vanilla";

import { deviceTokenStore } from "../account/token-store";

/** Whether the stored account record holds a live session at `now`. */
export async function readSignedIn(now: number): Promise<boolean> {
  try {
    const stored = await deviceTokenStore.read();
    return stored.token !== null && (stored.expiresAt === null || stored.expiresAt > now);
  } catch {
    return false;
  }
}

export type SignInState = { known: boolean; signedIn: boolean };

/** What the sheet and the Statistics page read; `refreshSignIn` fills it. */
export const signInStore = createStore<SignInState>()(() => ({ known: false, signedIn: false }));

/** Reads the account record again and puts the answer in the store. */
export async function refreshSignIn(read: () => Promise<boolean> = () => readSignedIn(Date.now())): Promise<boolean> {
  const signedIn = await read();
  signInStore.setState({ known: true, signedIn });
  return signedIn;
}
