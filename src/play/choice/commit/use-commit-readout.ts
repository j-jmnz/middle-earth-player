// The numbers beside the open sheet, worked out once a change from the picks for the quest commit (commit-picks.ts): the readout, the
// table once the picks are committed, which the staging threat's list reads, and the sheet with the picked rows of the commit list read
// on that table.
import { useMemo } from "react";

import type { ReduceContext, ScenarioState } from "../../../rules/engine/reduce.ts";
import { readoutFor, type Readout } from "../../readouts/readout.ts";
import { commitPicks, committedRows } from "./commit-picks.ts";
import type { Choice } from "../table-choice.ts";
import type { Sheet, SheetNames } from "../sheet-types.ts";

export type CommitReadout = { sheet: Sheet; committed: ScenarioState; readout: Readout | null };

export function useCommitReadout(game: ScenarioState, ctx: ReduceContext, sheet: Sheet, choice: Choice, names: SheetNames): CommitReadout {
  const picks = useMemo(() => commitPicks(game, ctx, sheet, choice), [game, ctx, sheet, choice]);
  const readout = useMemo(() => readoutFor(game, ctx, sheet, choice, names.card, picks), [game, ctx, sheet, choice, names, picks]);
  return { sheet: committedRows(sheet, picks, ctx), committed: picks.game, readout };
}
