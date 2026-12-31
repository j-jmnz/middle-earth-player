// Rules: rr.cancel (data/rules/entries.json). Once an effect is canceled, no further cancel is offered against it; a cancel of damage takes no more than is left.
import { describe, expect, it } from "vitest";

import type { PlayerIntent } from "../../core/intents.ts";
import { idOf, idsOf, legalIntents, opened, send, tableFromLayout, type Layout, type LayoutTable, type Run } from "../../../../test/harness/scene-kit.ts";

const table = (layout: Layout) => tableFromLayout("passage-through-mirkwood", layout, { extra: [...(layout.heroes ?? []).map(codeOf), ...(layout.play ?? []).map(codeOf), ...(layout.hand ?? []).map(codeOf), ...(layout.attached ?? []).map((one) => one.code)] });
const codeOf = (item: string | { code: string }): string => (typeof item === "string" ? item : item.code);
const offered = (made: LayoutTable, run: Run): string[] => legalIntents(run.state, made.ctx).flatMap((intent) => (intent.type === "Trigger" ? [intent.effectId] : []));

// Each player commits their first hero and passes until a Response is asked for.
function toResponse(made: LayoutTable): Run {
  let run = opened(made);
  for (let guard = 0; guard < 8 && run.state.window?.kind !== "response"; guard += 1) {
    const committer = run.state.seats[run.state.activeSeat]?.heroes[0] ?? "";
    run = send(run, legalIntents(run.state, made.ctx).some((intent) => intent.type === "Commit") ? { type: "Commit", cardIds: [committer] } : { type: "Pass" }, made.ctx);
  }
  return run;
}

const use = (made: LayoutTable, run: Run, cardId: string, effectId: string, payments: { heroId: string; amount: number }[] = []): Run => send(run, { type: "Trigger", cardId, effectId, payments } as PlayerIntent, made.ctx);

describe("a second cancel of canceled When Revealed effects", () => {
  const TEST_OF_WILL = "01050:response:1";

  it("is not offered for a second A Test of Will, in the same hand or the other seat's", () => {
    for (const seat of [0, 1]) {
      const made = table({ seats: 2, phase: "Quest", heroes: [{ code: "01007", seat: 0, resources: 3 }, { code: "01009", seat: 1, resources: 3 }], hand: ["01050", { code: "01050", seat }], deck: ["01076", "01096"] });
      const asked = toResponse(made);
      expect(offered(made, asked)).toContain(TEST_OF_WILL);
      const first = idsOf(asked.state, "01050")[0] ?? "";
      const done = use(made, asked, first, TEST_OF_WILL, [{ heroId: idOf(asked.state, "01007"), amount: 1 }]);
      // Peril and surge aside, nothing is left of the effects to cancel: no window holds the second copy.
      expect(offered(made, done)).not.toContain(TEST_OF_WILL);
      expect(done.state.window?.kind).not.toBe("response");
    }
  });

  it("is not offered to another cancel card either (Eleanor after A Test of Will)", () => {
    const made = table({ phase: "Quest", heroes: [{ code: "01007", seat: 0, resources: 3 }, "01008"], hand: ["01050"], deck: ["01093", "01096"] });
    const asked = toResponse(made);
    expect(offered(made, asked)).toEqual(expect.arrayContaining([TEST_OF_WILL, "01008:response:1"]));
    const done = use(made, asked, idOf(asked.state, "01050"), TEST_OF_WILL, [{ heroId: idOf(asked.state, "01007"), amount: 1 }]);
    expect(offered(made, done)).not.toContain("01008:response:1");
  });
});

describe("a second cancel of a whole revealed card", () => {
  it("is not offered once Frodo Baggins has canceled it (Fatty Bolger)", () => {
    const made = table({ phase: "Quest", heroes: [{ code: "141001", seat: 0, resources: 1 }, "301001"], attached: [{ code: "21001", to: "141001" }], deck: ["01096", "01096"] });
    const asked = toResponse(made);
    expect(offered(made, asked)).toEqual(expect.arrayContaining(["141001:response:1", "301001:response:1"]));
    const done = use(made, asked, idOf(asked.state, "141001"), "141001:response:1", [{ heroId: idOf(asked.state, "141001"), amount: 1 }]);
    // Nothing more is asked about the canceled card: it went back and the next one is revealed at once. Fatty Bolger may answer that one.
    expect(done.steps.filter((step) => step.kind === "reveal")).toHaveLength(2);
  });
});

describe("a second cancel of damage just dealt", () => {
  const GUARD = "10004:response:1";

  it("takes no more than is left of the damage, and is not offered once none is", () => {
    // Gimli has 1 damage from before; the Orcs deal him 2 more, which two Honour Guards cancel.
    const made = table({ phase: "Combat", heroes: [{ code: "01004", seat: 0, damage: 1 }], engaged: ["01089"], play: ["10004", "10004", "10004"], deck: ["01096"] });
    let run = send(opened(made), { type: "Pass" }, made.ctx);
    const gimli = idOf(run.state, "01004");
    run = send(run, { type: "Undefended", enemyId: idOf(run.state, "01089"), heroId: gimli } as PlayerIntent, made.ctx);
    const [first, second, third] = idsOf(run.state, "10004");
    run = use(made, run, first ?? "", GUARD);
    expect(run.state.cards[gimli]?.damage).toBe(2);
    run = use(made, run, second ?? "", GUARD);
    expect(run.state.cards[gimli]?.damage).toBe(1);
    expect(offered(made, run)).not.toContain(GUARD);
    expect(run.state.cards[third ?? ""]?.exhausted).toBe(false);
  });
});
