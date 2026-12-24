// What one row of the Card pictures list says and does (docs/design-system.md, Pictures on this device), pure: a language's state on the device in words, and what a tap on its row does.
import type { Words } from "../../../ui/words";
import { rowPercent, rowState, sizeLine, type RowCount, type RowState } from "../storage/rows";
import { sizeWords } from "../storage/plan";

/** The part of a run the row reads. */
export type RunPart = { running: boolean; paused: boolean };

/** A language's state: `rowState` over its run, which is wanted while it runs and stopped while it is paused. */
export function languageState(count: RowCount, run: RunPart): RowState {
  return rowState(count, { busy: run.running && !run.paused, everything: false, keep: run.paused ? "stopped" : run.running ? "kept" : "none" });
}

/**
 * The line under a language's name: "Tap to download · 60 MB", "Downloading 20%", "On this device · 60 MB". The size is left out while the list has none. A run that ended with pictures the server lacks
 * (`passed`) is complete as far as it can be, so it says that some cards stay in English, not that a part is missing.
 */
export function languageLine(count: RowCount, state: RowState, passed: boolean, w: Words): string {
  if (state === "partly" && passed) return w.languageSomeEnglish;
  if (state === "downloading") return w.stateDownloading({ percent: rowPercent(count) });
  const whole = count.totalBytes === 0 ? "" : sizeWords(count.totalBytes, w);
  const [word, size] =
    state === "none" ? [w.languageTapDownload, whole] : state === "ready" ? [w.languageHere, whole] : [state === "paused" ? w.statePaused : w.statePartly, count.held === 0 ? whole : sizeLine(count, state, null, w)];
  // The size stays in one piece where the line wraps.
  return size === "" ? word : `${word} · ${size.replaceAll(" ", "\u00a0")}`;
}

/** A tap on a language with nothing on the device downloads it, which also picks it; on any other it only picks. */
export const tapDownloads = (state: RowState): boolean => state === "none";
