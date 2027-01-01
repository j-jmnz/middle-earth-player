// The order of `pnpm webapp language push` (language.ts): list the bucket, check each manifest the run would write, check that every listed file is here or there, then the dry run or the push. It takes
// its reads and writes as arguments, so language-run.test.ts runs it against a fake bucket. The guard: a manifest is not written over when a row of it would be lost (`dropRows` says rows go on
// purpose), when it cannot be read or is damaged (`replaceDamaged`, after a full preparation), when it is not the one a partial preparation was made from, or when it changed while the files were stored.
import type { PreparedFile } from "../../src/screens/images/language/files.ts";
import type { LanguageCode } from "../../webapp/language.ts";
import type { PreparedFrom } from "../build/pack-language-partial.ts";
import { bytes } from "../log.ts";
import { DamagedManifestError, languagePlan, lostRows, manifestHash, manifestKey, pushes, pushLanguages, rowCounts, unprepared, unpreparedMessage, type LanguagePush } from "./language-push.ts";

/** The target bucket as the run reads and writes it; `list` and `read` are null without the Cloudflare variables (a dry run only). */
export type BucketIo = {
  list: (() => Promise<ReadonlySet<string>>) | null;
  read: ((code: LanguageCode) => Promise<PreparedFile[] | null>) | null;
  /** Whether the prepared folder has a file under a SHA-256. */
  held: (code: LanguageCode, sha256: string) => boolean;
  put: (push: LanguagePush) => void;
  putManifest: (code: LanguageCode, body: string) => void;
};

export type RunOptions = {
  rows: Record<LanguageCode, readonly PreparedFile[]>;
  bucket: string;
  dryRun: boolean;
  dropRows: boolean;
  replaceDamaged: boolean;
  /** What a partial preparation says its lists were made from (scripts/build/pack-language.ts, `PARTIAL_FILE`), else null. */
  preparedFrom: PreparedFrom | null;
  io: BucketIo;
  notice: (line: string) => void;
};

type Found = { rows: PreparedFile[] | null; hash: string };

const codesOf = (rows: RunOptions["rows"]): LanguageCode[] => (Object.keys(rows) as LanguageCode[]).filter((code) => rows[code].length > 0);

// The manifest as the bucket has it now; a damaged one only when the run replaces it.
async function found(options: RunOptions, code: LanguageCode): Promise<Found> {
  try {
    const rows = (await options.io.read?.(code)) ?? null;
    return { rows, hash: rows ? manifestHash(rows) : "none" };
  } catch (error) {
    if (!(error instanceof DamagedManifestError) || !options.replaceDamaged) throw error;
    return { rows: null, hash: "damaged" };
  }
}

async function checkManifest(options: RunOptions, code: LanguageCode): Promise<Found> {
  const next = options.rows[code];
  const current = await found(options, code);
  const name = manifestKey(code);
  const from = options.preparedFrom?.[code];
  // A push that wrote its manifest already finds its own rows there, and may run again.
  if (from !== undefined && current.hash !== from && current.hash !== manifestHash(next)) {
    throw new Error(`${name} in ${options.bucket} is not the manifest the lists were prepared from: prepare again (pnpm assets language with the same --only and --codes)`);
  }
  const lost = lostRows(current.rows, next);
  if (lost.length > 0 && !options.dropRows) {
    throw new Error(`the lists lack ${lost.length} picture${lost.length === 1 ? "" : "s"} that ${name} in the bucket names (${lost.slice(0, 5).join(", ")}): prepare them too (pnpm assets language), or give --drop-rows to take them away from the players`);
  }
  const counts = rowCounts(current.rows, next);
  options.notice(`${name}: ${counts.kept} rows kept, ${counts.changed} changed, ${counts.added} added${lost.length > 0 ? `, ${lost.length} dropped` : ""}${current.hash === "damaged" ? " (the damaged manifest is replaced)" : ""}`);
  return current;
}

export async function runPush(options: RunOptions): Promise<void> {
  const { rows, bucket, dryRun, io, notice } = options;
  if (options.replaceDamaged && options.preparedFrom) throw new Error("--replace-damaged needs every picture prepared: run pnpm assets language with no --only and no --codes");
  const codes = codesOf(rows);
  const all = codes.flatMap((code) => pushes(code, rows[code]));
  if (all.length === 0) {
    notice("the lists name no Spanish or German picture: nothing to store (pnpm assets language writes them)");
    return;
  }
  if (!dryRun && (!io.list || !io.read)) throw new Error("CLOUDFLARE_API_TOKEN and CLOUDFLARE_ACCOUNT_ID are not set (docs/releasing.md, Web app)");
  const first = new Map<LanguageCode, string>();
  let has: ((key: string) => boolean) | null = null;
  if (io.list && io.read) {
    const keys = await io.list();
    notice(`${bucket} holds ${keys.size} objects of the languages`);
    has = (key) => keys.has(key);
    for (const code of codes) first.set(code, (await checkManifest(options, code)).hash);
  }
  const missing = unprepared(all, io.held, has);
  if (missing.length > 0) throw new Error(unpreparedMessage(missing));
  if (dryRun) {
    const { store, present } = languagePlan(all, has);
    for (const push of store) notice(`dry run: would store ${push.key} (${bytes(push.row.size)}) as ${bucket}/${push.key}`);
    notice(`dry run: ${store.length} to store, ${present.length} in ${bucket} already${has ? "" : " (the bucket was not asked: no Cloudflare variables set)"}`);
    notice(`dry run: would write ${codes.map((code) => `${bucket}/${manifestKey(code)}`).join(" and ")} once every file is held`);
    return;
  }
  const { stored, present } = await pushLanguages(rows, {
    has,
    put: io.put,
    putManifest: io.putManifest,
    before: async (code) => {
      if ((await found(options, code)).hash !== first.get(code)) throw new Error(`${manifestKey(code)} in ${bucket} changed while the pictures were stored, so it is not written: prepare again, then push again`);
    },
  });
  notice(`${bucket}: ${stored} stored, ${present} there already`);
}
