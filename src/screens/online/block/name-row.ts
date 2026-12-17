import { wordsNow } from "../../../ui/words";
// The display name row of the Online play page of Settings: the name, or why there is none, and the button beside it. The name that did not load is a danger line with Try again where Change stands; Change waits for the name.

export type NameRow = { text: string; danger: boolean; action: "change" | "retry" };

export function nameRow(name: string | null, lostName: boolean): NameRow {
  return lostName ? { text: wordsNow().onBlNameNotLoaded, danger: true, action: "retry" } : { text: name ?? wordsNow().onBlNoNameYet, danger: false, action: "change" };
}

/** Whether the retry under Blocked players shows: a list or a setting that did not load, but not the name (its Try again stands in the name row). */
export const listRetry = (lost: { blocks: boolean; remind: boolean }): boolean => lost.blocks || lost.remind;
