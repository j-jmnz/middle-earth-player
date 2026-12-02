// Rules: mec108.captured-deck, mec108.captured-cards, mec108.capture-x, mec108.create-staging-area, rr.limits, rr.then, rr.first-player, rr.cannot (data/rules/entries.json); ledger lines 904102:A:2, 904103:A:1, 904103:A:2, 904104:A:1, 904104:A:2, 904105:A:1, 904105:A:2, 904105:A:3, 904106:A:2, 904107:A:1, 904108:A:1, 904108:A:2, 904108:A:3.
// Card specs and tests of the Escape from Mount Gram Nightmare deck (9041) that need a game moment: the cards captured underneath a card (spawned in the zone `captured`), and two players in separate staging areas (the game as the Setup leaves it).
// Each test title starts with the line it proves; `cardSpecs` runs each row again without the records of its line and fails a row that still passes.
import { beforeAll, describe, expect, it } from "vitest";

import { announce, answer, cardSpecs, count, reveal, threat, type Row } from "../../../../test/harness/card-spec.ts";
import type { PrintedCard } from "../../../rules/core/printed.ts";
import { modifiedStat } from "../../../rules/core/keywords.ts";
import { flagged, updateCard, type ScenarioState } from "../../../rules/core/state.ts";
import type { ReduceContext } from "../../../rules/engine/reduce.ts";
import { legalIntents, reduce } from "../../../rules/engine/reduce.ts";
import { settle } from "../../../rules/engine/machine.ts";
import { expectOk } from "../../../rules/core/test-fixture.ts";
import { attachTo, moveCard, spawn } from "../../../rules/core/zones.ts";
import { capturedDeck, capturedUnder } from "../../../rules/families/captured/pile.ts";
import { handLimitOf } from "../../../rules/families/haradrim/hand.ts";
import { runInstruction } from "../../../rules/interpret/interpret.ts";
import { syncConstants } from "../../../rules/interpret/constants.ts";
import { idOf, opened, printedIn, resolveRecords, tableFromLayout } from "../../../../test/harness/scene-kit.ts";
import { begin as begun } from "../../../../test/scenarios/escape-from-mount-gram/begun.ts";
import { gramWorld } from "../../../../test/scenarios/escape-from-mount-gram/game.ts";

const table = (layout: Parameters<typeof tableFromLayout>[1] = {}) => tableFromLayout("escape-from-mount-gram", layout);
const focus = (seat: number, sourceId: string | null = null) => ({ seat, sourceId });

const VAULT = "904108";
const GOBLIN_PATROL = "904107";
const ROWS: readonly Row[] = [
  { line: "904107:A:1", name: "When Revealed: the player chooses 2 of 3 cards, they are captured under the quest and the cards left raise the threat", layout: { hand: ["ally", "ally", "ally"], deck: ["f0", "f0"] }, act: [reveal(GOBLIN_PATROL), answer("x2")], expect: [count("ally", "captured", 2), threat(29)] },
  { line: "904107:A:1", name: "When Revealed: capturing none keeps the hand and raises the threat by all of it", layout: { hand: ["ally", "ally", "ally"], deck: ["f0", "f0"] }, act: [reveal(GOBLIN_PATROL), answer("x0")], expect: [count("ally", "captured", 0), threat(31)] },
  { line: "904108:A:2", name: "Forced: after a card effect captures a card each player captures a random card of their hand under it", layout: { staging: [VAULT], hand: ["ally"] }, act: announce("cardCaptured"), expect: count("ally", "captured", 1) },
];
cardSpecs("escape-from-mount-gram", ROWS);

// A card with Capture X enters play from out of play: it captures the top X cards of the captured deck underneath it; a shorter deck gives what is left.
function enters(code: string, amount: number): void {
  const t = table({ setAside: [code] });
  const marker = t.ctx.effects.find((effect) => effect.cardCode === code && effect.timing === "constant" && effect.instructions.some((instruction) => instruction.verb === "Capture"));
  expect(marker?.instructions.find((instruction) => instruction.verb === "Capture")).toEqual({ verb: "Capture", amount });
  const deck = Array.from({ length: 6 }, () => "ally").reduce((next, code_) => {
    const made = spawn(next.state, code_, { zone: "captured", hostId: null, seat: 0 }, "down");
    return { state: made.state, ids: [...next.ids, made.id] };
  }, { state: t.state, ids: [] as string[] });
  const start = { ...deck.state, seats: deck.state.seats.map((seat, index) => (index === 0 ? { ...seat, captured: deck.ids } : seat)) as unknown as ScenarioState["seats"] };
  const id = idOf(start, code);
  const revealed = moveCard(start, id, { zone: "staging" });
  expect(capturedUnder(revealed, id)).toHaveLength(amount);
  expect(capturedDeck(revealed, 0)).toHaveLength(6 - amount);
}

describe("Capture X on the Nightmare cards", () => {
  it("904103:A:1 Prison Guard has Capture 1", () => enters("904103", 1));
  it("904104:A:1 Prison Cell has Capture 1", () => enters("904104", 1));
  it("904105:A:1 Torture Chamber has Capture 1", () => enters("904105", 1));
  it("904108:A:1 Raid Golfimbul's Vault has Capture 3", () => enters(VAULT, 3));
});

describe("Single-seat tests", () => {
  it("904105:A:2 Torture Chamber's quest points are twice the cards captured underneath it", () => {
    const t = table({ staging: ["904105"] });
    const chamber = idOf(t.state, "904105");
    const held = ["ally", "ally", "ally"].reduce((next, code) => spawn(next, code, { zone: "captured", hostId: chamber, seat: 0 }, "down").state, t.state);
    const synced = syncConstants(held, t.ctx);
    expect(modifiedStat(synced, synced.cards[chamber]!, "questPoints", t.ctx.cards)).toBe(6);
  });

  it("904103:A:2 the Action is not offered while no card is captured underneath Prison Guard, so its Limit is not spent for nothing", () => {
    const t = table({ phase: "Planning", engaged: ["904103"] });
    expect(legalIntents(opened(t, t.state).state, t.ctx).some((intent) => intent.type === "Trigger" && intent.effectId === "904103:action:1")).toBe(false);
  });

  it("904104:A:2 the Action is not offered while no card is captured underneath the active Prison Cell", () => {
    const t = table({ phase: "Planning", active: "904104" });
    expect(legalIntents(opened(t, t.state).state, t.ctx).some((intent) => intent.type === "Trigger" && intent.effectId === "904104:action:1")).toBe(false);
  });

  it("904108:A:3 each rescued Item goes to its owner's hand; the rest is discarded, a rescued hero included", () => {
    const t = table({ staging: [VAULT], nightmare: "904101" });
    const vault = idOf(t.state, VAULT);
    const ally = spawn(t.state, "10179", { zone: "captured", hostId: vault, seat: 0 }, "down");
    const item = spawn(ally.state, "10177", { zone: "captured", hostId: vault, seat: 0 }, "down");
    const hero = spawn(item.state, "dh3", { zone: "captured", hostId: vault, seat: 0 }, "down");
    const marked = updateCard(hero.state, hero.id, { heroSlot: 2 });
    const rescued = runInstruction(marked, { verb: "RescueUnder" }, focus(0, vault), t.ctx, []);
    expect(rescued.cards[hero.id]?.zone).toBe("heroes");
    const run = runInstruction(rescued, { verb: "DiscardRescuedExceptItems" }, focus(0, vault), t.ctx, []);
    expect(run.cards[ally.id]?.zone).toBe("discard");
    expect(run.cards[item.id]?.zone).toBe("hand");
    expect(run.cards[hero.id]?.zone).toBe("discard");
  });

  it("904108:A:2 a capture by stage 2A's second capture (a card effect, not the keyword) is announced to the Vault", () => {
    const t = table({ stage: "10039", staging: [VAULT, "10046"] });
    const deck = spawn(t.state, "ally", { zone: "captured", hostId: null, seat: 0 }, "down");
    const start = { ...deck.state, seats: deck.state.seats.map((seat, index) => (index === 0 ? { ...seat, captured: [deck.id] } : seat)) as unknown as ScenarioState["seats"] };
    const run = runInstruction(start, { verb: "CaptureFromDeck", amount: 1, end: "top", under: { code: "10046" } }, focus(0, start.questStage ?? ""), t.ctx, []);
    expect(capturedUnder(run, idOf(run, "10046"))).toHaveLength(1);
    expect(run.pendingEvents?.filter((event) => event.trigger === "cardCaptured")).toHaveLength(1);
  });
});

describe("Separate staging areas", () => {
  let ctx: ReduceContext;
  beforeAll(async () => {
    ctx = (await gramWorld("strong")).ctx;
    // The Nightmare cards are not in the standalone game's world: the table takes their printed text from data/cards.
    for (const code of ["904101", "904102", "904103", "904104", "904105", "904106"]) (ctx.cards as Map<string, PrintedCard>).set(code, printedIn("escape-from-mount-gram", code)!);
  }, 120_000);
  const two = () => begun(ctx, 2);
  // A card in the staging area of the seat, with its own Capture X cards removed and `owned` captured underneath it (code, owner seat).
  function hostWith(state: ScenarioState, seat: number, code: string, owned: readonly (readonly [string, number])[] = []): { state: ScenarioState; id: string } {
    const entered = spawn(state, code, { zone: "staging", area: seat }, "up");
    const bare = capturedUnder(entered.state, entered.id).reduce((next, taken) => moveCard(next, taken, { zone: "removed" }), entered.state);
    return { id: entered.id, state: owned.reduce((next, [held, owner]) => spawn(next, held, { zone: "captured", hostId: entered.id, seat: owner }, "down").state, bare) };
  }
  const withThreat = (state: ScenarioState, values: readonly [number, number]): ScenarioState => ({ ...state, seats: state.seats.map((seat, index) => ({ ...seat, threat: values[index] ?? seat.threat })) as unknown as ScenarioState["seats"] });

  it("904103:A:2 and 904104:A:2 only the players sharing the card's staging area raise their threat by the rescued card's printed cost", () => {
    const base = withThreat(two(), [30, 30]);
    const guard = hostWith(base, 0, "904103", [["10179", 0]]);
    const run = runInstruction(guard.state, { verb: "RescueRandomUnder", raiseByCost: true }, focus(0, guard.id), ctx, []);
    expect(run.seats[0].threat).toBe(32);
    expect(run.seats[1].threat).toBe(30);
    const cell = hostWith(base, 1, "904104", [["10179", 1]]);
    const second = runInstruction(cell.state, { verb: "RescueRandomUnder", raiseByCost: true }, focus(1, cell.id), ctx, []);
    expect(second.seats[0].threat).toBe(30);
    expect(second.seats[1].threat).toBe(32);
  });

  it("904105:A:3 only the exhausted characters of the players sharing Torture Chamber's staging area take 1 damage", () => {
    const base = two();
    const chamber = hostWith(base, 0, "904105");
    const exhaust = (state: ScenarioState, seat: number): ScenarioState => updateCard(state, state.seats[seat]!.heroes[0]!, { exhausted: true });
    const both = { ...exhaust(exhaust(chamber.state, 0), 1), phase: "Combat" as const };
    const run = resolveRecords(both, ctx, "904105", "forced", chamber.id, undefined, true, 0).state;
    expect(run.cards[both.seats[0].heroes[0]!]?.damage).toBe(1);
    expect(run.cards[both.seats[1].heroes[0]!]?.damage ?? 0).toBe(0);
  });

  it("904106:A:2 Cruel Torment's hand limit of 6 binds only the players at the stage it is attached to", () => {
    const base = two();
    const torment = spawn(base, "904106", { zone: "attached" }, "up");
    const stage = base.seats[0]!.stage!;
    const attached = syncConstants(attachTo(torment.state, torment.id, stage), ctx);
    expect(flagged(attached, "table", "handLimit")).toBe(true);
    expect(handLimitOf(attached, 0)).toBe(6);
    expect(handLimitOf(attached, 1)).toBe(0);
  });

  it("904102:A:2 Jailor Gornákh attacks each owner of a rescued card once, also while he is engaged with another player", () => {
    // The Nightmare setup card is in the game: the rescue notes its owners only then.
    const base = spawn(two(), "904101", { zone: "nightmare" }, "up").state;
    const jailor = hostWith(base, 0, "904102", [["10179", 1], ["10178", 1], ["10176", 0]]);
    const engaged = { ...moveCard(jailor.state, jailor.id, { zone: "engaged", seat: 0 }), firstPlayer: 0 };
    const rescued = runInstruction(engaged, { verb: "RescueUnder" }, focus(0, jailor.id), ctx, []);
    expect(rescued.rescuedOwners).toEqual([0, 1]);
    // The rescue announces itself: Jailor's Forced effect answers the event.
    const made = { state: settle({ ...rescued, window: null }, ctx, []) };
    // Each attack is left undefended in turn: the seats attacked are the seats of the defense windows.
    const attacked: (number | undefined)[] = [];
    let run = made.state;
    for (let guard = 0; guard < 8 && run.window?.kind === "defense"; guard += 1) {
      attacked.push(run.pendingAttack?.seat);
      run = expectOk(reduce(run, { type: "Undefended", heroId: run.seats[run.pendingAttack?.seat ?? 0]!.heroes[0] ?? "" }, ctx)).state;
    }
    expect(attacked).toEqual([0, 1]);
  });
});
