import { describe, expect, it } from "vitest";

import { DIAL_SIZE, TOKEN_SIZE, tokenCaption } from "../chrome/top-bar-layout.ts";
import type { EngineStep } from "../../rules/core/intents.ts";
import type { ScenarioState } from "../../rules/core/state.ts";
import { nowFirstOf, stampFirst, tokenMoved, tokenSeat } from "./first-player.ts";
import { logLines, type LogNames } from "./log/log.ts";
import { momentsOf } from "./outcome.ts";
import { threatSelector } from "./selectors.ts";
import { NO_ROUNDS, nextRounds } from "./log/rounds.ts";
import { twoHanded } from "./seat-fixture.ts";

const names: LogNames = { card: (id) => id, code: (code) => code, effectCard: () => null, rule: () => null, line: () => null };
const steps: readonly EngineStep[] = [
  { kind: "threat", seat: 0, amount: 1, cause: { rule: "rr.step-7-3" } },
  { kind: "threat", seat: 1, amount: 1, cause: { rule: "rr.step-7-3" } },
];
const { state } = twoHanded();
const to = (seat: number, from: ScenarioState = state): ScenarioState => ({ ...from, firstPlayer: seat });

describe("the first player token on the table", () => {
  it("rr.first-player: stands on its holder's seat, and on none with one person at the table", () => {
    expect(tokenSeat({ seatCount: 2, firstPlayer: 1 })).toBe(1);
    expect(tokenSeat({ seatCount: 3, firstPlayer: 2 })).toBe(2);
    expect(tokenSeat({ seatCount: 1, firstPlayer: 0 })).toBeNull();
    // One person beside the Bree-landers' seat, then two.
    expect(tokenSeat({ seatCount: 2, firstPlayer: 0, ally: 1 })).toBeNull();
    expect(tokenSeat({ seatCount: 3, firstPlayer: 1, ally: 2 })).toBe(1);
  });

  it("marks the dial of the seat that holds it, and a move alone gives the dials new values", () => {
    const threats = threatSelector();
    const before = threats(to(0));
    expect(before.map((row) => row.first)).toEqual([true, false]);
    expect(threats({ ...to(0) })).toBe(before);
    expect(threats(to(1)).map((row) => row.first)).toEqual([false, true]);
    expect(threatSelector()({ ...state, seatCount: 1 }).map((row) => "first" in row)).toEqual([false]);
  });

  it("rr.step-7-4: the log says who took it, once, on the table's own copy of the steps", () => {
    const kept = nextRounds(NO_ROUNDS, to(0), to(1), steps).roundSteps;
    expect(logLines(kept, names).map((line) => line.text).filter((text) => text.includes("first player"))).toEqual(["Player 2 is now the first player"]);
    expect(steps.every((step) => nowFirstOf(step) == null)).toBe(true);
    expect(stampFirst(steps, to(1), to(1))).toBe(steps);
    expect(tokenMoved(to(1), to(1))).toBeNull();
  });

  it("the log tells it after the refresh threat and before the next round's resources, or last with no such raise", () => {
    const gain: EngineStep = { kind: "gainResource", seat: 0, heroId: "hero", cause: { rule: "rr.step-1-2" } };
    expect(stampFirst([...steps, gain], to(0), to(1)).map(nowFirstOf)).toEqual([null, 1, null]);
    expect(stampFirst([gain, gain], to(0), to(1)).map(nowFirstOf)).toEqual([null, 1]);
  });

  it("the banner's full telling says it; the last move's line leaves it to the dials", () => {
    const { full, lean } = momentsOf(to(0), to(1), steps, names);
    expect(full?.lines.map((line) => line.text)).toContain("Player 2 is now the first player");
    expect(lean).toBeNull();
  });

  it("fits under a label inside the dial's height", () => {
    expect(TOKEN_SIZE + 2 + 16).toBeLessThanOrEqual(DIAL_SIZE);
  });

  it("takes the dot of a caption's word, never a number's", () => {
    expect(["P2 \u00b7 Used", "P1 \u00b7 1", "P1 \u00b7 0/1", "P2", "P1 Food 2"].map(tokenCaption)).toEqual(["P2 Used", "P1 \u00b7 1", "P1 \u00b7 0/1", "P2", "P1 Food 2"]);
  });
});
