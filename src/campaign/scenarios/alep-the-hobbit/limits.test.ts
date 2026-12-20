// Rules: rr.forced, rr.action, alep.the-hobbit-resolution-effects (data/rules/entries.json). The second use and the end of the duration of the Hobbit lines that carry a Limit or an "until the end of" (Tests from the printed line, docs/agents/card-audit.md).
import { describe, expect, it } from "vitest";

import type { Effect } from "../../../catalog/boundary.ts";
import { EFFECTS } from "../../../effects/index.ts";
import { announce, answer, endPhase, endRound, respond, withoutLine } from "../../../../test/harness/card-spec.ts";
import { playedLayout } from "../../../../test/harness/card-spec-play.ts";
import { drive, fight, tableFromLayout, legalIntents, send, start, statOf, idOf, where, type Layout } from "../../../../test/harness/scene-kit.ts";
import type { ScenarioState } from "../../../rules/core/state.ts";
import { updateCard } from "../../../rules/core/state.ts";
import { resolve } from "../../../../test/harness/card-spec.ts";

const ID = "alep-the-hobbit";
const play = (layout: Layout, act: Parameters<typeof playedLayout>[2], effects: readonly Effect[] = EFFECTS) => playedLayout(ID, { heroes: [{ code: "503007", seat: 0 }], ...layout } as never, act, effects);
const attackOf = (done: ReturnType<typeof play>, code: string) => statOf(done.run.state, done.table.ctx.cards, code, "attack");
/** The check must pass on every record and fail (an expectation, a refused intent or a missing record's error) without the records of the line. */
const needsLine = (line: string, check: (effects: readonly Effect[]) => void) => {
  check(EFFECTS);
  expect(() => check(withoutLine(EFFECTS, line))).toThrow();
};

describe("Lower Gate Sentries (503047:A:1)", () => {
  const layout: Layout = { engaged: ["503047"], piles: { boonsArea: ["503011"] }, heroes: [{ code: "503007", seat: 0, resources: 2 }], phase: "Planning" } as never;

  it("503047:A:1 a second use in the same round is refused: the Ring stays exhausted", () => {
    needsLine("503047:A:1", (effects) => {
      const once = play(layout, [respond("503047")], effects);
      expect(attackOf(once, "503047")).toBe(attackOf(play(layout, [], effects), "503047") - 2);
      expect(() => play(layout, [respond("503047"), respond("503047")], effects)).toThrow();
    });
  });

  it("503047:A:1 the -2 Attack ends at the end of the round", () => {
    needsLine("503047:A:1", (effects) => {
      const base = attackOf(play(layout, [], effects), "503047");
      const during = play(layout, [respond("503047")], effects);
      expect(attackOf(during, "503047")).toBe(base - 2);
      expect(attackOf(play(layout, [respond("503047"), endRound], effects), "503047")).toBe(base);
    });
  });
});

describe("Giant-sized Wrath (503062:A:1)", () => {
  const layout: Layout = { staging: ["503062"], heroes: [{ code: "503007", seat: 0, damage: 1 }], exhaustedCards: ["503007"] } as never;

  it("503062:A:1 the +1 Attack for each damage token ends at the end of the round, and it cannot be used again: it left the game", () => {
    needsLine("503062:A:1", (effects) => {
      const base = attackOf(play({ ...layout, staging: [] } as never, [], effects), "503007");
      const used = play(layout, [resolve("503062", "action"), answer("503007")], effects);
      expect(where(used.run.state, "503062")).toBe("removed");
      expect(attackOf(used, "503007")).toBe(base + 1);
      const ended = play({ ...layout, phase: "Planning" } as never, [resolve("503062", "action"), answer("503007"), endPhase, endRound], effects);
      expect(attackOf(ended, "503007")).toBe(base);
    });
  });
});

describe("Men of the Lake (503058:A:4)", () => {
  const uses = (state: ScenarioState, ctx: Parameters<typeof legalIntents>[1], men: string) => legalIntents({ ...state, window: { kind: "pass" }, mode: "planning", phase: "Planning" } as never, ctx).filter((intent) => intent.type === "Trigger" && intent.cardId === men);

  const readied = (players: number, times: number, effects: readonly Effect[]): number => {
    const made = play({ seats: players, play: ["503058"], exhaustedCards: ["503058"] } as never, [], effects);
    const men = idOf(made.run.state, "503058");
    let state = made.run.state;
    let used = 0;
    for (; used < times; used += 1) {
      const intent = uses(state, made.table.ctx, men)[0];
      if (!intent) break;
      state = updateCard(send(start({ ...state, window: { kind: "pass" }, mode: "planning", phase: "Planning" } as never), { ...intent, payments: [] } as never, made.table.ctx).state, men, { exhausted: true });
    }
    return used;
  };

  it("503058:A:4 with 1 player a second use in the same round is refused", () => {
    needsLine("503058:A:4", (effects) => expect(readied(1, 2, effects)).toBe(1));
  });

  it("503058:A:4 with 2 players a third use in the same round is refused, and the second one is not", () => {
    needsLine("503058:A:4", (effects) => expect(readied(2, 3, effects)).toBe(2));
  });
});

describe("Bolg (503068:A:3)", () => {
  it("503068:A:3 being considered engaged with Bolg ends at the end of the phase", () => {
    needsLine("503068:A:3", (effects) => {
      const made = tableFromLayout(ID, { heroes: [{ code: "503007", seat: 0 }, { code: "dh1", seat: 0 }], stage: "503006", staging: ["503068"], engaged: ["503043"], phase: "Encounter" } as never, { effects });
      const bolg = idOf(made.state, "503068");
      const flag = (list: readonly { sourceId: string; stat: string }[] | undefined) => (list ?? []).filter((modifier) => modifier.sourceId === bolg && modifier.stat === "engagedWithUnarmied");
      // An enemy engaged with the player opens a window in the combat phase, where the modifier is live.
      const during = drive(made, start(made.state), (state) => flag(state.modifiers).length > 0);
      expect(during.state.phase).toBe("Combat");
      expect(flag(during.state.modifiers)).toHaveLength(1);
      const after = fight(made, during, (state) => state.phase !== "Combat", { heroCode: "dh1" });
      expect(flag(after.state.modifiers)).toHaveLength(0);
    });
  });
});
