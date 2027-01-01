// Rules: rr.step-3-2, rr.step-3-4 (data/rules/entries.json).
//
// The characters picked for the quest commit and the table as the rules will read it once they are committed
// (rules/quest/commit-preview.ts). The table works this out once a change (use-table-choice.ts): the dock's readout and the meter, the
// list of the staging threat and the rows of the commit list all read that one result. Pure, so a test reads it.
import { committedPreview } from "../../../rules/quest/commit-preview.ts";
import { questStatOf } from "../../../rules/quest/quest.ts";
import { willpowerIgnored } from "../../../rules/families/quest/conditions.ts";
import { modifiedStat } from "../../../rules/core/keywords.ts";
import { viewOf } from "../../../rules/families/breaking/areas.ts";
import type { ReduceContext, ScenarioState } from "../../../rules/engine/reduce.ts";

import { questStatWord } from "../../phases/quest-stat.ts";
import { questSeat } from "../../store/selectors.ts";
import { commitOptions } from "../commit-limit.ts";
import { choiceFor, type Choice } from "../table-choice.ts";
import type { Sheet, SheetOption } from "../sheet-types.ts";

/** `game` is the table given when nothing is picked. */
export type CommitPicks = { picked: readonly string[]; game: ScenarioState };

export function commitPicks(game: ScenarioState, ctx: ReduceContext, sheet: Sheet | null, held: Choice | null): CommitPicks {
  const picked = sheet && commitOptions(sheet).length > 0 ? choiceFor(sheet, held).ids.filter((id) => !game.cards[id]?.committed) : [];
  return { picked, game: committedPreview(game, picked, ctx) };
}

/**
 * The commit list with each picked row's number read as it will count once committed, so the picked rows add up to the readout's; a
 * hero that does not count its Willpower (04016:A:1) shows 0. Every other row, and any other sheet, is as given.
 */
export function committedRows(sheet: Sheet, { picked, game }: CommitPicks, ctx: ReduceContext): Sheet {
  if (sheet.kind !== "multi" || sheet.build.kind !== "Commit" || picked.length === 0) return sheet;
  const view = viewOf(game, questSeat(game));
  const read = (item: SheetOption): SheetOption => {
    const card = view.cards[item.id];
    if (!card || !picked.includes(item.id)) return item;
    const stat = questStatOf(view, item.id, ctx.cards);
    const value = willpowerIgnored(view, item.id) ? 0 : modifiedStat(view, card, stat, ctx.cards);
    return { ...item, stats: [{ icon: stat, value, word: questStatWord(stat) }] };
  };
  return { ...sheet, options: sheet.options.map(read) };
}
