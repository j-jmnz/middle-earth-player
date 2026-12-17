// The steps before a table opens, as plain async functions over an `AccountIo` (docs/architecture.md, Online session, The screens; the way sign-in-run.ts runs): whether the player is signed in and has a display name,
// and the display name's save. Each returns what the screen does next. Nothing here runs while online play is not live.
import { putName, readProfile } from "../account/api";
import { onlinePlayLive } from "../account/host";
import type { AccountIo } from "../account/io";
import { refusalText } from "../account/words";
import { nameWords } from "./words";

/** What the player must do before a table opens: nothing (`ready`), sign in, pick a display name, or read why the account server did not answer. */
export type Standing = { kind: "ready"; publicId: string; name: string } | { kind: "sign-in" } | { kind: "name" } | { kind: "say"; text: string };

/** The player's standing with the account server: one `GET /profile`. A session the server refuses ends here (api.ts). */
export async function standingOf(io: AccountIo, live?: boolean): Promise<Standing> {
  if (!onlinePlayLive(live)) return { kind: "say", text: "Online play is not available yet." };
  const profile = await readProfile(io);
  if (!profile.ok) return profile.refusal.reason === "unauthorized" ? { kind: "sign-in" } : { kind: "say", text: refusalText(profile.refusal.reason, profile.refusal.retryAfter) };
  return profile.value.displayName === null ? { kind: "name" } : { kind: "ready", publicId: profile.value.publicId, name: profile.value.displayName };
}

/** Saves the display name the player typed: `ok`, or the sentence that says which rule it broke or why the server refused. */
export async function saveName(io: AccountIo, name: string, live?: boolean): Promise<{ ok: true } | { ok: false; text: string }> {
  if (!onlinePlayLive(live)) return { ok: false, text: "Online play is not available yet." };
  const saved = await putName(io, name.trim());
  return saved.ok ? { ok: true } : { ok: false, text: nameWords(saved.refusal) };
}
