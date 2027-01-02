// How History words each card (docs/design-system.md, History): a playthrough, a progression, a standalone game, as the title, lines, chip and the sentence a screen reader hears. Where a card leads is the view's. Pure.
import { causeWords, runEnded, type RunRecord } from "../../campaign/runs";
import { isOpenStatus, standaloneStatus, unsettledOutcome, type ListedStandalone, type StandaloneStatus } from "../../campaign/standalone";
import { BOXES, boxOf, publisherOfCampaign, scenarioName, scenarioOf } from "../data/campaign-data";
import type { Journey } from "../progression/hub";
import { journeySpoken } from "../progression/journeys";
import { questName } from "../progression/step-words";
import type { LibrarySave } from "./read";
import { heroesWords, playthroughWords, runDate, runDetail, runLabel } from "./words";
import { describe, nextSummary, partySeats } from "./save-line";
import { wordsNow, type Words } from "../../ui/words";
import { difficultyParts } from "../data/difficulty-words";
import { seatLabel } from "../data/seats";
import { gameCaption } from "./standalone-words";

type NameOf = (code: string) => string;

/** A line under a card's title: what it is (muted), where it stands (accent), or why it was lost (danger). */
export type CardLine = { text: string; tone: "muted" | "accent" | "danger" };

/**
 * The lines of a card's head without its heroes line, where a party under it (`below`, the seats of the game or of each run) names every one of
 * them and no other hero: a small phone says a run's heroes once. The Ring-bearer (`bears`) a run holds beside them changes nothing.
 */
export function linesOnce(lines: readonly CardLine[], heads: readonly (readonly string[])[], below: readonly (readonly (readonly string[])[])[], nameOf: NameOf, bears: (code: string) => boolean): readonly CardLine[] {
  const words = heroesWords(heads, nameOf);
  const named = below.some((seats) => heads.length === seats.length && heads.every((seat, at) => seat.every((code) => seats[at]?.includes(code)) && (seats[at] ?? []).every((code) => seat.includes(code) || bears(code))));
  return words && named ? lines.filter((line) => line.text !== words) : lines;
}

export type CardChip = { label: string; tone: "accent" | "danger" | "neutral" | "faint" };

/** How a card stands: a live one on the row's fill, an archived one marked Archived. */
export type CardState = "live" | "archived";

/**
 * Where a game's card leads: its table while it is playing, its outcome once it has a run, else a new deal of the same game; null
 * when it has neither a run nor a loadout to deal again. `word` is the card's last line, so the eye knows before the tap; `verb` leads
 * the spoken label.
 */
export type GameDestination = { to: "table" | "outcome" | "again"; verb: string; word: string };

export function gameDestination(game: ListedStandalone, hasRun: boolean, w: Words = wordsNow()): GameDestination | null {
  // A game that is over and was never left (the phone's back gesture) has no run yet: its card opens the outcome, where Undo and Done are.
  if (unsettledOutcome(game)) return { to: "outcome", verb: w.histOutcomeOf, word: w.histSeeOutcome };
  if (isOpenStatus(standaloneStatus(game))) return { to: "table", verb: w.histResume, word: w.histResume };
  if (hasRun) return { to: "outcome", verb: w.histOutcomeOf, word: w.histSeeOutcome };
  if (game.loadout) return { to: "again", verb: w.histPlayAgain, word: w.histPlayAgain };
  return null;
}

/** What Delete asks of a game. */
export function deleteGameSentence(described: string, w: Words = wordsNow()): string {
  return w.histDeleteGame({ described });
}

// `progression`: the name of the progression a game was dealt for (its mark and name beside the status), when the player still has it.
export type CardWords = { title: string; lines: CardLine[]; chip: CardChip | null; fanMade: boolean; spoken: string; firstSeat: readonly string[]; seats: readonly (readonly string[])[]; progression?: string };

function statusChip(status: StandaloneStatus, w: Words): CardChip {
  switch (status) {
    case "playing":
      return { label: w.statusPlaying, tone: "neutral" };
    case "needsChoice":
      return { label: w.needsChoice, tone: "neutral" };
    case "won":
      return { label: w.statusWon, tone: "accent" };
    case "lost":
      return { label: w.statusLost, tone: "danger" };
    case "dropped":
      return { label: w.statusDropped, tone: "faint" };
  }
}

const boxName = (box: string): string => BOXES.find((item) => item.id === box)?.name ?? box;

const line = (text: string | null, tone: CardLine["tone"]): CardLine[] => (text ? [{ text, tone }] : []);

/** What a game's one run adds to its card: a loss's cause, then the date, rounds, threat and score. */
function runLines(run: RunRecord | null, nameOf: NameOf, w: Words): CardLine[] {
  if (!run) return [];
  const how = [runDate(run, w), runDetail(run, nameOf, w)].filter((part) => part != null).join(" · ");
  return [...causeLines(run, w), ...line(how || null, "muted")];
}

/** Why a run was lost (danger), or how one ended. */
function causeLines(run: RunRecord, w: Words): CardLine[] {
  const cause = run.result === "lost" ? causeWords(run.lossCause) : null;
  // A won run with a cause ended on its last player's elimination and went on to its Resolution (campaign/runs.ts).
  const ended = runEnded(run) ? causeWords(run.lossCause) : null;
  return [...line(cause, "danger"), ...line(ended, "muted")];
}

/** "3 runs, latest: A Shadow of the Past, Lost, 24 Oct 2026, …": what a card's runs say to a screen reader, kept to the newest. */
function runsSpoken(runs: readonly RunRecord[], nameOf: NameOf, w: Words): string {
  const [latest] = runs;
  if (!latest) return w.histNoRuns;
  return w.spokenLatest({ runs: w.spokenRuns({ count: runs.length }), latest: runLabel(latest, scenarioName(latest.scenarioId), nameOf, w) });
}

// What is next is the accent's only while the playthrough or game is not put away.
const nextTone = (archived: boolean): CardLine["tone"] => (archived ? "muted" : "accent");

/** A playthrough: its campaign, the seats, start and progress, the fellowship, and what is next (or that every scenario is won). */
export function saveWords(ref: LibrarySave, runs: readonly RunRecord[], started: number | null, archived: boolean, nameOf: NameOf, w: Words = wordsNow()): CardWords {
  const { line: worded, save } = ref;
  const seats = partySeats(save);
  const next = worded.next.kind === "finished" ? w.campaignWon : nextSummary(worded.next, w);
  return {
    title: worded.name,
    lines: [...line(playthroughWords(worded.seats, started, { done: worded.done, total: worded.total }, w), "muted"), ...line(heroesWords(seats, nameOf), "muted"), ...line(next, nextTone(archived))],
    chip: null,
    fanMade: publisherOfCampaign(save.campaignId) != null,
    spoken: [describe(worded, w), next, runsSpoken(runs, nameOf, w)].join(". "),
    firstSeat: seats[0] ?? [],
    seats,
  };
}

/** A progression as a screen reader hears it and Delete names it: its kind, its name and how far it is ("Progression: Progression 2, step 4, 3 of 72 steps won"). */
export function progressionDescribed({ progression, standing }: Pick<Journey, "progression" | "standing">, w: Words = wordsNow()): string {
  return w.progHistorySpoken({ name: standing ? journeySpoken(progression.name, standing, w) : progression.name });
}

/** A progression: its name, the seats of its last game and the steps won, the heroes, and the quest it is at (or that every step is won). Its games are cards of their own, under Standalone. */
export function progressionWords(journey: Journey, archived: boolean, nameOf: NameOf, w: Words = wordsNow()): CardWords {
  const { progression, standing, games, heroes } = journey;
  const progress = [games.last ? seatLabel(games.last.seats, w) : null, standing ? w.progStepsWon({ done: standing.done, total: standing.total }) : null].filter((part) => part != null).join(" · ");
  const next = standing ? w.nextSummaryLine({ word: w.nextWordNext, name: questName(standing.scenarioId, standing.nightmare, w) }) : w.progDone;
  return {
    title: progression.name,
    lines: [...line(progress || null, "muted"), ...line(heroesWords(heroes, nameOf), "muted"), ...line(next, nextTone(archived))],
    chip: null,
    fanMade: false,
    spoken: [progressionDescribed(journey, w), next].join(". "),
    firstSeat: heroes[0] ?? [],
    seats: heroes,
  };
}

/**
 * A standalone game: its scenario and how it stands, the seats, difficulty and box, the fellowship, how its run went (left out with
 * `run` null) and `opens`, the word for where its card leads ("Resume", "See the outcome", "Play again"). `progressionName` says the name of the progression a tagged game belongs to, or null (the player no longer has it, or the game has no tag).
 */
export function gameWords(game: ListedStandalone, run: RunRecord | null, opens: string | null, archived: boolean, nameOf: NameOf, w: Words = wordsNow(), progressionName: ((id: string) => string | null) | null = null): CardWords {
  const tagged = game.loadout?.progression ? (progressionName?.(game.loadout.progression.id) ?? null) : null;
  const seats = game.loadout?.seats.map((seat) => seat.heroes) ?? [];
  const box = boxOf(game.scenarioId);
  const setup = [seatLabel(game.seatCount, w), ...(game.loadout ? difficultyParts(game.loadout.difficulty, game.loadout.startingResources, w) : []), box ? boxName(box.id) : null].filter((part) => part != null).join(" · ");
  return {
    title: scenarioName(game.scenarioId),
    lines: [...line(setup, "muted"), ...line(heroesWords(seats, nameOf), "muted"), ...runLines(run, nameOf, w), ...line(opens, nextTone(archived))],
    chip: statusChip(unsettledOutcome(game) ?? standaloneStatus(game), w),
    fanMade: scenarioOf(game.scenarioId)?.origin != null,
    spoken: [`${scenarioName(game.scenarioId)}, ${gameCaption(game, w)}`, ...(tagged !== null ? [w.progHistorySpoken({ name: tagged })] : []), ...(run ? [runLabel(run, scenarioName(run.scenarioId), nameOf, w)] : [])].join(". "),
    firstSeat: seats[0] ?? [],
    seats,
    ...(tagged !== null ? { progression: tagged } : {}),
  };
}

/** What a run shows in the columns of a wide card: when, with how many seats, its score on a win, and the rest of how it went. */
export type RunCells = { date: string; mode: string; score: string; detail: string | null };

export function runCells(run: RunRecord, nameOf: NameOf, w: Words = wordsNow()): RunCells {
  const scored = run.result === "won" && run.score != null;
  // The score has its own column, so the detail leaves it out.
  return { date: runDate(run, w) ?? "", mode: seatLabel(run.seatCount, w), score: scored ? w.histScore({ score: run.score! }) : "", detail: runDetail({ ...run, score: null }, nameOf, w) };
}

/**
 * A game's card on a wide screen: its run's date, its seats and difficulty, and its score stand in the columns beside the scenario and
 * its status; `lines` are the rest of `gameWords`' lines.
 */
export function gameColumns(game: ListedStandalone, run: RunRecord, opens: string | null, archived: boolean, nameOf: NameOf, w: Words = wordsNow()): { date: string; mode: string; score: string; lines: CardLine[] } {
  const seats = game.loadout?.seats.map((seat) => seat.heroes) ?? [];
  const box = boxOf(game.scenarioId);
  const cells = runCells(run, nameOf, w);
  const mode = [seatLabel(game.seatCount, w), ...(game.loadout ? difficultyParts(game.loadout.difficulty, game.loadout.startingResources, w) : [])].filter((part) => part != null).join(" · ");
  return {
    date: cells.date,
    mode,
    score: cells.score,
    lines: [...line(box ? boxName(box.id) : null, "muted"), ...line(heroesWords(seats, nameOf), "muted"), ...causeLines(run, w), ...line(cells.detail, "muted"), ...line(opens, nextTone(archived))],
  };
}
