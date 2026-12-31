// Rules: rr.search (data/rules/entries.json). A record that searches a deck cannot end without a step (src/rules/families/deck/search.ts): each one is
// run with every deck empty, so its search finds nothing. Which records say `noSearch` is checked against the printed lines (src/effects/deck-search.test.ts).
import { describe, expect, it } from "vitest";

import { EFFECTS } from "../../../effects/index.ts";
import { effectCause } from "../../../rules/core/cause.ts";
import type { EngineStep } from "../../../rules/core/intents.ts";
import { settle } from "../../../rules/engine/machine.ts";
import { reduce } from "../../../rules/engine/reduce.ts";
import { pushEffectFrame } from "../../../rules/interpret/effect-frames.ts";
import type { Effect } from "../../../catalog/boundary.ts";
import { tableFromLayout } from "../../../../test/harness/layout.ts";

/** Whether a value of a record holds a search of a deck. */
function searches(value: unknown): boolean {
  if (Array.isArray(value)) return value.some(searches);
  if (value == null || typeof value !== "object") return false;
  const record = value as { verb?: string; pick?: { from?: string; looked?: boolean; noSearch?: true } };
  const own = (record.verb === "Pick" || record.verb === "Each" || record.verb === "PlayFrom") && record.pick?.from === "deck" && record.pick.looked !== true && record.pick.noSearch !== true;
  return own || Object.values(record).some(searches);
}

// Records whose search is behind something an empty table does not give; each with what it waits for.
const RING = "The One Ring, ready to be exhausted for the search";
const BEHIND: Readonly<Record<string, string>> = {
  "11203:action:1": "the Spyglass option, which only a Spyglass somewhere (or the campaign's) opens",
  "21001:setup:1": "a Delay until before the opening hand",
  "310074:action:1": "\"Then\": the encounter deck search before it must find a location",
  "505047:travel:1": RING,
  "505049:travel:1": RING,
  "505051:travel:1": RING,
  "506079:travel:1": RING,
};

/** The steps of the record's instructions, resolved for seat 0 with every deck empty, each question answered with its first or its last answer. */
function stepsOf(effect: Effect, last: boolean): EngineStep[] {
  // Progress on the stage, for the records that remove some to search (50904:B:2).
  const table = tableFromLayout("passage-through-mirkwood", { progress: 20 }, { effects: EFFECTS });
  const sourceId = Object.values(table.state.cards).find((card) => card.zone === "heroes")?.id ?? "";
  const steps: EngineStep[] = [];
  let state = pushEffectFrame({ ...table.state, window: null }, { frame: "ResolveEffect", sourceId, actor: 0, peril: false, effectId: effect.id, instructions: effect.instructions, cancel: null, blockCancel: null, cause: effectCause(effect) }, steps);
  state = settle(state, table.ctx, steps);
  for (let answers = 0; answers < 20 && state.window?.kind === "choose"; answers += 1) {
    const result = reduce(state, { type: "Choose", optionId: state.window.options.at(last ? -1 : 0) ?? "" }, table.ctx);
    if (!result.ok) break;
    state = result.state;
    steps.push(...result.steps);
  }
  return steps;
}

describe("the records that search a deck", () => {
  it("end with a search step when there is nothing to find", () => {
    const silent = EFFECTS.filter((effect) => searches(effect.instructions))
      .filter((effect) => ![false, true].some((last) => stepsOf(effect, last).some((step) => step.kind === "search")))
      .map((effect) => effect.id);
    expect(silent.sort()).toEqual(Object.keys(BEHIND).sort());
  });
});
