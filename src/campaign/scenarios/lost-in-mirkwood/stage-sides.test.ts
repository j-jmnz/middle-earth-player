// Rules: ltp.quest-advancement, rr.reveal, rr.surge (data/rules/entries.json); ledger lines 18072:A:1, 18072:B:1, 18073:A:1, 18073:B:1.
// A stage shows side A while its When Revealed resolves and is flipped after it: the "first Spider (Orc) enemy revealed each quest phase gains surge" of side B
// does not reach a card the stage's own When Revealed reveals, and works for the next card revealed in that quest phase. See docs/scenarios/ered-mithrin/lost-in-mirkwood.md.
import { describe, expect, it } from "vitest";

import type { ScenarioState } from "../../../rules/core/state.ts";
import { idOf, resolveRecords, revealFromTop, tableFromLayout } from "../../../../test/harness/scene-kit.ts";

const SCENARIO = "lost-in-mirkwood";
// Ravenous Spider (Spider) and Mirkwood Patrol (Orc): an enemy of each kind from the scenario's own sets, with no When Revealed.
const SPIDER = "18035";
const ORC = "18034";

const zoneOf = (state: ScenarioState, code: string) => state.cards[idOf(state, code)]?.zone;

// The stage in the quest phase with 3 cards of the deck: the enemy, then two stand-ins.
describe.each([
  ["18072", "Spiders of Mirkwood", SPIDER],
  ["18073", "Dol Guldur Orcs", ORC],
] as const)("%s %s", (stage, _name, enemy) => {
  const table = () => {
    const made = tableFromLayout(SCENARIO, { stage, deck: [enemy, "f0", "f3"] });
    return { ...made, state: { ...made.state, phase: "Quest" as const } };
  };

  it(`${stage}:A:1 the enemy its own When Revealed reveals does not gain surge: one card is revealed for the one player`, () => {
    const made = table();
    const run = resolveRecords(made.state, made.ctx, stage, "whenRevealed", idOf(made.state, stage));
    expect(zoneOf(run.state, enemy)).toBe("staging");
    expect(run.state.encounterDeck).toHaveLength(2);
  });

  it(`${stage}:B:1 once the stage has been revealed, the first such enemy revealed in the quest phase gains surge`, () => {
    const made = table();
    const done = resolveRecords(made.state, made.ctx, stage, "whenRevealed", idOf(made.state, stage)).state;
    expect(done.encounterDeck).toHaveLength(2);
    // Another enemy of the kind is revealed from the top: it is the first revealed with side B showing, so it gains surge and the next card is revealed too.
    const revealed = revealFromTop(done, made.ctx, enemy, []);
    expect(zoneOf(revealed.state, "f0")).toBe("staging");
    expect(revealed.state.encounterDeck).toHaveLength(1);
  });
});
