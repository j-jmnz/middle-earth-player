// The account server's answers read into types (accounts/routes-session.ts, routes-account.ts). Every answer is checked here and nowhere else: one that is not what the server
// documents is `null`, and the caller turns it into a refusal.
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
