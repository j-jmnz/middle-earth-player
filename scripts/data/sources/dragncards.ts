import { execFileSync } from "node:child_process";
import { existsSync, readdirSync, rmSync, statSync } from "node:fs";
import path from "node:path";

import { parse as parseJsonc, type ParseError } from "jsonc-parser";

import { bytes, createLog, type Log } from "../../log.ts";
import { RAW_DIR } from "../paths.ts";
import { fetchText, writeRaw, type SourceFile, type SourceRecord } from "./fetch.ts";

const REPO = "https://github.com/seastan/dragncards-lotrlcg-plugin";
const RAW = "https://raw.githubusercontent.com/seastan/dragncards-lotrlcg-plugin";

// path in the plugin repo -> name under data/raw/dragncards. Two of the JSON files carry // comments.
const FILES: readonly { from: string; to: string; jsonc?: boolean }[] = [
  { from: "tsvs/cardDb.tsv", to: "cardDb.tsv" },
  { from: "jsons/preBuiltDecks.json", to: "preBuiltDecks.json", jsonc: true },
  { from: "jsons/steps.json", to: "steps.json" },
  { from: "jsons/phases.json", to: "phases.json" },
  { from: "jsons/imageUrlPrefix.json", to: "imageUrlPrefix.json" },
  { from: "jsons/playerCards.json", to: "playerCards.json", jsonc: true },
  { from: "jsons/encounterCards.json", to: "encounterCards.json", jsonc: true },
  // Card automation the plugin writes from jsonnet families and per quest; effects draft shows it to the effect author.
  { from: "jsons/basicAttachments-GENERATED.json", to: "basicAttachments-GENERATED.json", jsonc: true },
  { from: "jsons/globalPassiveEffects-GENERATED.json", to: "globalPassiveEffects-GENERATED.json", jsonc: true },
  { from: "jsons/localPassiveEffects-GENERATED.json", to: "localPassiveEffects-GENERATED.json", jsonc: true },
  { from: "jsons/globalActionEffects-GENERATED.json", to: "globalActionEffects-GENERATED.json", jsonc: true },
  { from: "jsons/questAutomation.json", to: "questAutomation.json", jsonc: true },
];

/** The commit `ref` (`HEAD`, `refs/heads/alep`) of the plugin repository points to. */
function commitOf(ref: string): string {
  let out: string;
  try {
    out = execFileSync("git", ["ls-remote", REPO, ref], { encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] });
  } catch (error) {
    const stderr = (error as { stderr?: string }).stderr?.trim();
    throw new Error(`git ls-remote ${REPO} ${ref} failed${stderr ? `: ${stderr}` : ""}`, { cause: error });
  }
  const sha = out.split(/\s/)[0];
  if (!sha || !/^[0-9a-f]{40}$/.test(sha)) throw new Error(`Could not read ${ref} of ${REPO}`);
  return sha;
}

// The plugin's `alep` branch holds A Long-extended Party's sets: one table for each set (`tsvs/<setUuid>.tsv`, the columns of cardDb.tsv without `tags`, whose
// `packName` is "ALeP - <Set>") and the load lists and menus (`jsons/*ALeP*.json`, a deck keyed `QA1.1`, `EA1.1`, `Q99.16`). The branch is pinned by its commit like
// the main one, and its files are kept under data/raw/dragncards/alep, each with the URL at that commit. The record's pin stays the main commit.
export const ALEP_BRANCH = "alep";
const ALEP_RAW = "raw/dragncards/alep/";
const FLAT = "https://data.jsdelivr.com/v1/package/gh/seastan/dragncards-lotrlcg-plugin";
const ALEP_PACK = /^ALeP - /;

/** The paths of a branch commit's `tsvs/` and `jsons/` files, from jsDelivr's listing (the GitHub API is not used). */
async function listAtCommit(sha: string, log: Log): Promise<string[]> {
  const body = JSON.parse(await fetchText(`${FLAT}@${sha}/flat`, undefined, log)) as { files?: { name?: unknown }[] };
  const names = (body.files ?? []).flatMap((file) => (typeof file.name === "string" ? [file.name.replace(/^\//, "")] : []));
  if (names.length === 0) throw new Error(`jsDelivr lists no file of ${REPO}@${sha}`);
  return names.sort();
}

/** The pack names a tsv table holds (its `packName` column), or an error when the table has none. */
export function packNamesOf(table: string): Set<string> {
  const [header = "", ...rows] = table.split(/\r?\n/);
  const at = header.split("\t").indexOf("packName");
  if (at < 0) throw new Error("a DragnCards table has no packName column");
  return new Set(rows.filter((row) => row !== "").map((row) => row.split("\t")[at] ?? ""));
}

/** The alep branch's files: every set table whose pack is an ALeP one, and every load list and menu named for ALeP. */
async function syncAlepBranch(log: Log): Promise<{ files: SourceFile[]; sha: string }> {
  const sha = commitOf(`refs/heads/${ALEP_BRANCH}`);
  log.info(`plugin ${ALEP_BRANCH} branch ${sha.slice(0, 12)}`);
  const names = await listAtCommit(sha, log);
  const wanted = names.filter((name) => /^tsvs\/[0-9a-f-]{36}\.tsv$/.test(name) || (/^jsons\/[^/]+\.json$/.test(name) && name.includes("ALeP")));
  const files: SourceFile[] = [];
  const tick = log.progress(wanted.length, "file");
  for (const name of wanted) {
    const url = `${RAW}/${sha}/${name.split("/").map(encodeURIComponent).join("/")}`;
    const body = await fetchText(url, undefined, log);
    if (name.endsWith(".tsv")) {
      const packs = [...packNamesOf(body)];
      // A table of another pack (the plugin's scratch set) is not ALeP's.
      if (!packs.some((pack) => ALEP_PACK.test(pack))) {
        tick(`${name} is not an ALeP table (${packs.join(", ")})`);
        continue;
      }
    } else {
      const errors: ParseError[] = [];
      parseJsonc(body, errors);
      if (errors.length > 0) throw new Error(`${name} is not valid JSON with comments (${errors.length} error${errors.length === 1 ? "" : "s"}, first at offset ${errors[0]?.offset})`);
    }
    files.push(writeRaw(`dragncards/${ALEP_BRANCH}/${name}`, url, body));
    tick(`${name}, ${bytes(body.length)}`);
  }
  if (!files.some((file) => file.path.endsWith(".tsv"))) throw new Error(`The ${ALEP_BRANCH} branch of ${REPO} holds no ALeP table`);
  return { files, sha };
}

async function syncMainBranch(log: Log): Promise<{ files: SourceFile[]; sha: string }> {
  const sha = commitOf("HEAD");
  log.info(`plugin HEAD ${sha.slice(0, 12)}`);
  const files: SourceFile[] = [];
  const tick = log.progress(FILES.length, "file");
  for (const file of FILES) {
    const url = `${RAW}/${sha}/${file.from}`;
    const body = await fetchText(url, undefined, log);
    if (file.jsonc) {
      const errors: ParseError[] = [];
      parseJsonc(body, errors);
      if (errors.length > 0) throw new Error(`${file.from} is not valid JSON with comments (${errors.length} error${errors.length === 1 ? "" : "s"}, first at offset ${errors[0]?.offset})`);
    } else if (file.to.endsWith(".json")) {
      try {
        JSON.parse(body);
      } catch (error) {
        throw new Error(`${file.from} is not valid JSON`, { cause: error });
      }
    }
    files.push(writeRaw(`dragncards/${file.to}`, url, body));
    tick(`${file.from}, ${bytes(body.length)}`);
  }
  return { files, sha };
}

/** The record after a `--branch alep` run: the previous record's files without the old alep ones, plus the branch's new files; its pin and `fetchedAt` stay. */
export function mergeAlepBranch(previous: SourceRecord, alepFiles: readonly SourceFile[]): SourceRecord {
  return { ...previous, files: [...previous.files.filter((file) => !file.path.startsWith(ALEP_RAW)), ...alepFiles] };
}

/** Deletes the files under `<rawDir>/dragncards/alep` that `kept` (the record's files) no longer lists, and returns their paths relative to `rawDir`. */
export function removeStaleBranchFiles(kept: readonly SourceFile[], rawDir: string = RAW_DIR): string[] {
  const listed = new Set(kept.map((file) => file.path));
  const removed: string[] = [];
  const walk = (dir: string): void => {
    if (!existsSync(dir)) return;
    for (const name of readdirSync(dir)) {
      const full = path.join(dir, name);
      if (statSync(full).isDirectory()) walk(full);
      else {
        const relative = `raw/${path.relative(rawDir, full).split(path.sep).join("/")}`;
        if (!listed.has(relative)) {
          rmSync(full);
          removed.push(relative);
        }
      }
    }
  };
  walk(path.join(rawDir, "dragncards", ALEP_BRANCH));
  return removed;
}

/**
 * The main branch and the alep branch. `branch: "alep"` pins only the alep branch: the main files and the main pin of `previous` stay as they are, so
 * a new branch of the plugin does not move every official pin with it. A bare run pins both.
 */
export async function syncDragnCards(log: Log = createLog("dragncards"), run: { previous?: SourceRecord | undefined; branch?: string | null } = {}): Promise<SourceRecord> {
  const site = REPO;
  if (run.branch !== undefined && run.branch !== null && run.branch !== ALEP_BRANCH) throw new Error(`--branch names ${run.branch}; the only branch besides the main one is ${ALEP_BRANCH}`);
  if (run.branch === ALEP_BRANCH) {
    const { previous } = run;
    if (!previous) throw new Error(`data/sources.json has no dragncards record to add the ${ALEP_BRANCH} branch to: run pnpm data sync dragncards first`);
    const alep = await syncAlepBranch(log);
    const merged = mergeAlepBranch(previous, alep.files);
    for (const gone of removeStaleBranchFiles(merged.files)) log.info(`${gone} is no longer on the ${ALEP_BRANCH} branch: removed`);
    return merged;
  }
  const main = await syncMainBranch(log);
  const alep = await syncAlepBranch(log);
  const record: SourceRecord = { id: "dragncards", site, pin: { kind: "git", value: main.sha }, fetchedAt: new Date().toISOString(), files: [...main.files, ...alep.files] };
  for (const removed of removeStaleBranchFiles(record.files)) log.info(`${removed} is no longer on the ${ALEP_BRANCH} branch: removed`);
  return record;
}
