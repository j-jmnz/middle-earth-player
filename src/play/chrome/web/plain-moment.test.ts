// Rules: rr.action-windows (data/rules/entries.json). The first-game Stops question opens only at a plain step window.
import { describe, expect, it } from "vitest";

import { starterBase } from "../../../../test/scenarios/a-shadow-of-the-past/starter-scene.ts";
import { begin, buildTable, send } from "../../../../test/harness/scene.ts";
import { windowPoint } from "../../phases/rail.ts";
import { plainMoment } from "./plain-moment.ts";

describe("a plain moment", () => {
  it("is a step action window, and not planning, a Response or a choice", async () => {
    const base = await starterBase();
    const tab = buildTable(base, { start: "encounter", ring: "none", heroes: [{ code: "01001", seat: 0 }], allies: [{ code: "01014", seat: 0 }] });
    let run = begin(tab.state);
    for (let guard = 0; guard < 8 && windowPoint(run.state)?.id !== "5.3"; guard += 1) run = send(run, { type: guard === 0 ? "DeclineEngage" : "Pass" }, tab.ctx);
    const game = run.state;
    expect(plainMoment(game)).toBe(true);
    const planning = buildTable(base, { start: "planning", ring: "none", heroes: [{ code: "01001", seat: 0 }] });
    expect(plainMoment(begin(planning.state).state)).toBe(false);
    expect(plainMoment({ ...game, window: { kind: "response", seat: 0 } })).toBe(false);
    expect(plainMoment({ ...game, lost: true })).toBe(false);
  });
});
