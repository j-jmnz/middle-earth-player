// Rules: mec109.multiple-staging-areas, mec109.archery, mec109.toughness, rr.travel, rr.explored, rr.attachment-cards (data/rules/entries.json); ledger lines 906602:A:2, 906604:A:1, 906604:A:2, 906605:A:1, 906605:A:2, 906606:A:2, 906607:A:2.
// What a spec row cannot express on the Breaking of the Fellowship Nightmare deck: the staging areas once the stages are separate, a choice of X, a game over several steps. Each test starts its title with the line id it covers.
import { beforeAll, describe, expect, it } from "vitest";

import { expireModifiers } from "../../../rules/core/state.ts";
import { rowProblems, attack, flag } from "../../../../test/harness/card-spec.ts";
import { EFFECTS } from "../../../effects/index.ts";
import { printedOf } from "../../../rules/core/printed.ts";
import { archeryTotal } from "../../../rules/combat/archery.ts";
import { pickCandidates } from "../../../rules/interpret/pick.ts";
import { stageCapOf } from "../../../rules/families/mordor/stage-cap.ts";
import { areaOf } from "../../../rules/families/breaking/areas.ts";
import { toughnessOf } from "../../../rules/core/keywords.ts";
import { moveCard, spawn } from "../../../rules/core/zones.ts";
import { fireForced } from "../../../rules/windows/triggers.ts";
import { loadPrinted } from "../../../../test/harness/catalog.ts";
import { first } from "../../../../test/harness/scene-kit.ts";
import { eventFrozen } from "../../../rules/families/breaking/conditions.ts";
import { expectOk } from "../../../rules/core/test-fixture.ts";
import { runInstruction } from "../../../rules/interpret/interpret.ts";
import { reduce } from "../../../rules/engine/reduce.ts";
import { pushCardEffects } from "../../../rules/interpret/effect-frames.ts";
import { recordOf, fire as fireBreaking, loadBreakingWorld, makeBreaking, settled, type BreakingWorld } from "../../../../test/scenarios/breaking-of-the-fellowship/scene.ts";

const BREAKING = ["906602", "906603", "906604", "906605", "906606", "906607", "906608"];
let breaking: BreakingWorld;

beforeAll(async () => {
  breaking = await loadBreakingWorld();
  for (const [code, card] of await loadPrinted(BREAKING)) breaking.cards.set(code, card);
}, 60_000);

describe("Breaking of the Fellowship Nightmare: stages and areas", () => {
  const separate = (layout: Parameters<typeof makeBreaking>[1] = {}) => makeBreaking(breaking, { seats: 2, stage: "separate", phase: "Quest", ...layout });

  it("906604:A:1 caps the stage of the area that holds Langflood River, and no other", () => {
    const table = separate({ areas: [["906604"], []] });
    const stages = table.state.seats.map((seat) => seat.stage ?? "");
    expect(stageCapOf(table.state, stages[0] ?? "")?.cap).toBe(4);
    expect(stageCapOf(table.state, stages[1] ?? "")).toBeNull();
  });

  it("906604:A:2 adds an explored Langflood River to the staging area to the left of the area it was the active location of", () => {
    const table = separate({ active: [null, "906604"] });
    const river = first(table.state, "906604");
    const gone = settled(table, moveCard(table.state, river, { zone: "encounterDiscard" }));
    expect(gone.cards[river]?.leftArea).toBe(1);
    const moved = settled(table, fireForced({ ...gone, window: null }, { trigger: "leftPlay", seat: null, cardId: river, explored: true }, table.ctx, []));
    expect(areaOf(moved, river)).toBe(0);
    expect(moved.cards[river]?.zone).toBe("staging");
  });

  it("906605:A:1 gives the Uruk-hai at the stage of Western Emyn Muil Toughness 1, and only those", () => {
    const table = separate({ areas: [["906605", "906603"], ["906603"]] });
    const [near, far] = table.state.seats.map((seat) => seat.staging.find((id) => table.state.cards[id]?.code === "906603") ?? "");
    const read = (id: string) => toughnessOf(table.state, id, printedOf(table.ctx.cards, "906603"));
    expect(read(near ?? "")).toBe(3);
    expect(read(far ?? "")).toBe(2);
  });

  it("906605:A:2 picks the enemy with the highest Toughness in the staging area, and none with no enemy there", () => {
    const table = separate({ areas: [["906605", "906603", "906602"], []] });
    const pick = { type: "enemy", control: "any", stagingOnly: true, highestToughness: true } as const;
    const found = pickCandidates(table.state, pick, 0, [], first(table.state, "906605"), table.ctx).map((id) => table.state.cards[id]?.code);
    expect(found).toEqual(["906603"]);
    expect(pickCandidates(table.state, pick, 1, [], first(table.state, "906605"), table.ctx)).toEqual([]);
  });

  it("906602:A:2 deals 2 damage to a character of each player at its stage only", () => {
    const table = separate({ areas: [["906602"], []] });
    const archer = first(table.state, "906602");
    const done = fireBreaking(table, table.state, archer, "906602:forced:1", [], "forced");
    const damage = (seat: number) => (seat === 0 ? [...(table.heroes[0] ?? []), table.frodo] : (table.heroes[1] ?? [])).reduce((sum, id) => sum + (done.cards[id]?.damage ?? 0), 0);
    expect(damage(0)).toBe(2);
    expect(damage(1)).toBe(0);
    const shared = makeBreaking(breaking, { seats: 2, staging: ["906602"], phase: "Quest", frodo: false });
    const both = fireBreaking(shared, shared.state, first(shared.state, "906602"), "906602:forced:1", [], "forced");
    const total = [...shared.heroes[0] ?? [], ...shared.heroes[1] ?? []].reduce((sum, id) => sum + (both.cards[id]?.damage ?? 0), 0);
    expect(total).toBe(4);
  });

  it("906606:A:2 adds 6 to the archery total of the revealing player's stage, and X discarded cards take X off", () => {
    const table = separate({ areas: [[], []] });
    const card = spawn(table.state, "906606", { zone: "staging" }).state;
    const id = first(card, "906606");
    const raised = fireBreaking(table, card, id, "906606:whenRevealed:1", []);
    expect(archeryTotal(raised, table.ctx.cards, 0)).toBe(6);
    expect(archeryTotal(raised, table.ctx.cards, 1)).toBe(0);
    expect(raised.modifiers.some((modifier) => modifier.stat === "archeryBonus" && modifier.amount === 6)).toBe(true);
  });

  it("906606:A:2 lets each player at the stage discard X cards from his hand to take X off", () => {
    const table = separate({ areas: [[], []] });
    let state = spawn(spawn(spawn(table.state, "906606", { zone: "staging" }).state, "filler", { zone: "hand", seat: 0 }).state, "filler", { zone: "hand", seat: 0 }).state;
    const id = first(state, "906606");
    state = settled(table, pushCardEffects({ ...state, window: null }, "whenRevealed", id, 0, false, [recordOf("906606:whenRevealed:1")], table.ctx, []));
    state = settled(table, expectOk(reduce(state, { type: "Choose", optionId: "x2" }, table.ctx)).state);
    expect(state.seats[0]?.hand).toHaveLength(0);
    expect(archeryTotal(state, table.ctx.cards, 0)).toBe(4);
  });

  it("906607:A:2 raises the threat of each player at its stage and moves the enemies of that area to the first player's", () => {
    const table = separate({ areas: [[], ["906603", "906603"]] });
    const stage = table.state.seats[1]?.stage ?? "";
    const withCard = spawn(table.state, "906607", { zone: "attached" }).state;
    const hunting = first(withCard, "906607");
    const attached = settled(table, { ...withCard, cards: { ...withCard.cards, [hunting]: { ...withCard.cards[hunting]!, host: stage } } });
    const done = fireBreaking(table, attached, hunting, "906607:forced:1", [], "forced");
    expect(done.seats[1]?.threat).toBe((table.state.seats[1]?.threat ?? 0) + 2);
    expect(done.seats[0]?.threat).toBe(table.state.seats[0]?.threat);
    expect(done.seats[0]?.staging.map((id) => done.cards[id]?.code).sort()).toEqual(["906603", "906603"]);
    expect(done.cards[hunting]?.zone).not.toBe("attached");
  });
});

describe("Breaking of the Fellowship Nightmare: what a spec row cannot show", () => {
  const separate = (layout: Parameters<typeof makeBreaking>[1] = {}) => makeBreaking(breaking, { seats: 2, stage: "separate", phase: "Quest", ...layout });
  const damageOf = (table: ReturnType<typeof separate>, state: typeof table.state, seat: number) => (seat === 0 ? [...(table.heroes[0] ?? []), table.frodo] : (table.heroes[1] ?? [])).reduce((sum, id) => sum + (state.cards[id]?.damage ?? 0), 0);
  // Runs the verb for the card, and answers each choice with its first option.
  const run = (table: ReturnType<typeof separate>, state: typeof table.state, instruction: Parameters<typeof runInstruction>[1], sourceId: string, seat = 0) => {
    let current = settled(table, runInstruction({ ...state, window: null }, instruction, { seat, sourceId }, table.ctx, []));
    for (let at = 0; current.window?.kind === "choose" && at < 30; at += 1) current = settled(table, expectOk(reduce(current, { type: "Choose", optionId: current.window.options[0] ?? "" }, table.ctx)).state);
    return current;
  };

  it("906602:A:2 fires for an engaged Isengard Archer moved back to the first player's staging area, and for one moved from another area", () => {
    const engaged = separate({ areas: [[], []], engaged: [{ code: "906602", seat: 1 }] });
    const back = run(engaged, engaged.state, { verb: "MoveToFirstStaging" }, first(engaged.state, "906602"), 1);
    expect(areaOf(back, first(back, "906602"))).toBe(0);
    expect(damageOf(engaged, back, 0)).toBe(2);
    expect(damageOf(engaged, back, 1)).toBe(0);
    const apart = separate({ areas: [[], ["906602"]] });
    const moved = run(apart, apart.state, { verb: "MoveToFirstStaging" }, first(apart.state, "906602"), 1);
    expect(damageOf(apart, moved, 0)).toBe(2);
    expect(damageOf(apart, moved, 1)).toBe(0);
  });

  it("906602:A:2 does not fire for an Isengard Archer that already lies in the first player's staging area", () => {
    const table = separate({ areas: [["906602"], []] });
    const done = run(table, table.state, { verb: "MoveToFirstStaging" }, first(table.state, "906602"));
    expect(damageOf(table, done, 0)).toBe(0);
  });

  it("906604:A:2 leaves an explored Langflood River in the encounter discard pile while the stages are not separate", () => {
    const table = makeBreaking(breaking, { seats: 2, stage: 2, phase: "Quest", discard: ["906604"] });
    const river = first(table.state, "906604");
    const done = run(table, table.state, { verb: "MoveToLeftArea" }, river);
    expect(done.cards[river]?.zone).toBe("encounterDiscard");
  });

  it("906605:A:1 gives Toughness 1 to an Uruk-hai engaged with a player at the stage of Western Emyn Muil, and not to one engaged with a player at another stage", () => {
    const table = separate({ areas: [["906605"], []], engaged: [{ code: "906603", seat: 0 }, { code: "906603", seat: 1 }] });
    const [near, far] = table.state.seats.map((seat) => seat.engaged.find((id) => table.state.cards[id]?.code === "906603") ?? "");
    const read = (id: string) => toughnessOf(table.state, id, printedOf(table.ctx.cards, "906603"));
    expect(read(near ?? "")).toBe(3);
    expect(read(far ?? "")).toBe(2);
  });

  it("906608:A:2 bars every player from playing an event, a player at another stage included, until the end of the round", () => {
    const table = separate({ areas: [[], []] });
    const withEvent = spawn(spawn(table.state, "filler", { zone: "hand", seat: 0 }).state, "filler", { zone: "hand", seat: 1 }).state;
    const [mine, theirs] = [withEvent.seats[0]?.hand[0] ?? "", withEvent.seats[1]?.hand[0] ?? ""];
    expect(eventFrozen(withEvent, mine, 0, table.ctx.cards)).toBe(false);
    const card = spawn(withEvent, "906608", { zone: "staging" });
    const done = fireBreaking(table, card.state, card.id, "906608:whenRevealed:1");
    expect(eventFrozen(done, mine, 0, table.ctx.cards)).toBe(true);
    expect(eventFrozen(done, theirs, 1, table.ctx.cards)).toBe(true);
  });

  it("906606:A:2 asks only the revealing player for X, even when another player shares his stage", () => {
    const shared = makeBreaking(breaking, { seats: 2, staging: ["906606"], phase: "Quest", frodo: false });
    let state = spawn(spawn(spawn(shared.state, "filler", { zone: "hand", seat: 0 }).state, "filler", { zone: "hand", seat: 1 }).state, "filler", { zone: "hand", seat: 1 }).state;
    const id = first(state, "906606");
    state = settled(shared, pushCardEffects({ ...state, window: null }, "whenRevealed", id, 0, false, [recordOf("906606:whenRevealed:1")], shared.ctx, []));
    expect(state.window?.kind).toBe("choose");
    state = settled(shared, expectOk(reduce(state, { type: "Choose", optionId: "x1" }, shared.ctx)).state);
    expect(state.window?.kind).not.toBe("choose");
    expect(state.seats[0]?.hand).toHaveLength(0);
    expect(state.seats[1]?.hand).toHaveLength(2);
  });
});

describe("Breaking of the Fellowship Nightmare: durations that end with the round", () => {
  it("906606:A:2 adds 6 to the archery total until the end of the round, and the end of the round takes it off again", () => {
    const table = makeBreaking(breaking, { seats: 2, stage: "separate", phase: "Quest", areas: [[], []] });
    const card = spawn(table.state, "906606", { zone: "staging" }).state;
    const raised = fireBreaking(table, card, first(card, "906606"), "906606:whenRevealed:1", []);
    expect(archeryTotal(raised, table.ctx.cards, 0)).toBe(6);
    expect(archeryTotal(expireModifiers(raised, ["endOfRound"]), table.ctx.cards, 0)).toBe(0);
  });

  it("906608:A:3 keeps the defending character from readying until the end of the round, and the next round it readies", () => {
    const row = { line: "906608:A:3", layout: {}, act: attack("f3", { shadow: "906608" }), expect: flag("dh1", "cannotReady") };
    expect(rowProblems("breaking-of-the-fellowship", row, EFFECTS)).toEqual([]);
    const over = { ...row, act: [row.act, { act: "endRound" as const }], expect: flag("dh1", "cannotReady", false) };
    expect(rowProblems("breaking-of-the-fellowship", over, EFFECTS)).toEqual([]);
  });
});
