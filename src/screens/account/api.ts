// The calls to the account server (docs/architecture.md, Accounts; accounts/ is the other half), each with a time limit, each returning a value or a refusal that words.ts turns into a
// sentence. A call that needs the session sends the token as `Authorization: Bearer`; a 401 to one ends the session here (the token is cleared and the page says so), so no caller forgets to.
// Every answer is read through answers.ts and facts.ts.
import { parseFileHeaders, parseGrant, parseJoined, parseLink, parseWho, type Grant } from "./answers";
import { asRecord, parseSaveField, type SaveFacts } from "./facts";
import { ACCOUNT_HOST } from "./host";
import type { AccountIo, AccountResponse } from "./io";
import type { Stored } from "./stored";

/** Why a call did not give its value. */
export type Reason =
  | "offline"
  | "timeout"
  | "unauthorized"
  | "not_ready"
  | "rate_limited"
  | "too_large"
  | "not_a_backup"
  | "conflict"
  | "not_found"
  | "unavailable"
  | "bad_request"
  | "forbidden"
  | "failed"
  | "bad_answer";

/** A refusal. `online` is the server's current facts for a conflict (null when it holds no save); `retryAfter` the seconds a rate limit asks to wait. */
export type Refusal = { reason: Reason; online?: SaveFacts | null; retryAfter?: number };
export type ApiResult<T> = { ok: true; value: T } | { ok: false; refusal: Refusal };

/** A call that carries JSON, and the longest a call that carries a whole file may take. A request that has not answered by then is dropped. */
export const JSON_TIMEOUT_MS = 15_000;
export const FILE_TIMEOUT_MS = 120_000;

const KNOWN: ReadonlySet<string> = new Set<Reason>(["unauthorized", "not_ready", "rate_limited", "too_large", "not_a_backup", "conflict", "not_found", "unavailable", "bad_request", "forbidden"]);

const refused = (reason: Reason, more: Omit<Refusal, "reason"> = {}): { ok: false; refusal: Refusal } => ({ ok: false, refusal: { reason, ...more } });
const done = <T>(value: T): { ok: true; value: T } => ({ ok: true, value });

type Call = { method: string; route: string; token: string | null; json?: unknown; bytes?: Uint8Array; ms: number };

// The answer, or why there is none: a request that cannot be made or answered is `offline`, one that outlasts its limit `timeout`.
async function send(io: AccountIo, call: Call): Promise<AccountResponse | "offline" | "timeout"> {
  const controller = new AbortController();
  let timedOut = false;
  const timer = setTimeout(() => {
    timedOut = true;
    controller.abort();
  }, call.ms);
  try {
    const headers: Record<string, string> = {};
    if (call.token) headers["authorization"] = `Bearer ${call.token}`;
    if (call.json !== undefined) headers["content-type"] = "application/json";
    const body = call.json !== undefined ? JSON.stringify(call.json) : call.bytes;
    return await io.fetch(`${ACCOUNT_HOST}${call.route}`, { method: call.method, headers, ...(body !== undefined ? { body } : {}), signal: controller.signal });
  } catch {
    return timedOut ? "timeout" : "offline";
  } finally {
    clearTimeout(timer);
  }
}

async function refusalOf(response: AccountResponse): Promise<Refusal> {
  let body: unknown = null;
  try {
    body = await response.json();
  } catch {
    // An answer with no JSON body (a proxy's page): the status alone says what happened.
  }
  const row = asRecord(body);
  const code = typeof row?.["error"] === "string" ? row["error"] : "";
  const reason: Reason = KNOWN.has(code) ? (code as Reason) : response.status === 401 ? "unauthorized" : response.status === 429 ? "rate_limited" : response.status === 404 ? "not_found" : "failed";
  const retry = Number(response.headers.get("retry-after"));
  const refusal: Refusal = { reason };
  if (reason === "conflict") refusal.online = parseSaveField(body) ?? null;
  if (reason === "rate_limited" && Number.isFinite(retry) && retry > 0) refusal.retryAfter = retry;
  return refusal;
}

/** What a record forgets when a session ends or a new one starts: the token, the label and the sync state (the revision, the change marker and the time of the last upload belong to one account's online save, so another account never reads them). The Upload automatically switch is the device's and stays. */
export const NO_SESSION: Partial<Stored> = { token: null, expiresAt: null, label: null, provider: null, providers: [], revision: null, marker: null, uploadedAt: null };

/** The end of a session the server refused: the token, the label and the sync state go, and the page says it ended. */
export async function endSession(io: AccountIo): Promise<void> {
  await io.tokens.merge(NO_SESSION);
  io.session.getState().set({ kind: "ended" });
}

// One call: the answer read by `read`, or the refusal. `signedIn` calls send the stored token; none stored is `unauthorized` with nothing sent.
async function run<T>(io: AccountIo, call: Omit<Call, "token" | "ms"> & { signedIn: boolean; ms?: number; ok?: readonly number[] }, read: (response: AccountResponse) => Promise<T | null>): Promise<ApiResult<T>> {
  const token = call.signedIn ? (await io.tokens.read()).token : null;
  if (call.signedIn && !token) return refused("unauthorized");
  const response = await send(io, { ...call, token, ms: call.ms ?? JSON_TIMEOUT_MS });
  if (response === "offline" || response === "timeout") return refused(response);
  if (response.status === 401 && call.signedIn) {
    await endSession(io);
    return refused("unauthorized");
  }
  if (!(call.ok ?? [200]).includes(response.status)) return { ok: false, refusal: await refusalOf(response) };
  try {
    const value = await read(response);
    return value === null ? refused("bad_answer") : done(value);
  } catch {
    return refused("bad_answer");
  }
}

const readJson = <T>(parse: (body: unknown) => T | null) => async (response: AccountResponse): Promise<T | null> => parse(await response.json());
const nothing = async (): Promise<true> => true;

/** `POST /session`: the result of a sign-in, from the verifier and the claim the browser was handed. `not_ready` is a wrong or missing claim, or a sign-in that has not finished. */
export const collectGrant = (io: AccountIo, verifier: string, claim: string): Promise<ApiResult<Grant>> => run(io, { method: "POST", route: "/session", signedIn: false, json: { verifier, claim } }, readJson(parseGrant));

/** `GET /session`: the providers of the signed-in account and when the session ends. */
export const whoAmI = (io: AccountIo) => run(io, { method: "GET", route: "/session", signedIn: true }, readJson(parseWho));

/** `POST /session/link`: the one-use code that adds a second provider to this account. */
export const makeLink = (io: AccountIo) => run(io, { method: "POST", route: "/session/link", signedIn: true }, readJson(parseLink));

/** `DELETE /session`: signs out on the server. */
export const endOnServer = (io: AccountIo) => run(io, { method: "DELETE", route: "/session", signedIn: true, ok: [204] }, nothing);

/** `POST /account/join`: which online save stays after a second provider met an account of its own. */
export const joinAccounts = (io: AccountIo, ticket: string, keep: "mine" | "theirs") => run(io, { method: "POST", route: "/account/join", signedIn: true, json: { ticket, keep } }, readJson(parseJoined));

/** `DELETE /account`: the account, its identities, its sessions and its online save. */
export const removeAccount = (io: AccountIo) => run(io, { method: "DELETE", route: "/account", signedIn: true, ok: [204] }, nothing);

/** `GET /save`: the facts of the online save, or null when there is none. */
export const readOnline = (io: AccountIo) => run(io, { method: "GET", route: "/save", signedIn: true }, async (response) => {
  const save = parseSaveField(await response.json());
  return save === undefined ? null : { save };
});

export type UploadQuery = { base: string | null; changedAt: number };

/** `PUT /save`: the file, naming the revision the device last synced with, or the one a question showed the player. A 409 is the refusal `conflict` with the online facts. */
export function putOnline(io: AccountIo, bytes: Uint8Array, query: UploadQuery): Promise<ApiResult<SaveFacts>> {
  const params = new URLSearchParams({ base: query.base ?? "none", changedAt: String(Math.round(query.changedAt)), client: io.client, appVersion: io.appVersion });
  return run(io, { method: "PUT", route: `/save?${params}`, signedIn: true, bytes, ms: FILE_TIMEOUT_MS }, async (response) => parseSaveField(await response.json()) ?? null);
}

export type Downloaded = { bytes: Uint8Array; revision: string; changedAt: number };

/** `GET /save/file` (the online save) or `GET /save/previous` (the safety copy): the file and the revision and time its headers carry. */
export const downloadOnline = (io: AccountIo, which: "file" | "previous" = "file"): Promise<ApiResult<Downloaded>> =>
  run(io, { method: "GET", route: `/save/${which}`, signedIn: true, ms: FILE_TIMEOUT_MS }, async (response) => {
    const head = parseFileHeaders(response.headers);
    return head ? { bytes: new Uint8Array(await response.arrayBuffer()), ...head } : null;
  });
