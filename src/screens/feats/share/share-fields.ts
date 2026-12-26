// What a feat or a printed achievement says on its share card and in its copy text, built from the app's own records (docs/architecture.md, Earned feats). Pure: the caller passes the scenario and
// the heroes already named and marked, so no catalogue is read here. A feat earned over many games shows the feat only, with no game, since no one game earned it; a feat whose test reads one game
// shows that game (docs/brief.md, Feats). A printed achievement is never called a feat.
import { TABLES } from "../../../ui/words/index.ts";
import type { PrintedList } from "../../../campaign/achievements/catalogue.ts";
import type { Feat } from "../../../campaign/feats/catalogue.ts";
import type { FamilyFields, GameFields } from "../../../campaign/feats/share/card-fields.ts";
import type { ShareDay, ShareFields, ShareGame, ShareName } from "../../../campaign/feats/share/fields.ts";
import type { PostGame, SharePost } from "../../../campaign/feats/share/post.ts";
import type { RunRecord } from "../../../campaign/runs.ts";
import { isHouseRule } from "../../../catalog/scenario-data.ts";
import { seatWord } from "../../data/seats.ts";

import { spokenText, type PrintedRow } from "../printed-words.ts";
import { progressionMark, TIER_WORDS } from "../words.ts";

/** A feat of one game, by the rule of docs/brief.md (Feats): its test reads one run (a run's checks, or a run against the earlier ones), whatever its tier. Every other feat counts many games or reads a log. */
export const isOneGame = (feat: Feat): boolean => feat.condition.form === "run" || feat.condition.form === "earlier";

/** The calendar day of a time as this device reads it, the day the feat's sheet shows (words.ts); the card prints it as it is. */
export function dayOf(at: number): ShareDay {
  const date = new Date(at);
  return { year: date.getFullYear(), month: date.getMonth() + 1, day: date.getDate() };
}

/** The resources each hero started with in a run that used a house rule number, else undefined (a run keeps the number only then; a card of a game as printed carries no mark). */
function houseResources(run: RunRecord): 1 | 2 | 3 | undefined {
  const setup = run.setup;
  const count = setup?.startingResources;
  if (!setup || !isHouseRule(setup.difficulty, count)) return undefined;
  return count === 1 || count === 2 || count === 3 ? count : undefined;
}

/** The game of a run in the card's words. */
export function shareGame(run: RunRecord, scenario: ShareName, hero: (code: string) => ShareName): ShareGame {
  const startingResources = houseResources(run);
  return {
    scenario,
    seats: run.heroes.filter((seat) => seat.length > 0).map((seat) => ({ heroes: seat.map(hero) })),
    mode: seatWord(run.seatCount),
    difficulty: run.setup?.difficulty ?? null,
    ...(startingResources === undefined ? {} : { startingResources }),
    rounds: run.rounds,
  };
}

/** What a share holds: the card's fields and the ids a post to the Discord server sends (post.ts). */
export type Sharing = ShareFields & { post: SharePost };

/** The game of a run by ids. A difficulty that is not one of the three is left out, as a run that kept no setup is. */
export function postGame(run: RunRecord): PostGame {
  const difficulty = run.setup?.difficulty;
  return {
    scenarioId: run.scenarioId,
    seats: run.heroes.filter((seat) => seat.length > 0).map((seat) => [...seat]),
    difficulty: difficulty === "Easy" || difficulty === "Normal" || difficulty === "Nightmare" ? difficulty : null,
    rounds: run.rounds,
    ...(houseResources(run) === undefined ? {} : { startingResources: houseResources(run) }),
  };
}

/** The Progression mark of the game a feat was earned in, when the feat takes one (`progressionMark`): the same field on the card and in the post. */
const markOf = (feat: Feat, run: RunRecord): { progression?: true } => (progressionMark(feat, run) ? { progression: true } : {});

/** The fields of an earned feat. `run` is the game that earned it (null when it is gone); a feat of many games gets no game. */
export function featFields(feat: Feat, earnedAt: number, run: RunRecord | null, scenario: ShareName | null, hero: (code: string) => ShareName): Sharing {
  const shows = run !== null && scenario !== null && isOneGame(feat);
  const game = shows ? { ...shareGame(run, scenario, hero), ...markOf(feat, run) } : null;
  const earnedOn = dayOf(earnedAt);
  return { kind: "feat", label: TIER_WORDS[feat.tier], campaign: null, badge: feat.id, name: feat.name, condition: feat.description, earnedOn, game, post: { kind: "feat", id: feat.id, earnedOn, game: shows ? { ...postGame(run), ...markOf(feat, run) } : null } };
}

/** The fields of a ticked printed achievement: its printed name and line, its list, and the list's campaign when that is another name than the list's. */
export function printedFields(row: PrintedRow, list: PrintedList, campaign: string | null, earnedAt: number): Sharing {
  const same = campaign !== null && campaign.toLowerCase() === list.name.toLowerCase();
  const earnedOn = dayOf(earnedAt);
  return { kind: "printed", label: list.name, campaign: same ? null : campaign, badge: list.seal, name: row.name, condition: spokenText(row.text, TABLES.en), earnedOn, game: null, post: { kind: "printed", id: row.id, earnedOn, game: null } };
}

/** What the share panel takes: a feat's or an achievement's fields (with the post's ids), a game card's or a family card's. */
export type ShareInput = Sharing | GameFields | FamilyFields;

/** Whether the input is a feat's or an achievement's card: the one kind with a game's rows to leave out and a post to the Discord server. */
export const isFeatCard = (input: ShareInput): input is Sharing => input.kind === "feat" || input.kind === "printed";

/** The same fields with the game's rows left out. */
export const withoutGame = <T extends ShareFields>(fields: T): T => (fields.game ? { ...fields, game: null } : fields);
