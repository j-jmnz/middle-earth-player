// The words of the statistics screens (docs/design-system.md, Settings; docs/architecture.md, Statistics): the first-open sheet and the Community page. Plain strings, so a test reads them and
// scripts/checks/privacy-policy.test.ts holds the page's lists to the policy's. The lists say what is sent in full; the sheet is brief and points to them.
import type { NoticePart } from "../kit/notice-parts";
import type { StatsRecord } from "./record";
import { wordsNow, type Words } from "../../ui/words";

export const countPart = (w: Words = wordsNow()): NoticePart => ({ title: w.stCountTitle, sentences: [w.stCountSentence1, w.stCountSentence2], testID: "stats-sheet-count" });

export const gamesPart = (w: Words = wordsNow()): NoticePart => ({ title: w.stGamesPartTitle, sentences: [w.stGamesSentence1, w.stGamesSentence2, w.stGamesSentence3], testID: "stats-sheet-games" });

export const signalList = (w: Words = wordsNow()): readonly string[] => [w.stSignalList1, w.stSignalList2, w.stSignalList3];

export const gamesList = (w: Words = wordsNow()): readonly string[] => [
  w.stGamesList1, w.stGamesList2, w.stGamesList3, w.stGamesList4, w.stGamesList5, w.stGamesList6, w.stGamesList7, w.stGamesList8, w.stGamesList9, w.stGamesList10,
];

/** The line under the Community category in Settings' list. */
export function statsSummary(record: Pick<StatsRecord, "signal" | "reports">, signedIn: boolean, w: Words = wordsNow()): string {
  const signal = record.signal ? w.stSignalOn : w.stSignalOff;
  if (signedIn) return w.stSummarySignedIn({ signal });
  return w.stSummary({ signal, games: record.reports ? w.stGamesShared : w.stGamesNotShared });
}
