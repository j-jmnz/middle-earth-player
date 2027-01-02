// Rules: rr.burdens, rr.exhausted, rr.cancel, rr.cost, mec112.the-one-ring, mec113.the-one-ring (data/rules/entries.json); ledger lines 141079:A:2, 141080:A:2, 141084:A:2. Ruling 3.280 (data/rulings/index.json).
// The burdens of the Fellowship stay in the encounter deck of every later scenario with a Ring-bearer, and each saga box deals its own copy of The One Ring: the three that read the Ring find the copy in play.
import { describe, expect, it } from "vitest";

import { topFrame } from "../rules/windows/windows.ts";
import { finish, idOf, legalIntents, opened, resolveRecords, revealedTop, send, tableFromLayout, type Layout, type LayoutTable, type Run } from "../../test/harness/scene-kit.ts";

const FRODO = "141001";
const TEST_OF_WILL = "01050";
const OVERCOME = "141084";
const WEIGHT = "141080";
const DRAWS_THEM = "141079";
const LATER = [
  ["the-passage-of-the-marshes", "144063"],
  ["journey-to-the-cross-roads", "144063"],
  ["shelobs-lair", "144063"],
  ["the-tower-of-cirith-ungol", "146065"],
  ["mount-doom", "146065"],
] as const;

// Frodo Baggins with no resource cannot cancel the card, so its effects resolve at once.
const NO_CANCEL: Layout = { heroes: [FRODO], hand: ["filler", "filler", "filler"] };
const table = (scenario: string, ring: string, layout: Layout = {}) =>
  tableFromLayout(scenario, { heroes: [{ code: FRODO, seat: 0, resources: 1 }, { code: "01007", seat: 0, resources: 1 }], attached: [{ code: ring, to: FRODO }], deck: ["f0", "f0", "f0", "f0"], ...layout }, { extra: [FRODO, "01007", TEST_OF_WILL, ring, OVERCOME, WEIGHT, DRAWS_THEM] });
const ringSpent = (state: Run["state"], ring: string) => state.cards[idOf(state, ring)]?.exhausted;
const offered = (made: LayoutTable, run: Run): string[] => legalIntents(run.state, made.ctx).flatMap((intent) => (intent.type === "Trigger" ? [intent.effectId] : []));

// The quest phase is played, every Response passed: what the windows about the card with this code offered (Surge reveals others).
function offersOnReveal(made: LayoutTable, code: string): string[] {
  let run = opened(made);
  const seen: string[] = [];
  for (let guard = 0; guard < 12 && run.state.phase === "Quest"; guard += 1) {
    const data = topFrame(run.state)?.data;
    if (run.state.window?.kind === "response" && data?.kind === "responses" && data.event.subject === idOf(run.state, code)) seen.push(...offered(made, run));
    run = finish(run, made.ctx);
    if (!legalIntents(run.state, made.ctx).some((intent) => intent.type === "Pass")) break;
    run = send(run, { type: "Pass" }, made.ctx);
  }
  return seen;
}

describe.each(LATER)("the Fellowship's burdens in %s, with The One Ring %s", (scenario, ring) => {
  it("Overcome by Terror exhausts the ready Ring and discards nothing (141084:A:2)", () => {
    const state = revealedTop(table(scenario, ring, NO_CANCEL), OVERCOME);
    expect(ringSpent(state, ring)).toBe(true);
    expect(state.seats[0]?.hand).toHaveLength(3);
  });

  it("Overcome by Terror discards 2 random cards when the Ring is already exhausted (141084:A:2)", () => {
    const state = revealedTop(table(scenario, ring, { ...NO_CANCEL, exhaustedCards: [ring] }), OVERCOME);
    expect(state.seats[0]?.hand).toHaveLength(1);
  });

  it("Weight of the Ring can be paid with the Ring (141080:A:2)", () => {
    const made = table(scenario, ring, { attached: [{ code: ring, to: FRODO }, { code: WEIGHT, to: FRODO, encounter: true }] });
    const asked: (readonly string[])[] = [];
    const paid = resolveRecords(made.state, made.ctx, WEIGHT, "forced", idOf(made.state, WEIGHT), (state) => {
      if (state.window?.kind === "choose") asked.push(state.window.options);
      return "exhaust";
    });
    expect(asked).toEqual([["exhaust", "reveal"]]);
    expect(ringSpent(paid.state, ring)).toBe(true);
  });

  it("The Ring Draws Them cannot be canceled while the Ring is exhausted (141079:A:2)", () => {
    const layout: Layout = { phase: "Quest", hand: [TEST_OF_WILL], deck: [DRAWS_THEM, "f0", "f0", "f0"] };
    expect(offersOnReveal(table(scenario, ring, layout), DRAWS_THEM)).toContain(`${TEST_OF_WILL}:response:1`);
    expect(offersOnReveal(table(scenario, ring, { ...layout, exhaustedCards: [ring] }), DRAWS_THEM)).not.toContain(`${TEST_OF_WILL}:response:1`);
  });
});

describe("Frodo Baggins against The Ring Draws Them (ruling 3.280)", () => {
  // Exhausting The One Ring is his price, so the Ring is exhausted when his cancel would resolve.
  it.each([["a-knife-in-the-dark", "141085"], ["shelobs-lair", "144063"]])("is not offered his cancel in %s, and is offered it against another card", (scenario, ring) => {
    const against = (code: string) => offersOnReveal(table(scenario, ring, { phase: "Quest", deck: [code, "f0", "f0"] }), code);
    expect(against(DRAWS_THEM)).not.toContain("141001:response:1");
    expect(against(OVERCOME)).toContain("141001:response:1");
  });
});
