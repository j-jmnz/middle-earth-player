// Everyone's figure for a quest or a hero (docs/design-system.md, Profile; docs/architecture.md, Statistics). Pure. The figures are the ones of all shared games, verified or not (`totals.all`), the
// same games the feat sheet's rarity counts: the Profile compares the player's rate with the whole community's. The server leaves a quest or a hero under its floor out of the document, so an entry that is not there
// reads "Too few shared games", the same as a document that never held it.
import type { Rate, Totals } from "../../../stats/totals-types.ts";
import { allPlayersWords } from "./words";
import { wordsNow } from "../../ui/words";

export type AllFigure = {
  /** Everyone's win rate, 0 to 1, or null with no figure. The bar's mark stands at it. */
  rate: number | null;
  /** The line under the row: "All players 71%" or "Too few shared games". */
  line: string;
};

const figureOf = (cell: Rate | undefined): AllFigure => (cell && cell.games > 0 ? { rate: cell.wins / cell.games, line: allPlayersWords(cell.wins / cell.games, wordsNow()) } : { rate: null, line: wordsNow().pfTooFew });

export const questFigure = (totals: Totals, scenarioId: string): AllFigure => figureOf(totals.all.scenarios.find((scenario) => scenario.id === scenarioId));

export const heroFigure = (totals: Totals, code: string): AllFigure => figureOf(totals.all.heroes.find((hero) => hero.code === code));
