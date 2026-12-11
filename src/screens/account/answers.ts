// The account server's answers read into types (accounts/routes-session.ts, routes-account.ts). Every answer is checked here and nowhere else: one that is not what the server
// documents is `null`, and the caller turns it into a refusal.
import { postLink, type PostOutcome, type PostWhy } from "../../campaign/feats/share/post.ts";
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
