// Rules: rr.cancel (data/rules/entries.json). Once an effect is canceled, no further cancel is offered against it; a cancel of damage takes no more than is left.
import { describe, expect, it } from "vitest";

import type { PlayerIntent } from "../../core/intents.ts";
import { idOf, idsOf, legalIntents, opened, send, tableFromLayout, type Layout, type LayoutTable, type Run } from "../../../../test/harness/scene-kit.ts";

const table = (layout: Layout) => tableFromLayout("passage-through-mirkwood", layout, { extra: [...(layout.heroes ?? []), ...(layout.play ?? []), ...(layout.hand ?? []), ...(layout.staging ?? []), ...(layout.active ? [layout.active] : []), ...(layout.attached ?? []).map((one) => one.code)].map(codeOf) });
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

const trigger = (made: LayoutTable, run: Run, cardId: string, effectId: string, payments: { heroId: string; amount: number }[] = []): Run => send(run, { type: "Trigger", cardId, effectId, payments } as PlayerIntent, made.ctx);

describe("a second cancel of canceled When Revealed effects", () => {
  const TEST_OF_WILL = "01050:response:1";

  it("is not offered for a second A Test of Will, in the same hand or the other seat's", () => {
    for (const seat of [0, 1]) {
      const made = table({ seats: 2, phase: "Quest", heroes: [{ code: "01007", seat: 0, resources: 3 }, { code: "01009", seat: 1, resources: 3 }], hand: ["01050", { code: "01050", seat }], deck: ["01076", "01096"] });
      const asked = toResponse(made);
      expect(offered(made, asked)).toContain(TEST_OF_WILL);
      const first = idsOf(asked.state, "01050")[0] ?? "";
      const done = trigger(made, asked, first, TEST_OF_WILL, [{ heroId: idOf(asked.state, "01007"), amount: 1 }]);
      // Peril and surge aside, nothing is left of the effects to cancel: no window holds the second copy.
      expect(offered(made, done)).not.toContain(TEST_OF_WILL);
      expect(done.state.window?.kind).not.toBe("response");
    }
  });

  it("is not offered to another cancel card either (Eleanor after A Test of Will)", () => {
    const made = table({ phase: "Quest", heroes: [{ code: "01007", seat: 0, resources: 3 }, "01008"], hand: ["01050"], deck: ["01093", "01096"] });
    const asked = toResponse(made);
    expect(offered(made, asked)).toEqual(expect.arrayContaining([TEST_OF_WILL, "01008:response:1"]));
    const done = trigger(made, asked, idOf(asked.state, "01050"), TEST_OF_WILL, [{ heroId: idOf(asked.state, "01007"), amount: 1 }]);
    expect(offered(made, done)).not.toContain("01008:response:1");
  });
});

describe("a second cancel of a whole revealed card", () => {
  it("is not offered once Frodo Baggins has canceled it (Fatty Bolger)", () => {
    const made = table({ phase: "Quest", heroes: [{ code: "141001", seat: 0, resources: 1 }, "301001"], attached: [{ code: "21001", to: "141001" }], deck: ["01096", "01096"] });
    const asked = toResponse(made);
    expect(offered(made, asked)).toEqual(expect.arrayContaining(["141001:response:1", "301001:response:1"]));
    const done = trigger(made, asked, idOf(asked.state, "141001"), "141001:response:1", [{ heroId: idOf(asked.state, "141001"), amount: 1 }]);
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
    run = trigger(made, run, first ?? "", GUARD);
    expect(run.state.cards[gimli]?.damage).toBe(2);
    run = trigger(made, run, second ?? "", GUARD);
    expect(run.state.cards[gimli]?.damage).toBe(1);
    expect(offered(made, run)).not.toContain(GUARD);
    expect(run.state.cards[third ?? ""]?.exhausted).toBe(false);
  });
});

// faq.cancel-encounter-card: nothing that would answer the canceled card's reveal can be triggered, a Response that only reacts included.
describe("a Response to the reveal of a canceled encounter card", () => {
  const frodo = (made: LayoutTable, run: Run) => trigger(made, run, idOf(run.state, "141001"), "141001:response:1", [{ heroId: idOf(run.state, "141001"), amount: 1 }]);
  const RING = { code: "21001", to: "141001" };

  it("is not offered for a canceled location (Strider's Path, Old Forest Road)", () => {
    const made = table({ phase: "Quest", heroes: [{ code: "141001", seat: 0, resources: 2 }, { code: "01012", seat: 0, resources: 1 }], attached: [RING], hand: ["02009"], deck: ["01099", "01096", "01096", "01096", "01096", "01096"] });
    const asked = toResponse(made);
    expect(offered(made, asked)).toEqual(expect.arrayContaining(["141001:response:1", "02009:response:1"]));
    const done = frodo(made, asked);
    expect(offered(made, done)).not.toContain("02009:response:1");
    expect(done.state.cards[idOf(done.state, "01099")]?.zone).toBe("encounterDeck");
  });

  it("is not offered for a canceled enemy (Merry, Dol Guldur Orcs)", () => {
    const made = table({ phase: "Quest", heroes: [{ code: "141001", seat: 0, resources: 2 }, "10001"], attached: [RING], deck: ["01089", "01095", "01095", "01095", "01095", "01095"] });
    const asked = toResponse(made);
    expect(offered(made, asked)).toEqual(expect.arrayContaining(["141001:response:1", "10001:response:1"]));
    expect(offered(made, frodo(made, asked))).not.toContain("10001:response:1");
  });

  // The engine asks for the reveal's Responses before the When Revealed cancel, so the reveal frame is marked here by hand.
  it("stays when only the When Revealed effects are canceled, since the card was still revealed (faq.cancel-encounter-effect)", () => {
    const made = table({ phase: "Quest", heroes: [{ code: "01007", seat: 0, resources: 3 }, "10001"], deck: ["01089", "01096"] });
    const asked = toResponse(made);
    const stack = asked.state.stack.map((frame) => (frame.data.kind === "reveal" ? { ...frame, data: { ...frame.data, effectCanceled: true as const } } : frame));
    expect(offered(made, { ...asked, state: { ...asked.state, stack } })).toContain("10001:response:1");
    const canceled = asked.state.stack.map((frame) => (frame.data.kind === "reveal" ? { ...frame, data: { ...frame.data, canceled: true } } : frame));
    expect(offered(made, { ...asked, state: { ...asked.state, stack: canceled } })).not.toContain("10001:response:1");
  });
});

describe("a Response to a canceled shadow effect", () => {
  const SHIELD = "19118:response:1";

  // Dol Guldur Orcs attack with another of them as the shadow card; Hasty Stroke and Round Shield are both asked for.
  // The table opens in the encounter phase, so that combat deals the shadow card.
  function attacked(active?: string): { made: LayoutTable; run: Run } {
    const made = table({ phase: "Encounter", heroes: [{ code: "01004", seat: 0 }, { code: "01009", seat: 0, resources: 2 }], attached: [{ code: "19118", to: "01004" }], hand: ["01048"], engaged: ["01089"], ...(active ? { active } : {}), deck: ["01089", "01096"] });
    let run = send(opened(made), { type: "DeclineEngage" }, made.ctx);
    run = send(run, { type: "DeclareDefender", defenderId: idOf(run.state, "01004") } as PlayerIntent, made.ctx);
    return { made, run };
  }

  it("is not offered for Round Shield once Hasty Stroke has canceled the effect", () => {
    const { made, run } = attacked();
    expect(offered(made, run)).toEqual(expect.arrayContaining(["01048:response:1", SHIELD]));
    const done = trigger(made, run, idOf(run.state, "01048"), "01048:response:1", [{ heroId: idOf(run.state, "01009"), amount: 1 }]);
    expect(offered(made, done)).not.toContain(SHIELD);
    expect(done.state.cards[idOf(done.state, "19118")]?.exhausted).toBe(false);
  });

  it("stays for Round Shield when the effect cannot be canceled (The Eaves of Mirkwood, 41010)", () => {
    const { made, run } = attacked("41010");
    expect(offered(made, run)).not.toContain("01048:response:1");
    expect(offered(made, run)).toContain(SHIELD);
  });
});

describe("a cancel that is still legal", () => {
  it("is offered again when Fire-filled Trench canceled the first cancel (145048)", () => {
    const made = table({ phase: "Quest", heroes: [{ code: "01007", seat: 0, resources: 3 }], hand: ["01050", "01050"], staging: ["145048"], deck: ["01093", "01096"] });
    const asked = toResponse(made);
    const [first] = idsOf(asked.state, "01050");
    const done = trigger(made, asked, first ?? "", "01050:response:1", [{ heroId: idOf(asked.state, "01007"), amount: 1 }]);
    expect(offered(made, done)).toContain("01050:response:1");
  });

  it("is offered to the other seat while damage is left (Honour Guard)", () => {
    const made = table({ seats: 2, phase: "Combat", heroes: [{ code: "01004", seat: 0 }, { code: "01009", seat: 1 }], engaged: ["01089"], play: [{ code: "10004", seat: 0 }, { code: "10004", seat: 1 }], deck: ["01096", "01096"] });
    // Both players pass the action window before the enemy attacks.
    let run = send(send(opened(made), { type: "Pass" }, made.ctx), { type: "Pass" }, made.ctx);
    const gimli = idOf(run.state, "01004");
    run = send(run, { type: "Undefended", heroId: gimli }, made.ctx);
    const [first, second] = idsOf(run.state, "10004");
    run = trigger(made, run, first ?? "", "10004:response:1");
    expect(offered(made, run)).toContain("10004:response:1");
    run = trigger(made, run, second ?? "", "10004:response:1");
    expect(run.state.cards[gimli]?.damage).toBe(0);
  });
});
