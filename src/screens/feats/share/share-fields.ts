// What a feat or a printed achievement says on its share card and in its copy text, built from the app's own records (docs/architecture.md, Earned feats). Pure: the caller passes the scenario and
// the heroes already named and marked, so no catalogue is read here. A feat earned over many games shows the feat only, with no game, since no one game earned it; a feat whose test reads one game
// shows that game (docs/brief.md, Feats). A printed achievement is never called a feat.
import type { PrintedList } from "../../../campaign/achievements/catalogue.ts";
import type { Feat } from "../../../campaign/feats/catalogue.ts";
import type { ShareDay, ShareFields, ShareGame, ShareName } from "../../../campaign/feats/share/fields.ts";
import type { RunRecord } from "../../../campaign/runs.ts";
import { seatWord } from "../../data/seats.ts";
import { spokenText, type PrintedRow } from "../printed-words.ts";
import { TIER_WORDS } from "../words.ts";

/** A feat of one game, by the rule of docs/brief.md (Feats): its test reads one run (a run's checks, or a run against the earlier ones), whatever its tier. Every other feat counts many games or reads a log. */
export const isOneGame = (feat: Feat): boolean => feat.condition.form === "run" || feat.condition.form === "earlier";

/** The calendar day of a time as this device reads it, the day the feat's sheet shows (words.ts); the card prints it as it is. */
export function dayOf(at: number): ShareDay {
  const date = new Date(at);
  return { year: date.getFullYear(), month: date.getMonth() + 1, day: date.getDate() };
}

/** The game of a run in the card's words. */
export function shareGame(run: RunRecord, scenario: ShareName, hero: (code: string) => ShareName): ShareGame {
  return {
    scenario,
    seats: run.heroes.filter((seat) => seat.length > 0).map((seat) => ({ heroes: seat.map(hero) })),
    mode: seatWord(run.seatCount),
    difficulty: run.setup?.difficulty ?? null,
    rounds: run.rounds,
  };
}

/** The fields of an earned feat. `run` is the game that earned it (null when it is gone); a feat of many games gets no game. */
export function featFields(feat: Feat, earnedAt: number, run: RunRecord | null, scenario: ShareName | null, hero: (code: string) => ShareName): ShareFields {
  const game = run && scenario && isOneGame(feat) ? shareGame(run, scenario, hero) : null;
  return { kind: "feat", label: TIER_WORDS[feat.tier], campaign: null, badge: feat.id, name: feat.name, condition: feat.description, earnedOn: dayOf(earnedAt), game };
}

/** The fields of a ticked printed achievement: its printed name and line, its list, and the list's campaign when that is another name than the list's. */
export function printedFields(row: PrintedRow, list: PrintedList, campaign: string | null, earnedAt: number): ShareFields {
  const same = campaign !== null && campaign.toLowerCase() === list.name.toLowerCase();
  return { kind: "printed", label: list.name, campaign: same ? null : campaign, badge: list.seal, name: row.name, condition: spokenText(row.text), earnedOn: dayOf(earnedAt), game: null };
}

/** The same fields with the game's rows left out. */
export const withoutGame = (fields: ShareFields): ShareFields => (fields.game ? { ...fields, game: null } : fields);
