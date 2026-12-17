import { describe, expect, it } from "vitest";

import { expectOk } from "../../rules/core/test-fixture.ts";
import { applyPass } from "../../rules/windows/pass.ts";
import { legalIntents, reduce, type ScenarioState } from "../../rules/engine/reduce.ts";
import { twoHanded } from "../store/seat-fixture.ts";
import { guideLine } from "./reference.ts";
import { windowSheet } from "../choice/bar-sheets.ts";
import { offTurnPlanning } from "./planning-turn.ts";
import type { SheetNames, WindowSheet } from "../choice/sheet-types.ts";
import { TABLES } from "../../ui/words/index.ts";

// rr.step-2-2, rr.step-2-3: each player has a planning turn, and the other player is asked in it for actions only. That ask names
// whose turn it is and what its pass leads to, so it does not read as a second "Play allies and attachments" window.
const names: SheetNames = { card: (id) => id, line: () => null };
const { state, ctx } = twoHanded();
const pass = (game: ScenarioState): ScenarioState => expectOk(reduce(game, { type: "Pass" }, ctx)).state;
const sheetAt = (game: ScenarioState): WindowSheet => windowSheet(game, ctx, legalIntents(game, ctx), names);

describe("the planning window of a seat whose planning turn it is not", () => {
  it("keeps the planning player's own window as it was", () => {
    expect(sheetAt(state)).toMatchObject({ title: "Play allies and attachments", pass: "End planning", passReach: "phase" });
  });

  it("names the first player's turn to the second player, and says its pass starts the second player's own turn", () => {
    const asked = pass(state);
    expect(asked.activeSeat).toBe(1);
    const sheet = sheetAt(asked);
    expect(sheet).toMatchObject({ title: "Actions in Player 1's planning turn", pass: "Pass", passNote: "Pass starts your planning turn." });
    expect(sheet.note).toContain("Only Player 1 plays allies and attachments now");
    expect(sheet.passReach).toBeUndefined();
    expect(pass(asked)).toMatchObject({ mode: "planning", planningSeat: 1, activeSeat: 1 });
  });

  it("names the second player's turn to the first player, and draws its pass as the gold End planning", () => {
    const asked = pass(pass(pass(state)));
    expect(asked).toMatchObject({ planningSeat: 1, activeSeat: 0 });
    expect(sheetAt(asked)).toMatchObject({ title: "Actions in Player 2's planning turn", pass: "End planning", passNote: "Pass ends the planning phase.", passReach: "phase" });
    expect(pass(asked).mode).toBe("questCommit");
  });

  it("gives the first-game guide's action window line in place of planning's", () => {
    expect(guideLine(state, false)?.text).toBe("Play allies and attachments, paid from heroes of their sphere.");
    expect(guideLine(pass(state), false)).toEqual({ key: "window", text: "An action window: play an event or use an Action, or pass to move on." });
  });

  it("asks the planner again after the other seat acts, and keeps a choice's own words", () => {
    const asked = pass(state);
    // An action resets the passes (rr.action-windows): the pass of the seat that acted asks the planner again.
    const acted = { ...asked, passed: [] };
    expect(offTurnPlanning(acted)).toMatchObject({ pass: "Pass", passNote: "The window closes once all players pass." });
    expect(applyPass(acted)).toMatchObject({ mode: "planning", activeSeat: 0 });
    expect(offTurnPlanning({ ...asked, window: { kind: "choose" } } as ScenarioState)).toBeNull();
  });

  it("does not say an eliminated planner passed", () => {
    const asked = pass(state);
    const [first, second] = asked.seats;
    if (!first || !second) throw new Error("two seats");
    expect(offTurnPlanning({ ...asked, planningSeat: 0, seats: [{ ...first, eliminated: true }, second] })?.lead).toBe("Player 1 is out of the game. You can play events and use Actions.");
  });

  it("speaks the menu language", () => {
    const asked = pass(state);
    expect(offTurnPlanning(asked, TABLES.it)?.title).toBe("Azioni nel turno di pianificazione del Giocatore 1");
    expect(offTurnPlanning(asked, TABLES.de)?.title).toBe("Aktionen im Planungszug von Spieler 1");
  });
});
