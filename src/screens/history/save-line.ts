// How a playthrough is worded in the lists, the hubs and History (docs/design-system.md, Campaigns (campaign list)): the line that
// names its campaign, seats and progress, and the sentences a screen reader hears for it. Pure: no component.
import { campaignPath, nextStep, type NextStep, type PathNode } from "../../campaign/path";
import { wordsNow, type Words } from "../../ui/words";
import { campaignOf, scenarioNames } from "../data/campaign-data";
import { scenarioEndsInDefeat } from "../data/scenario-ends";
import type { ListedSave } from "../data/campaign-store";
import { seatLabel } from "../data/seats";

// One save as the list words it: campaign, seats and progress. Two playthroughs of one campaign differ only here, so every
// control on a save names it with this line.
// `path` is the campaign's scenarios as the path screen reads them.
export type SaveLine = { name: string; seats: string; done: number; total: number; next: NextStep; path: readonly PathNode[] };

/** A save as the lists word it: `name` is its campaign's, and the path is read from its log. */
export function saveLine(save: ListedSave, name: string, w: Words = wordsNow()): SaveLine {
  const campaign = campaignOf(save.campaignId);
  const path = campaign ? campaignPath(campaign, scenarioNames(campaign), save.log, scenarioEndsInDefeat) : [];
  return {
    name,
    seats: seatLabel(save.seatCount, w),
    done: path.filter((node) => node.status === "completed").length,
    total: campaign?.scenarios.length ?? 0,
    next: nextStep(path, save.loadout?.scenarioId, save.needsChoice === true),
    path,
  };
}

/** The fellowship a playthrough plays, seat by seat: the heroes the campaign log records, else the heroes the last loadout dealt. */
export function partySeats(save: ListedSave): readonly (readonly string[])[] {
  if (save.log.heroesBySeat.flat().length > 0) return save.log.heroesBySeat;
  return save.loadout?.seats.map((seat) => seat.heroes) ?? [];
}

export function partyCodes(save: ListedSave): string[] {
  return partySeats(save).flat();
}

export function describe(line: SaveLine, w: Words = wordsNow()): string {
  return w.describeSave({ name: line.name, seats: line.seats, done: line.done, total: line.total });
}

/** The word before the name of a next stop: "Needs a choice" for an open scenario that asks to be continued or restarted, "On the table" for another open one, "Next" for one not dealt. */
export function nextWord(next: Exclude<NextStep, { kind: "finished" }>, w: Words = wordsNow()): string {
  if (next.kind !== "resume") return w.nextWordNext;
  return next.needsChoice ? w.needsChoice : w.nextWordOnTable;
}

/** "Next: A Knife in the Dark", "On the table: ...", "Needs a choice: ...", "The Drowned Ruins is coming soon" or "Campaign won": the next step in one phrase (a row, a folded header). */
export function nextSummary(next: NextStep, w: Words = wordsNow()): string {
  if (next.kind === "soon") return w.nextSoonSummary({ name: next.node.name });
  return next.kind === "finished" ? w.campaignWon : w.nextSummaryLine({ word: nextWord(next, w), name: next.node.name });
}

/** What Delete asks, naming the playthrough by `describe`, since two of one campaign differ only there. */
export function deleteSentence(described: string, w: Words = wordsNow()): string {
  return w.histDeleteSave({ described });
}
