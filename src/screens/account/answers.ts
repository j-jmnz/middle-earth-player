// The account server's answers read into types (accounts/routes-session.ts, routes-account.ts). Every answer is checked here and nowhere else: one that is not what the server
// documents is `null`, and the caller turns it into a refusal.
import { postLink, type PostOutcome, type PostWhy } from "../../campaign/feats/share/post.ts";
import { isShortCode } from "../../campaign/online/protocol/short-code.ts";
import { asRecord, isProvider, parseProviders, parseSaveField, type Provider, type SaveFacts } from "./facts";

export type Grant =
  | { kind: "session"; token: string; expiresAt: number; label: string; provider: Provider; providers: Provider[] }
  | { kind: "linked"; label: string; provider: Provider; providers: Provider[] }
  | { kind: "conflict"; ticket: string; expiresAt: number; label: string; provider: Provider; providers: Provider[]; mine: SaveFacts | null; other: SaveFacts | null };

const text = (value: unknown): string | null => (typeof value === "string" && value.length > 0 && value.length <= 2000 ? value : null);
const when = (value: unknown): number | null => (typeof value === "number" && Number.isFinite(value) && value > 0 ? value : null);

/** The answer of `POST /session`. */
export function parseGrant(body: unknown): Grant | null {
  const row = asRecord(body);
  if (!row) return null;
  const label = text(row["label"]);
  const provider = row["provider"];
  const providers = parseProviders(row["providers"]);
  if (label === null || !isProvider(provider) || !providers) return null;
  if (row["kind"] === "linked") return { kind: "linked", label, provider, providers };
  if (row["kind"] === "session") {
    const token = text(row["token"]);
    const expiresAt = when(row["expiresAt"]);
    return token !== null && expiresAt !== null ? { kind: "session", token, expiresAt, label, provider, providers } : null;
  }
  if (row["kind"] === "conflict") {
    const ticket = text(row["ticket"]);
    const expiresAt = when(row["expiresAt"]);
    const [mine, other] = [parseSaveField({ save: row["mine"] }), parseSaveField({ save: row["other"] })];
    return ticket !== null && expiresAt !== null && mine !== undefined && other !== undefined ? { kind: "conflict", ticket, expiresAt, label, provider, providers, mine, other } : null;
  }
  return null;
}

/** The answer of `GET /session`. */
export function parseWho(body: unknown): { providers: Provider[]; expiresAt: number } | null {
  const row = asRecord(body);
  const providers = parseProviders(row?.["providers"]);
  const expiresAt = when(row?.["expiresAt"]);
  return providers && expiresAt !== null ? { providers, expiresAt } : null;
}

/** The answer of `POST /session/link`. */
export function parseLink(body: unknown): { code: string; expiresAt: number } | null {
  const row = asRecord(body);
  const code = text(row?.["code"]);
  const expiresAt = when(row?.["expiresAt"]);
  return code !== null && expiresAt !== null ? { code, expiresAt } : null;
}

/** The answer of `POST /account/join`. */
export function parseJoined(body: unknown): { providers: Provider[]; save: SaveFacts | null } | null {
  const row = asRecord(body);
  const providers = parseProviders(row?.["providers"]);
  const save = parseSaveField(body);
  return providers && save !== undefined ? { providers, save } : null;
}

/** The facts a file's headers carry (`GET /save/file`, `GET /save/previous`): only the revision and the time of the change are read, the rest the answer of `GET /save` holds. */
export function parseFileHeaders(headers: { get(name: string): string | null }): { revision: string; changedAt: number } | null {
  const revision = headers.get("x-revision");
  const changedAt = Number(headers.get("x-changed-at"));
  return revision && revision.length <= 100 && Number.isInteger(changedAt) && changedAt >= 0 ? { revision, changedAt } : null;
}

/** A server reason of `POST` or `DELETE /feats/post` (accounts/routes-post.ts, `Reason`) as the app's own: the ones the app words alone, and `outdated` for an id the server does not know. */
const POST_WHY: Readonly<Record<string, PostWhy>> = {
  "not-signed-in": "not-signed-in",
  "no-discord": "no-discord",
  "not-member": "not-member",
  "rate-limited": "rate-limited",
  "channel-unset": "channel-unset",
  "unknown-id": "outdated",
  "bad-request": "outdated",
  unavailable: "unavailable",
};

/** The answer of `POST` or `DELETE /feats/post`: `posted`, `replaced`, `removed` or `refused` with its reason. A refusal's reason that is not one the app knows reads as `unavailable`, so the player is told to try again. */
export function parsePostAnswer(body: unknown, retryAfter: number | null): PostOutcome | null {
  const row = asRecord(body);
  const result = row?.["result"];
  const post = asRecord(row?.["post"]);
  if (result === "posted" || result === "replaced") return post ? { kind: "posted", replaced: result === "replaced", url: postLink(post["url"]) } : null;
  if (result === "removed") return { kind: "removed" };
  if (result !== "refused") return null;
  const reason = row?.["reason"];
  const why = (typeof reason === "string" ? POST_WHY[reason] : undefined) ?? "unavailable";
  return retryAfter !== null && retryAfter > 0 && why === "rate-limited" ? { kind: "refused", why, retryAfter } : { kind: "refused", why };
}

/** The ids of `GET /feats/posts`, or null for an answer that is not `{ posts: [{ id, postedAt }] }`. */
export function parsePosts(body: unknown): string[] | null {
  const list = asRecord(body)?.["posts"];
  if (!Array.isArray(list) || list.length > 2000) return null;
  const ids: string[] = [];
  for (const item of list as unknown[]) {
    const id = asRecord(item)?.["id"];
    if (typeof id !== "string" || id.length === 0 || id.length > 200) return null;
    ids.push(id);
  }
  return ids;
}

/** The public side of an account (accounts/routes-profile.ts): the id other players see, the display name (null before one is picked) and when the name may change again (null when it may now). */
export type Profile = { publicId: string; displayName: string | null; nextChangeAt: number | null };

const PUBLIC_ID = /^[A-Za-z0-9_-]{22}$/;
const ROOM_CODE = /^[A-Za-z0-9_-]{22}$/;

/** The answer of `GET /profile` and `PUT /profile/name`. */
export function parseProfile(body: unknown): Profile | null {
  const row = asRecord(body);
  const publicId = row?.["publicId"];
  const name = row?.["displayName"];
  const next = row?.["nextChangeAt"];
  if (typeof publicId !== "string" || !PUBLIC_ID.test(publicId)) return null;
  if (name !== null && (typeof name !== "string" || name.length === 0 || name.length > 100)) return null;
  if (next !== null && (typeof next !== "number" || !Number.isFinite(next))) return null;
  return { publicId, displayName: name, nextChangeAt: next };
}

/** A ticket for one socket of the room server: random, used once, valid until `expiresAt`. */
export type Ticket = { ticket: string; expiresAt: number };

/** The answer of `POST /rooms/ticket`. */
export function parseTicket(body: unknown): Ticket | null {
  const row = asRecord(body);
  const ticket = text(row?.["ticket"]);
  const expiresAt = when(row?.["expiresAt"]);
  return ticket !== null && ticket.length <= 200 && expiresAt !== null ? { ticket, expiresAt } : null;
}

/** `POST /rooms/resolve`: the long code of the open table a short code names. */
export function parseResolved(body: unknown): string | null {
  const room = asRecord(body)?.["room"];
  return typeof room === "string" && ROOM_CODE.test(room) ? room : null;
}

export type TableState = "open" | "full" | "playing" | "closed";

/** One table of `GET /rooms`: where the player sits, the state the room server wrote, and the other seat's public id and name. */
export type TableRow = {
  code: string;
  state: TableState;
  isPublic: boolean;
  scenarioId: string;
  difficulty: string | null;
  hostConnected: boolean;
  updatedAt: number;
  mySeat: 0 | 1;
  other: { seat: 0 | 1; publicId: string; displayName: string | null } | null;
  /** The table's short code while the player hosts it and it is open (a seat free), else null. */
  shortCode: string | null;
};

const seatOf = (value: unknown): 0 | 1 | null => (value === 0 || value === 1 ? value : null);

function parseTable(value: unknown): TableRow | null {
  const row = asRecord(value);
  if (!row) return null;
  const { code, state, isPublic, scenarioId, difficulty, hostConnected, updatedAt } = row;
  const mySeat = seatOf(row["mySeat"]);
  if (typeof code !== "string" || !ROOM_CODE.test(code) || mySeat === null) return null;
  if (state !== "open" && state !== "full" && state !== "playing" && state !== "closed") return null;
  if (typeof isPublic !== "boolean" || typeof hostConnected !== "boolean" || typeof updatedAt !== "number") return null;
  if (typeof scenarioId !== "string" || scenarioId.length === 0 || scenarioId.length > 64) return null;
  if (difficulty !== null && (typeof difficulty !== "string" || difficulty.length > 24)) return null;
  const otherRow = row["other"] === null ? null : asRecord(row["other"]);
  let other: TableRow["other"] = null;
  if (row["other"] !== null) {
    const seat = seatOf(otherRow?.["seat"]);
    const publicId = otherRow?.["publicId"];
    const displayName = otherRow?.["displayName"];
    if (seat === null || typeof publicId !== "string" || !PUBLIC_ID.test(publicId) || (displayName !== null && typeof displayName !== "string")) return null;
    other = { seat, publicId, displayName };
  }
  const shortCode = isShortCode(row["shortCode"]) ? row["shortCode"] : null;
  return { code, state, isPublic, scenarioId, difficulty, hostConnected, updatedAt, mySeat, other, shortCode };
}

/** The answer of `GET /rooms`: the tables the player sits at that are not closed, newest first. */
export function parseTables(body: unknown): TableRow[] | null {
  const list = asRecord(body)?.["rooms"];
  if (!Array.isArray(list) || list.length > 100) return null;
  const rows: TableRow[] = [];
  for (const item of list as unknown[]) {
    const row = parseTable(item);
    if (!row) return null;
    rows.push(row);
  }
  return rows;
}
