// What the phone's and the desktop's fan-made downloads count and fetch (docs/architecture.md, Fan-made pictures on the phone and the desktop). Pure over the list of files and the files held, so plan.test.ts runs it.
import { sizeWords } from "../storage/plan";
import type { RowCount } from "../storage/rows";
import type { FanMadeFile } from "./files";
import type { Failure } from "./keep";
import { wordsNow, type Words } from "../../../ui/words";

/** The files on the device: hash to size in bytes. Only a whole file that matched its hash is in it. */
export type Held = ReadonlyMap<string, number>;

export const NO_FILES: Held = new Map();

/** The publishers the list has a picture of, in the order they first appear. */
export function publishersOf(files: readonly FanMadeFile[]): string[] {
  return [...new Set(files.map((file) => file.publisher))];
}

/** One publisher's files, each hash once (two keys that name the same bytes share one file). */
export function filesOf(files: readonly FanMadeFile[], publisher: string): FanMadeFile[] {
  const seen = new Set<string>();
  return files.filter((file) => {
    if (file.publisher !== publisher || seen.has(file.sha256)) return false;
    seen.add(file.sha256);
    return true;
  });
}

/** The files of a publisher the device lacks, in the list's order. */
export const wantedOf = (files: readonly FanMadeFile[], publisher: string, held: Held): FanMadeFile[] => filesOf(files, publisher).filter((file) => !held.has(file.sha256));

/** The hashes the device holds that the list no longer names (the publisher changed a picture): a Remove, or the next scan, deletes them. */
export function staleOf(files: readonly FanMadeFile[], held: Held): string[] {
  const named = new Set(files.map((file) => file.sha256));
  return [...held.keys()].filter((sha256) => !named.has(sha256));
}

/** A publisher's row on the Storage page: its files held and its files in all, and their bytes. `wanted` is how many are still to come. */
export function countOf(files: readonly FanMadeFile[], publisher: string, held: Held): RowCount {
  const mine = filesOf(files, publisher);
  const here = mine.filter((file) => held.has(file.sha256));
  const sum = (rows: readonly FanMadeFile[]) => rows.reduce((total, file) => total + file.size, 0);
  return { id: publisher, held: here.length, total: mine.length, heldBytes: sum(here), totalBytes: sum(mine), wanted: mine.length - here.length };
}

/** What the device holds of the fan-made pictures, in bytes: the size each held file has on disk (stale ones included, which the next scan removes). */
export const heldBytesOf = (held: Held): number => [...held.values()].reduce((total, size) => total + size, 0);

/** The bytes of every file of a publisher. */
export const publisherBytes = (files: readonly FanMadeFile[], publisher: string): number => filesOf(files, publisher).reduce((total, file) => total + file.size, 0);

/**
 * What the Collection's pointer to Storage offers: the bytes of the publishers with a set on and nothing of theirs on the device. Zero when there is no such publisher, and then the pointer is not shown.
 */
export function offerBytes(files: readonly FanMadeFile[], on: ReadonlySet<string>, held: Held): number {
  return publishersOf(files)
    .filter((publisher) => on.has(publisher) && !filesOf(files, publisher).some((file) => held.has(file.sha256)))
    .reduce((total, publisher) => total + publisherBytes(files, publisher), 0);
}

/** The part of the queue's state the Settings summary reads. */
export type SummaryInput = { scanned: boolean; held: Held; runs: Readonly<Record<string, { running: boolean; paused: boolean; failure: Failure | null }>> };

/** The Storage row's line on the Settings first page: the title (the fan-made pictures' unless another is given), then the state of the downloads (stopped, but not by a picture the site lacks, which leaves every other picture here; downloading, paused, ready offline, or the size on the device; with nothing on the device, `empty` where one is given). */
export function storageSummary(files: readonly FanMadeFile[], state: SummaryInput, title?: string, empty = "", w: Words = wordsNow()): string {
  if (!state.scanned) return title ?? w.fanMadeTitle;
  const runs = Object.values(state.runs);
  const named = new Set(files.map((file) => file.sha256));
  const on = [...named].filter((sha256) => state.held.has(sha256));
  const bytes = heldBytesOf(new Map(on.map((sha256) => [sha256, state.held.get(sha256) ?? 0])));
  let line = empty;
  if (runs.some((run) => run.failure !== null && run.failure !== "missing")) line = w.stateStopped;
  else if (runs.some((run) => run.running && !run.paused)) line = w.stateDownloadingShort;
  else if (runs.some((run) => run.paused)) line = w.statePaused;
  else if (named.size > 0 && on.length === named.size) line = w.stateReady;
  else if (bytes > 0) line = sizeWords(bytes, w);
  const heading = title ?? w.fanMadeTitle;
  return line === "" ? heading : `${heading} · ${line}`;
}
