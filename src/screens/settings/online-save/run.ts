// What the Online save group's controls do, as plain async functions over an `AccountIo` (a component body holds no try/catch; docs/architecture.md, Accounts). Each returns the sentence to show
// and what the group now reads: the session store holds who is signed in, and `viewOf` reads the online save once and compares it with the device's saves. Signed out, nothing here sends a
// request: the page opening only reads the device's own record.
import type { ExpoSQLiteDatabase } from "drizzle-orm/expo-sqlite";

import { readOnline } from "../../account/api";
import { typedClaim } from "../../account/claim";
import { readDeviceChange } from "../../account/device-change";
import type { Provider } from "../../account/facts";
import type { AccountIo } from "../../account/io";
import { isSignedIn } from "../../account/session";
import { autoUpload } from "../../account/auto";
import { webAppBuild } from "../../nav/webapp";
import { addProvider, cancelSignIn, deleteAccount, finishSignIn, join, loadSession, signIn, signOut } from "../../account/sign-in-run";
import { get, upload, type Answered } from "../../account/sync-run";
import { failed, readFailed, refusalText, type Say } from "../../account/words";
import { EMPTY_VIEW, latestOf, type OnlineView } from "./plan";

type Db = ExpoSQLiteDatabase;

/** What a control did: the sentence to show (null for none) and what the group reads now. */
export type Outcome = { say: Say | null; view: OnlineView };

/** What the group reads: nothing while signed out; signed in, the online save once and the comparison with the device. A refused session reads as nothing (the session store says it ended). */
export async function viewOf(user: Db, io: AccountIo): Promise<OnlineView> {
  const { auto, uploadedAt, marker } = await io.tokens.read();
  if (!isSignedIn(io.session.getState().state)) return { ...EMPTY_VIEW, auto, now: io.now() };
  const change = readDeviceChange(user, marker);
  const result = await readOnline(io);
  const now = io.now();
  if (!result.ok) {
    if (result.refusal.reason === "unauthorized") return { ...EMPTY_VIEW, auto, now };
    return { read: { kind: "failed", say: failed(readFailed(refusalText(result.refusal.reason, result.refusal.retryAfter))), change }, auto, uploadedAt, now };
  }
  const online = result.value.save;
  return { read: { kind: "ready", online, change, latest: latestOf(change, await io.tokens.read(), online) }, auto, uploadedAt, now };
}

async function settled(user: Db, io: AccountIo, say: Say | null): Promise<Outcome> {
  return { say, view: await viewOf(user, io) };
}

// A sign-in that waits, or a join that waits, is not read back from the device's record: the session store holds it until the player answers or cancels.
const waiting = (io: AccountIo): boolean => {
  const kind = io.session.getState().state.kind;
  return kind === "signing-in" || kind === "joining";
};

/** A read of the online save this recent stands when the page opens again: a page mounted afresh by the router, or shown again at once, asks the server nothing. */
export const FRESH_MS = 5000;

/** The page opens: the device's record is read into the session store (no request), and a signed-in player's online save is read once. `shown` is what the group reads now. */
export async function enterPage(user: Db, io: AccountIo, shown: OnlineView): Promise<Outcome> {
  if (!waiting(io)) await loadSession(io);
  const read = shown.read.kind === "ready" || shown.read.kind === "failed";
  if (read && isSignedIn(io.session.getState().state) && io.now() - shown.now < FRESH_MS) return { say: null, view: shown };
  // The web app has no reliable leave event, so its automatic upload also runs here, before the page reads the online save it is about to show (account/auto-mount.ts).
  if (webAppBuild()) await autoUpload(user, io);
  return settled(user, io, null);
}

/** The browser came back with a claim in the address. */
export async function takeClaim(user: Db, io: AccountIo, claim: string): Promise<Outcome> {
  return settled(user, io, await finishSignIn(io, claim));
}

/** The desktop's player typed the code the browser's page shows. */
export async function typedCode(user: Db, io: AccountIo, text: string): Promise<Outcome> {
  return settled(user, io, await finishSignIn(io, typedClaim(text)));
}

export async function startSignIn(user: Db, io: AccountIo, provider: Provider): Promise<Outcome> {
  return settled(user, io, await signIn(io, provider));
}

export async function startAdd(user: Db, io: AccountIo, provider: Provider): Promise<Outcome> {
  return settled(user, io, await addProvider(io, provider));
}

export async function cancel(user: Db, io: AccountIo): Promise<Outcome> {
  return settled(user, io, await cancelSignIn(io));
}

/** The player's answer to a join: which online save stays. */
export async function answerJoin(user: Db, io: AccountIo, ticket: string, keep: "mine" | "theirs"): Promise<Outcome> {
  return settled(user, io, await join(io, ticket, keep));
}

/** Uploads the device's saves. With an answer it replaces the online save the question showed (`seen`); an online save that moved since is a sentence and a fresh read. */
export async function uploadSaves(user: Db, io: AccountIo, replace?: Answered): Promise<Outcome> {
  const result = await upload(user, io, replace);
  return settled(user, io, result.say);
}

/** Gets the online save over the device's saves; only with the player's answer. The app starts again when it is done. */
export async function getSaves(user: Db, io: AccountIo, answered: Answered): Promise<Outcome> {
  const result = await get(user, io, answered);
  return settled(user, io, result.say);
}

/** Reads the online save again, with no change to anything. */
export async function checkAgain(user: Db, io: AccountIo): Promise<Outcome> {
  return settled(user, io, null);
}

/** The Upload automatically switch, kept on the device outside the backup. The automatic upload reads it (account/auto.ts). */
export async function setAuto(user: Db, io: AccountIo, on: boolean): Promise<Outcome> {
  await io.tokens.merge({ auto: on });
  return settled(user, io, null);
}

export async function leave(user: Db, io: AccountIo): Promise<Outcome> {
  return settled(user, io, await signOut(io));
}

export async function erase(user: Db, io: AccountIo): Promise<Outcome> {
  return settled(user, io, await deleteAccount(io));
}
