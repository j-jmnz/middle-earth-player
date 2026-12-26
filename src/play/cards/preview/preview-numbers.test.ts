// Rules: rr.modifiers, rr.hit-points (data/rules/entries.json). The long-press preview says a card's numbers now, so nobody adds "+2" to a printed number (user request, 2026-12-26).
import { describe, expect, it } from "vitest";

import { idOf, tableFromLayout } from "../../../../test/harness/scene-kit.ts";
import { TABLES } from "../../../ui/words/index.ts";
import { cardEffects, chipText } from "../card-effects.ts";
import { changeOf, numbersSpeech, numberText, previewNumbers } from "./preview-numbers.ts";

const TRACKER = "01045";
const FOREST_ROAD = "01099";

describe("the numbers of a card now", () => {
  const made = tableFromLayout("passage-through-mirkwood", { phase: "Quest", play: [{ code: TRACKER, damage: 1 }], staging: [FOREST_ROAD] }, { extra: [TRACKER] });
  const id = idOf(made.state, TRACKER);
  const raised = { ...made.state, modifiers: [...made.state.modifiers, { instanceId: id, stat: "willpower" as const, amount: 2, until: "endOfPhase" as const, sourceId: made.hero }] };

  it("counts the effects into the total, on the pill and in the preview, and says the hit points left", () => {
    // Northern Tracker prints 1 Willpower, 2 Attack, 2 Defense and 3 hit points.
    expect(previewNumbers(raised, made.ctx, id)).toEqual([
      { stat: "willpower", now: 3, printed: 1 },
      { stat: "attack", now: 2, printed: 2 },
      { stat: "defense", now: 2, printed: 2 },
      { stat: "hitPoints", now: 3, printed: 3, left: 2 },
    ]);
    expect(cardEffects(raised, made.ctx, id).stats.map(chipText)).toEqual(["3"]);
    expect(previewNumbers(raised, made.ctx, id).map(numberText)).toEqual(["3", "2", "2", "2/3"]);
    expect(numbersSpeech(previewNumbers(raised, made.ctx, id), TABLES.en)).toBe("Willpower 3 (printed 1), Attack 2, Defense 2, Hit points 2 of 3");
  });

  it("gives a location its Threat and quest points, and a card out of play none", () => {
    expect(previewNumbers(made.state, made.ctx, idOf(made.state, FOREST_ROAD)).map((one) => one.stat)).toEqual(["threat", "questPoints"]);
    expect(previewNumbers(made.state, made.ctx, made.state.encounterDeck[0] ?? "")).toEqual([]);
  });

  it("shows the number a printed X is now, uncoloured, and leaves a dash out", () => {
    const seventh = tableFromLayout("the-seventh-level", { engaged: ["03044"] }, { extra: ["03044"] });
    const goblin = previewNumbers(seventh.state, seventh.ctx, idOf(seventh.state, "03044"));
    // Stray Goblin prints X for its Threat and its Attack: the number of players.
    expect(goblin.slice(0, 2)).toEqual([{ stat: "threat", now: 1, printed: null }, { stat: "attack", now: 1, printed: null }]);
    expect(goblin.slice(0, 2).map(changeOf)).toEqual([null, null]);
    const hills = tableFromLayout("the-hills-of-emyn-muil", { staging: ["02083"] });
    expect(previewNumbers(hills.state, hills.ctx, idOf(hills.state, "02083"))[0]).toEqual({ stat: "threat", now: 2, printed: null });
    // A location prints no Attack: nothing stands for it.
    expect(previewNumbers(hills.state, hills.ctx, idOf(hills.state, "02083")).map((one) => one.stat)).toEqual(["threat", "questPoints"]);
  });
});
