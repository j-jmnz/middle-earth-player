import { wordsNow, type Words } from "../../../ui/words";
import { tableDifficultyParts } from "../../data/difficulty-words";

export const filtersButton = (active: number, w: Words = wordsNow()): string => w.onPubFiltersButton({ active });
export const removeFilterHint = (label: string, w: Words = wordsNow()): string => w.onPubRemoveFilterHint({ label });
export const matchLine = (shown: number, total: number, w: Words = wordsNow()): string => w.onPubMatchLine({ shown, total });
export const updateHint = (scenario: string, w: Words = wordsNow()): string => w.onPubUpdateHint({ scenario });
/** The other player of a table that just filled, after the host's heroes. */
export const withGuest = (name: string, w: Words = wordsNow()): string => w.onPubWithGuest({ name });
export const joinHint = (scenario: string, host: string, w: Words = wordsNow()): string => w.onPubJoinHint({ scenario, host });
/** The line under a table's title: its scenario number, its difficulty and, for a house rule table, the number of starting resources and the "House rule" mark. A table as printed reads as before. */
export const tableLine = (number: number | null, difficulty: string | null, startingResources?: number, w: Words = wordsNow()): string => [...(number === null ? [] : [w.onPubScenarioNumber({ number })]), ...tableDifficultyParts(difficulty, startingResources, w)].join(" \u00B7 ");
export const startingThreat = (threat: number, w: Words = wordsNow()): string => w.onPubStartingThreat({ threat });
export const handsMark = (on: boolean, w: Words = wordsNow()): string => w.onPubHandsMark({ on });
export const spectatorsMark = (on: boolean, w: Words = wordsNow()): string => w.onPubSpectatorsMark({ on });
export const fitsNote = (heroes: number, w: Words = wordsNow()): string => w.onPubFitsNote({ heroes });
export const inPlayHead = (count: number, w: Words = wordsNow()): string => w.onPubInPlayHead({ count });
export const noMatchBody = (waiting: number, w: Words = wordsNow()): string => w.onPubNoMatchBody({ waiting });
export const fitsHelp = (deck: string, w: Words = wordsNow()): string => w.onPubFitsHelp({ deck });
export const showTables = (count: number, w: Words = wordsNow()): string => w.onPubShowTables({ count });
