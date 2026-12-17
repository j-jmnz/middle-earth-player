// The invite link of a table (docs/architecture.md, Online session; docs/plans/online-multiplayer.md, 9): an address of the web app that holds the room's code, `<origin>/online/<code>`. The web route of that address is the waiting
// room, so a guest with no app plays in the browser. The Join with a link control takes a pasted link or the bare code. Pure.
import { parseShortCode, RoomCodeSchema } from "./protocol/index.ts";

/** The address a guest opens: the web app's origin (no trailing slash) and the room's code. */
export const inviteLink = (origin: string, code: string): string => `${origin.replace(/\/+$/, "")}/online/${code}`;

/** The app's own scheme (`app.json`, `scheme`). The sign-in's return uses it too (`accounts/env.ts`). */
export const APP_SCHEME = "middleearthplayer://";

/** The address that opens the app on a table: the scheme and the same `online/<code>` route the web link has. iOS has no app link (the build is unsigned), so the invite page's Open in the app button uses this. */
export const inviteAppLink = (code: string): string => `${APP_SCHEME}online/${code}`;

/** The room code in a pasted text: an invite link of any origin (or the app's own scheme), or the bare code. Anything else is null. A code is checked for its shape only; the room says whether it exists. */
export function codeOfInvite(text: string): string | null {
  const trimmed = text.trim();
  if (trimmed.length === 0 || trimmed.length > 300) return null;
  const bare = RoomCodeSchema.safeParse(trimmed);
  if (bare.success) return bare.data;
  const found = /^(?:[a-z][a-z0-9+.-]*:\/\/[^/?#\s]*)?\/?online\/([A-Za-z0-9_-]+)\/?(?:[?#]\S*)?$/i.exec(trimmed);
  const parsed = RoomCodeSchema.safeParse(found?.[1]);
  return parsed.success ? parsed.data : null;
}

/** What Join with a code was given: a room's long code (from a link or typed whole) or a table's short code. Anything else is null. A short code only says which room once the account server resolves it. */
export type JoinTarget = { kind: "room"; code: string } | { kind: "short"; code: string };

export function joinTargetOf(text: string): JoinTarget | null {
  const room = codeOfInvite(text);
  if (room !== null) return { kind: "room", code: room };
  const short = text.length > 40 ? null : parseShortCode(text);
  return short === null ? null : { kind: "short", code: short };
}
