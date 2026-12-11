// The calls to the account server (docs/architecture.md, Accounts; accounts/ is the other half), each with a time limit that covers the answer's body as well as its start, and a size limit on
// that body, each returning a value or a refusal that words.ts turns into a sentence. A call that needs the session sends the token as `Authorization: Bearer`; a 401 to one ends the session here (the token is cleared and the page says so), so no caller forgets to.
// Every answer is read through answers.ts and facts.ts.
import type { PostOutcome, PostRequest } from "../../campaign/feats/share/post.ts";
import { parseFileHeaders, parseGrant, parseJoined, parseLink, parsePostAnswer, parsePosts, parseWho, type Grant } from "./answers";
import type { FeatRow, PrintedTick } from "../data/feat-merge";
import { asRecord, parseFeatRows, parseSaveField, type SaveFacts } from "./facts";
import { ACCOUNT_HOST } from "./host";
import type { AccountIo, AccountResponse } from "./io";
import { forgetLivePosts } from "./live-posts";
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

/** A call that carries JSON, and the longest a call that carries a whole file may take. A request that has not answered, body included, by then is dropped. */
export const JSON_TIMEOUT_MS = 15_000;
export const FILE_TIMEOUT_MS = 120_000;

/** The largest answer read: the server's answers in JSON are a few hundred bytes, and a file is at most the server's cap (accounts/limits.ts, MAX_SAVE_BYTES) of 32 MiB. A longer one is not read. */
export const JSON_MAX_BYTES = 64 * 1024;
export const FILE_MAX_BYTES = 33 * 1024 * 1024;

const KNOWN: ReadonlySet<string> = new Set<Reason>(["unauthorized", "not_ready", "rate_limited", "too_large", "not_a_backup", "conflict", "not_found", "unavailable", "bad_request", "forbidden"]);

const refused = (reason: Reason, more: Omit<Refusal, "reason"> = {}): { ok: false; refusal: Refusal } => ({ ok: false, refusal: { reason, ...more } });
const done = <T>(value: T): { ok: true; value: T } => ({ ok: true, value });

type Call = { method: string; route: string; token: string | null; json?: unknown; bytes?: Uint8Array; ms: number; maxBytes: number };

// The answer, or why there is none: a request that cannot be made or answered is `offline`, one that outlasts its limit `timeout`. The timer is the caller's and runs on until the body is read.
async function send(io: AccountIo, call: Call, signal: AbortSignal): Promise<AccountResponse | "offline"> {
  try {
    const headers: Record<string, string> = {};
    if (call.token) headers["authorization"] = `Bearer ${call.token}`;
    if (call.json !== undefined) headers["content-type"] = "application/json";
    const body = call.json !== undefined ? JSON.stringify(call.json) : call.bytes;
    return await io.fetch(`${ACCOUNT_HOST}${call.route}`, { method: call.method, headers, ...(body !== undefined ? { body } : {}), signal });
  } catch {
    return "offline";
  }
}

// Rejects when `signal` aborts, even if the platform's body read never ends.
function untilAborted<T>(work: Promise<T>, signal: AbortSignal): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    if (signal.aborted) return reject(new Error("The answer took too long"));
    signal.addEventListener("abort", () => reject(new Error("The answer took too long")), { once: true });
    work.then(resolve, reject);
  });
}

// A body read in pieces, stopped (and the rest cancelled) at the first piece that takes it past `maxBytes`, so a server that sends for ever holds no more than the limit in memory.
async function readStream(body: NonNullable<AccountResponse["body"]>, maxBytes: number): Promise<ArrayBuffer> {
  const reader = body.getReader();
  const chunks: Uint8Array[] = [];
  let total = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done || !value) break;
    total += value.byteLength;
    if (total > maxBytes) {
      await reader.cancel();
      throw new Error("The answer is too long");
    }
    chunks.push(value);
  }
  const out = new Uint8Array(total);
  let at = 0;
  for (const chunk of chunks) {
    out.set(chunk, at);
    at += chunk.byteLength;
  }
  return out.buffer;
}

/**
 * The answer with its body read once, within the time limit and at most `maxBytes` (a longer `content-length` is refused before a byte is read, and a body that turns out longer is dropped as soon as it passes the limit when the platform gives a stream), so a
 * broken server cannot hold a button or the device's memory.
 */
function bounded(response: AccountResponse, maxBytes: number, signal: AbortSignal): AccountResponse {
  let body: Promise<ArrayBuffer> | null = null;
  const bytes = (): Promise<ArrayBuffer> => {
    body ??= (async () => {
      const declared = Number(response.headers.get("content-length"));
      if (Number.isFinite(declared) && declared > maxBytes) throw new Error("The answer is too long");
      const buffer = await untilAborted(response.body ? readStream(response.body, maxBytes) : response.arrayBuffer(), signal);
      if (buffer.byteLength > maxBytes) throw new Error("The answer is too long");
      return buffer;
    })();
    return body;
  };
  return { status: response.status, headers: response.headers, arrayBuffer: bytes, json: async () => JSON.parse(new TextDecoder().decode(await bytes())) as unknown };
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
export const NO_SESSION: Partial<Stored> = { token: null, expiresAt: null, label: null, provider: null, providers: [], revision: null, marker: null, uploadedAt: null, featsAt: null, postsConfirmed: false };

/** The end of a session the server refused: the token, the label and the sync state go, and the page says it ended. */
export async function endSession(io: AccountIo): Promise<void> {
  forgetLivePosts();
  await io.tokens.merge(NO_SESSION);
  io.session.getState().set({ kind: "ended" });
}

type Options = Omit<Call, "token" | "ms" | "maxBytes"> & { signedIn: boolean; withToken?: boolean; ms?: number; ok?: readonly number[]; maxBytes?: number };

// One call: the answer read by `read`, or the refusal. `signedIn` calls send the stored token; none stored is `unauthorized` with nothing sent. `withToken` sends the stored token when there
// is one without needing it (a link grant is collected only by the session that asked for the link, accounts/routes-session.ts); a 401 to it ends nothing.
async function run<T>(io: AccountIo, call: Options, read: (response: AccountResponse) => Promise<T | null>): Promise<ApiResult<T>> {
  const token = call.signedIn || call.withToken === true ? (await io.tokens.read()).token : null;
  if (call.signedIn && !token) return refused("unauthorized");
  const controller = new AbortController();
  let timedOut = false;
  const timer = setTimeout(() => {
    timedOut = true;
    controller.abort();
  }, call.ms ?? JSON_TIMEOUT_MS);
  try {
    return await answered(io, call, token, controller.signal, read);
  } catch {
    return refused(timedOut ? "timeout" : "bad_answer");
  } finally {
    clearTimeout(timer);
  }
}

async function answered<T>(io: AccountIo, call: Options, token: string | null, signal: AbortSignal, read: (response: AccountResponse) => Promise<T | null>): Promise<ApiResult<T>> {
  const maxBytes = call.maxBytes ?? JSON_MAX_BYTES;
  const raw = await send(io, { ...call, token, ms: call.ms ?? JSON_TIMEOUT_MS, maxBytes }, signal);
  if (raw === "offline") return refused(signal.aborted ? "timeout" : "offline");
  const response = bounded(raw, maxBytes, signal);
  if (response.status === 401 && call.signedIn) {
    await endSession(io);
    return refused("unauthorized");
  }
  if (!(call.ok ?? [200]).includes(response.status)) return { ok: false, refusal: await refusalOf(response) };
  const value = await read(response);
  return value === null ? refused("bad_answer") : done(value);
}

const readJson = <T>(parse: (body: unknown) => T | null) => async (response: AccountResponse): Promise<T | null> => parse(await response.json());
const nothing = async (): Promise<true> => true;

/** `POST /session`: the result of a sign-in, from the verifier and the claim the browser was handed. `not_ready` is a wrong or missing claim, or a sign-in that has not finished. */
export const collectGrant = (io: AccountIo, verifier: string, claim: string): Promise<ApiResult<Grant>> => run(io, { method: "POST", route: "/session", signedIn: false, withToken: true, json: { verifier, claim } }, readJson(parseGrant));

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

/**
 * `POST /feats`: sends the device's feats and answers the account's, the union with the earlier date of each (accounts/routes-feats.ts). With `printed` the request also replaces the account's printed
 * achievements with that set; the answer's own `printed` is not read, since the device never takes the account's set.
 */
export const syncFeatRows = (io: AccountIo, rows: readonly FeatRow[], printed?: readonly PrintedTick[]): Promise<ApiResult<FeatRow[]>> =>
  run(io, { method: "POST", route: "/feats", signedIn: true, json: printed ? { feats: rows, printed } : { feats: rows } }, readJson(parseFeatRows));

// The answers of the post routes: a refusal is a 400, 403, 429 or 503 with `{ result: "refused", reason }` (accounts/routes-post.ts), which `parsePostAnswer` reads in place of the generic refusal. A 401 still ends the session (above).
const POST_STATUSES: readonly number[] = [200, 400, 403, 429, 503];
const retryAfterOf = (response: AccountResponse): number | null => {
  const seconds = Number(response.headers.get("retry-after"));
  return Number.isFinite(seconds) && seconds > 0 ? seconds : null;
};
const readPostAnswer = async (response: AccountResponse): Promise<PostOutcome | null> => parsePostAnswer(await response.json(), retryAfterOf(response));

/** `POST /feats/post`: the post of a feat or an achievement, by ids (campaign/feats/share/post.ts). */
export const postFeat = (io: AccountIo, request: PostRequest): Promise<ApiResult<PostOutcome>> => run(io, { method: "POST", route: "/feats/post", signedIn: true, json: request, ok: POST_STATUSES }, readPostAnswer);

/** `DELETE /feats/post?id=`: removes the post of an id (also answers `removed` when there is none). */
export const unpostFeat = (io: AccountIo, id: string): Promise<ApiResult<PostOutcome>> => run(io, { method: "DELETE", route: `/feats/post?id=${encodeURIComponent(id)}`, signedIn: true, ok: POST_STATUSES }, readPostAnswer);

/** `GET /feats/posts`: the ids of the account's live posts. */
export const livePostIds = (io: AccountIo): Promise<ApiResult<string[]>> => run(io, { method: "GET", route: "/feats/posts", signedIn: true }, readJson(parsePosts));

export type UploadQuery = { base: string | null; changedAt: number };

/** `PUT /save`: the file, naming the revision the device last synced with, or the one a question showed the player. A 409 is the refusal `conflict` with the online facts. */
export function putOnline(io: AccountIo, bytes: Uint8Array, query: UploadQuery): Promise<ApiResult<SaveFacts>> {
  const params = new URLSearchParams({ base: query.base ?? "none", changedAt: String(Math.round(query.changedAt)), client: io.client, appVersion: io.appVersion });
  return run(io, { method: "PUT", route: `/save?${params}`, signedIn: true, bytes, ms: FILE_TIMEOUT_MS }, async (response) => parseSaveField(await response.json()) ?? null);
}

export type Downloaded = { bytes: Uint8Array; revision: string; changedAt: number };

/** `GET /save/file` (the online save) or `GET /save/previous` (the safety copy): the file and the revision and time its headers carry. */
export const downloadOnline = (io: AccountIo, which: "file" | "previous" = "file"): Promise<ApiResult<Downloaded>> =>
  run(io, { method: "GET", route: `/save/${which}`, signedIn: true, ms: FILE_TIMEOUT_MS, maxBytes: FILE_MAX_BYTES }, async (response) => {
    const head = parseFileHeaders(response.headers);
    return head ? { bytes: new Uint8Array(await response.arrayBuffer()), ...head } : null;
  });
