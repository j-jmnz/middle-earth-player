// Rules: alep.caves-movement, alep.caves-map-setup, alep.search-this-cave (data/rules/entries.json); ledger lines 304138:A:2, 304142:B:2, 304115:shadow:1, 304112:A:2 (docs/design-system-table.md, The Glittering Caves' table pieces).
// The sentence a cave question shows over its rows. The dock keeps a choice's note behind its "i" while the rows are open, so a question about caves would show rows with no words over them; the tray shows this line in
// the place the commit limit's line has. It is the sheet's note without the card's printed line and without the player's name, which the title says. Empty in any other scenario and for a question that is not about caves. Pure.
import type { ScenarioState } from "../../../../rules/core/state.ts";
import type { Sheet } from "../../../choice/sheet-types.ts";
import { capital } from "../../list.ts";

// The answers of the questions that are not a cave: Secret Passage's search or move and the player Helm counts or attacks. Wonders of Aglarond's two rows say all their question does, and a sentence over them would push the second row under the combat readout of its moment.
const OTHER = new Set(["search", "move"]);

const asksAboutCaves = (game: ScenarioState, ids: readonly string[]): boolean => {
  const cells = new Set(game.caves?.cells ?? []);
  return ids.length > 0 && ids.every((id) => cells.has(id) || OTHER.has(id) || id.startsWith("seat:"));
};

/** The sentence over the rows of a cave question, or null. */
export function cavesLead(game: ScenarioState, sheet: Sheet): string | null {
  if (game.scenarioId !== "the-glittering-caves" || game.caves == null || sheet.kind !== "pick" || sheet.note == null) return null;
  if (!asksAboutCaves(game, sheet.options.map((option) => option.id))) return null;
  const printed = sheet.printed ?? "";
  const note = printed !== "" && sheet.note.endsWith(printed) ? sheet.note.slice(0, sheet.note.length - printed.length) : sheet.note;
  // The title and the dock's eyebrow name the player, so the line drops "Player 1: " and "Player 1 chooses." and keeps its room for the rows.
  const said = note.trim().replace(/^Player \d+: /, "").replace(/ Player \d+ chooses\.$/, "");
  return said === "" ? null : capital(said);
}
