// What the update server answers (docs/architecture.md, Updates for installed apps; docs/releasing.md, Updates for installed apps). Pure over a `Store` (an R2 bucket in the Worker, a map in a test).
// The server holds no secret and signs nothing: the release workflow signs each manifest with the release key (scripts/updates/build.ts) and uploads the signed bytes; this reads them back.
//   GET /manifest                   the Expo Updates protocol, version 1: the phone's manifest for the runtime and platform the headers name, or the directive that says there is none.
//   GET /assets/<sha256>            one file of a phone update, by its hash.
//   GET /desktop/latest.json        the newest desktop export's manifest; /desktop/latest.sig its Ed25519 signature; /desktop/files/<sha256> one file.
// Nothing else is answered, no request is logged, and no answer sets a cookie or reads an identifier: the phone's request carries the runtime version, the platform and the id of the running update only.

export type Stored = { body: Uint8Array; type: string | null };
export type Store = { get: (key: string) => Promise<Stored | null> };

export type Ask = { method: string; path: string; header: (name: string) => string | null };

export type Answer = { status: number; headers: Record<string, string>; body: Uint8Array | null };

const SHA256 = /^[0-9a-f]{64}$/;
// A runtime version is the project's fingerprint (app.config.js): letters, digits and a few separators, bounded.
const RUNTIME = /^[A-Za-z0-9._-]{1,64}$/;
const PLATFORMS: readonly string[] = ["ios", "android"];
const IMMUTABLE = "public, max-age=31536000, immutable";
const NEVER = "private, max-age=0";
const text = new TextEncoder();

const plain = (status: number, message: string): Answer => ({ status, headers: { "content-type": "text/plain; charset=utf-8", "cache-control": NEVER }, body: text.encode(message) });

/** The key of a phone manifest in the bucket. */
export const manifestKey = (runtime: string, platform: string): string => `phone/${runtime}/${platform}/manifest.json`;
export const signatureKey = (runtime: string, platform: string): string => `phone/${runtime}/${platform}/manifest.sig`;
/** The directive that says no update, and its signature: the same for every runtime. */
export const DIRECTIVE_KEY = "phone/directive-none.json";
export const DIRECTIVE_SIGNATURE_KEY = "phone/directive-none.sig";

const bytesOf = (value: Stored): string => new TextDecoder().decode(value.body);

/** One part of the protocol's multipart/mixed answer. */
function part(name: string, body: string, signature: string | null, boundary: string): string {
  const sig = signature === null ? "" : `expo-signature: ${signature}\r\n`;
  return `--${boundary}\r\ncontent-disposition: form-data; name="${name}"\r\ncontent-type: application/json; charset=utf-8\r\n${sig}\r\n${body}\r\n`;
}

/** The multipart answer with one part. `signature` is the header value (`sig="...", keyid="main"`), or null when the client did not ask for a signature. */
export function multipart(name: "manifest" | "directive", body: string, signature: string | null, boundary: string): Answer {
  return {
    status: 200,
    headers: {
      "content-type": `multipart/mixed; boundary=${boundary}`,
      "expo-protocol-version": "1",
      "expo-sfv-version": "0",
      "cache-control": NEVER,
    },
    body: text.encode(`${part(name, body, signature, boundary)}--${boundary}--\r\n`),
  };
}

const header = (signature: Stored | null): string | null => (signature === null ? null : `sig="${bytesOf(signature).trim()}", keyid="main"`);

async function phoneManifest(ask: Ask, store: Store, boundary: string): Promise<Answer> {
  const platform = ask.header("expo-platform") ?? "";
  const runtime = ask.header("expo-runtime-version") ?? "";
  if (!PLATFORMS.includes(platform) || !RUNTIME.test(runtime)) return plain(400, "Unsupported request");
  const wantsSignature = (ask.header("expo-expect-signature") ?? "") !== "";
  const manifest = await store.get(manifestKey(runtime, platform));
  const none = async (): Promise<Answer> => {
    const directive = await store.get(DIRECTIVE_KEY);
    if (directive === null) return { status: 204, headers: { "expo-protocol-version": "1", "expo-sfv-version": "0", "cache-control": NEVER }, body: null };
    return multipart("directive", bytesOf(directive), wantsSignature ? header(await store.get(DIRECTIVE_SIGNATURE_KEY)) : null, boundary);
  };
  if (manifest === null) return none();
  let id: unknown;
  try {
    id = (JSON.parse(bytesOf(manifest)) as { id?: unknown }).id;
  } catch {
    return plain(500, "The update is not readable");
  }
  // The running update is the newest: nothing to send.
  if (typeof id === "string" && id === ask.header("expo-current-update-id")) return none();
  const signature = wantsSignature ? header(await store.get(signatureKey(runtime, platform))) : null;
  // A client that expects a signature gets none we cannot give: better no answer than an unsigned one it would refuse.
  if (wantsSignature && signature === null) return plain(500, "The update is not signed");
  return multipart("manifest", bytesOf(manifest), signature, boundary);
}

async function file(store: Store, key: string, type: string, long: boolean): Promise<Answer> {
  const found = await store.get(key);
  if (found === null) return plain(404, "Not found");
  return { status: 200, headers: { "content-type": found.type ?? type, "cache-control": long ? IMMUTABLE : NEVER, "x-content-type-options": "nosniff" }, body: found.body };
}

/** The answer to one request. `boundary` is the multipart boundary (a random one in the Worker). */
export async function answer(ask: Ask, store: Store, boundary: string): Promise<Answer> {
  if (ask.method !== "GET" && ask.method !== "HEAD") return { ...plain(405, "Method not allowed"), headers: { allow: "GET, HEAD", "cache-control": NEVER } };
  const { path } = ask;
  if (path === "/manifest") return phoneManifest(ask, store, boundary);
  if (path === "/desktop/latest.json") return file(store, "desktop/latest.json", "application/json; charset=utf-8", false);
  if (path === "/desktop/latest.sig") return file(store, "desktop/latest.sig", "text/plain; charset=utf-8", false);
  const asset = /^\/assets\/([0-9a-f]{64})$/.exec(path);
  if (asset?.[1] !== undefined && SHA256.test(asset[1])) return file(store, `phone/assets/${asset[1]}`, "application/octet-stream", true);
  const desktop = /^\/desktop\/files\/([0-9a-f]{64})$/.exec(path);
  if (desktop?.[1] !== undefined) return file(store, `desktop/files/${desktop[1]}`, "application/octet-stream", true);
  return plain(404, "Not found");
}
