// Rules: dcce.sailing-tests (data/rules/entries.json); ledger line 905402:A:3. A Sailing test that waited at step "forced" for the starred Forced effects of the cards it looked at (families/sea/sailing-nightmare.ts) goes on once they are done: the symbols are
// counted as step 4 counts them, with what those effects changed (the success symbols they canceled), and the first player is asked as the test asks.
import type { ReduceContext } from "../../interpret/interpret.ts";
import type { ScenarioState } from "../../core/state.ts";
import { headingIs } from "./heading.ts";
import { askLookDone, askShift, sailingSymbols } from "./sailing.ts";

/** The test goes on from step "forced", or null when no test waits there. */
export function continueSailing(state: ScenarioState, ctx: ReduceContext): ScenarioState | null {
  const test = state.sea?.sailing;
  if (test?.step !== "forced") return null;
  const symbols = sailingSymbols(state, test.looked, ctx.cards).counted;
  if (symbols === 0 || headingIs(state, "onCourse") || state.sea?.heading == null) return askLookDone(state, test.looked);
  return askShift(state, test.looked, symbols);
}
