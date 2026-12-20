// Rules: rr.forced, rr.response, rr.shadow-effects, rr.running-out-of-cards, wor.guarded-x, alep.the-hobbit-boons-area, alep.the-hobbit-stages, alep.the-hobbit-letter-b (data/rules/entries.json).
// What a spec row cannot express on The Hobbit: the player's discard pile, a legal-intent check, a refusal, a choice over several steps. Each test starts its title with the line id it covers.
import { describe, expect, it } from "vitest";

import type { Effect } from "../../../catalog/boundary.ts";
import { EFFECTS } from "../../../effects/index.ts";
import { lineSpec } from "../../../../test/harness/line-spec.ts";
import { fight, idOf, legalIntents, resolveRecords, send, start, tableFromLayout, where, type Layout } from "../../../../test/harness/scene-kit.ts";
import type { ScenarioState } from "../../../rules/core/state.ts";
import { advanceStageFromPile } from "../../../rules/families/alep-standalone/hobbit/piles.ts";

const make = (layout: Layout, effects: readonly Effect[] = EFFECTS, round?: number) => tableFromLayout("alep-the-hobbit", { heroes: [{ code: "503007", seat: 0 }], ...layout } as never, { effects, ...(round != null ? { round } : {}) });
const planning = (state: ScenarioState): ScenarioState => ({ ...state, window: { kind: "pass" }, mode: "planning", phase: "Planning" }) as never;
const plays = (state: ScenarioState, ctx: Parameters<typeof legalIntents>[1], code: string) => legalIntents(planning(state), ctx).some((intent) => intent.type === "PlayCard" && intent.cardId === idOf(state, code));

lineSpec("503021:A:1", "players cannot play attachments", (effects) => {
  const made = make({ staging: ["503021"], hand: ["attachment", "ally"], heroResources: 3 }, effects);
  expect(plays(made.state, made.ctx, "attachment")).toBe(false);
  expect(plays(made.state, made.ctx, "ally")).toBe(true);
});

lineSpec("503021:A:2", "Without a Hat leaves the game at the end of the first round", (effects) => {
  const made = make({ staging: ["503021"] }, effects, 1);
  const id = idOf(made.state, "503021");
  const done = resolveRecords(made.state, made.ctx, "503021", "forced", id);
  expect(done.state.cards[id]?.zone).not.toBe("staging");
});

describe("Two by Two (503022:A:1)", () => {
  it("503022:A:1 refuses a third card played in the same planning phase", () => {
    const made = make({ staging: ["503022"], hand: ["ally", "ally", "ally"], heroResources: 9, stage: "503003" });
    const ids = made.state.seats[0]?.hand ?? [];
    let state = planning({ ...made.state, hobbit: { riddled: [], poison: {}, barrels: {} } } as never);
    for (const id of ids.slice(0, 2)) state = planning(send(start(state), { type: "PlayCard", cardId: id, payments: [{ heroId: idOf(state, "dh1"), amount: Number(made.ctx.cards.get(state.cards[id]?.code ?? "")?.cost ?? 0) }] }, made.ctx).state);
    const third = ids[2] ?? "";
    expect(legalIntents(state, made.ctx).some((intent) => intent.type === "PlayCard" && intent.cardId === third)).toBe(false);
  });
});

// The refresh phase readies a boon by itself (rr.refresh-phase), so the record of this line is the same either way and there is no without-records run.
it("503025:A:1 an exhausted boon is ready again after the refresh phase", () => {
  const made = make({ staging: ["503025"], piles: { boonsArea: ["503009"] }, exhaustedCards: ["503009"], phase: "Travel" });
  const boon = idOf(made.state, "503009");
  expect(made.state.cards[boon]?.exhausted).toBe(true);
  const after = fight(made, start(made.state), (state) => state.phase === "Planning").state;
  expect(after.cards[boon]?.exhausted).toBe(false);
});

describe("Muck Adder (503028:A:1)", () => {
  it("503028:A:1 stays engaged when the Stage 2 cards return to their pile, while another Stage 2 enemy returns", () => {
    const made = make({ stage: "503002", engaged: ["503028"], staging: ["503029"] });
    const advanced = advanceStageFromPile(made.state, made.ctx);
    expect(where(advanced, "503029")).toBe("stage2Pile");
    expect(where(advanced, "503028")).toBe("engaged");
  });
});
