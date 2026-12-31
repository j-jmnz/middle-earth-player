// Rules: rr.triggering-condition, rr.response, rr.step-3-2 (data/rules/entries.json). One commit is one occurrence: the
// Responses of every character it committed share one window, used in any order, and a Response whose cost cannot be paid
// yet is offered once another one has paid for it. The video's combo: Théodred adds a resource to Aragorn, and Aragorn
// spends it to ready.
import { beforeAll, describe, expect, it } from "vitest";

import { legalIntents } from "../rules/engine/reduce.ts";
import type { ScenarioState } from "../rules/core/state.ts";
import { starterBase } from "../../test/scenarios/a-shadow-of-the-past/starter-scene.ts";
import { begin, buildTable, idsOf, send, type Table } from "../../test/harness/scene.ts";

const ARAGORN = "01001";
const THEODRED = "01002";

let base: Awaited<ReturnType<typeof starterBase>>;

beforeAll(async () => {
  base = await starterBase();
});

function offered(state: ScenarioState, tab: Table): string[] {
  return legalIntents(state, tab.ctx).flatMap((intent) => (intent.type === "Trigger" ? [intent.effectId] : []));
}

describe("Responses to one commit", () => {
  // Ruling 3.058 (data/rulings): "you can use Theodred's first and give the resource to Aragorn, allowing him to use his ability".
  it("share one window: Théodred's resource pays for Aragorn's ready, in the order the player chose", () => {
    const tab = buildTable(base, { ring: "none", start: "quest", heroes: [{ code: ARAGORN, seat: 0 }, { code: THEODRED, seat: 0 }] });
    const aragorn = idsOf(tab, ARAGORN);
    const theodred = idsOf(tab, THEODRED);
    expect(tab.state.cards[aragorn]?.resources).toBe(0);
    let run = send(begin(tab.state), { type: "Commit", cardIds: [aragorn, theodred] }, tab.ctx);
    // Aragorn has nothing to spend yet: only Théodred's Response is listed, though Aragorn's waits in the same window.
    expect(offered(run.state, tab)).toEqual(["01002:response:1"]);
    run = send(run, { type: "Trigger", cardId: theodred, effectId: "01002:response:1" }, tab.ctx);
    // Théodred chooses a committed hero to take the resource: Aragorn.
    expect(legalIntents(run.state, tab.ctx)).toContainEqual({ type: "Choose", optionId: aragorn });
    run = send(run, { type: "Choose", optionId: aragorn }, tab.ctx);
    expect(run.state.cards[aragorn]?.resources).toBe(1);
    // Back in the same window, Aragorn's Response is now paid for and offered.
    expect(offered(run.state, tab)).toEqual(["01001:response:1"]);
    run = send(run, { type: "Trigger", cardId: aragorn, effectId: "01001:response:1", payments: [{ heroId: aragorn, amount: 1 }] }, tab.ctx);
    expect(run.state.cards[aragorn]?.exhausted).toBe(false);
    expect(run.state.cards[aragorn]?.committed).toBe(true);
    expect(run.state.cards[aragorn]?.resources).toBe(0);
  });

  // Ruling 2.01 (data/rulings): the Responses of one commit are "triggered in the order of that player's choice".
  it("are both offered when both can be used, and either may go first", () => {
    const tab = buildTable(base, { ring: "none", start: "quest", heroes: [{ code: ARAGORN, seat: 0 }, { code: THEODRED, seat: 0 }] });
    const aragorn = idsOf(tab, ARAGORN);
    const funded = { ...tab.state, cards: { ...tab.state.cards, [aragorn]: { ...tab.state.cards[aragorn]!, resources: 1 } } };
    const run = send(begin(funded), { type: "Commit", cardIds: [aragorn, idsOf(tab, THEODRED)] }, tab.ctx);
    expect(offered(run.state, tab).sort()).toEqual(["01001:response:1", "01002:response:1"]);
    const after = send(run, { type: "Trigger", cardId: aragorn, effectId: "01001:response:1", payments: [{ heroId: aragorn, amount: 1 }] }, tab.ctx);
    expect(offered(after.state, tab)).toEqual(["01002:response:1"]);
  });

  it("closes when nothing can be used, and a pass gives up the rest", () => {
    const tab = buildTable(base, { ring: "none", start: "quest", heroes: [{ code: ARAGORN, seat: 0 }, { code: THEODRED, seat: 0 }] });
    const run = send(begin(tab.state), { type: "Commit", cardIds: [idsOf(tab, ARAGORN), idsOf(tab, THEODRED)] }, tab.ctx);
    const passed = send(run, { type: "Pass" }, tab.ctx);
    expect(offered(passed.state, tab)).toEqual([]);
    expect(passed.state.window?.kind).not.toBe("response");
  });

  // Rulings 2.01 and 3.173 (data/rulings): a player commits all his characters at once and uses their Responses before the next player commits, so
  // the second player's Théodred comes too late to pay for the first player's Aragorn.
  it("are used before the next player commits, so a later player's Théodred cannot pay for Aragorn", () => {
    const tab = buildTable(base, { ring: "none", start: "quest", seats: 2, heroes: [{ code: ARAGORN, seat: 0 }, { code: THEODRED, seat: 1 }] });
    const aragorn = idsOf(tab, ARAGORN);
    const theodred = idsOf(tab, THEODRED);
    const commits = (state: ScenarioState) => legalIntents(state, tab.ctx).some((intent) => intent.type === "Commit");

    // With a resource of his own, Aragorn is asked at once, and Théodred's player cannot commit until that is answered.
    const funded = { ...tab.state, cards: { ...tab.state.cards, [aragorn]: { ...tab.state.cards[aragorn]!, resources: 1 } } };
    const asked = send(begin(funded), { type: "Commit", cardIds: [aragorn] }, tab.ctx);
    expect(offered(asked.state, tab)).toEqual(["01001:response:1"]);
    expect(commits(asked.state)).toBe(false);

    // With none, the window of his commit is gone when Théodred's player commits: the resource Théodred gives does not open it again.
    let run = send(begin(tab.state), { type: "Commit", cardIds: [aragorn] }, tab.ctx);
    expect(offered(run.state, tab)).toEqual([]);
    run = send(run, { type: "Pass" }, tab.ctx);
    expect(run.state.activeSeat).toBe(1);
    expect(commits(run.state)).toBe(true);
    run = send(run, { type: "Commit", cardIds: [theodred] }, tab.ctx);
    run = send(run, { type: "Trigger", cardId: theodred, effectId: "01002:response:1" }, tab.ctx);
    if (run.state.window?.kind === "choose") run = send(run, { type: "Choose", optionId: aragorn }, tab.ctx);
    expect(offered(run.state, tab)).toEqual([]);
    expect(run.state.cards[aragorn]?.exhausted).toBe(true);
  });
});
