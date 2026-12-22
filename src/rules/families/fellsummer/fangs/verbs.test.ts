// Rules: alep.faq-307014, alep.bree-landers-deck, alep.bree-landers-player, alep.previous-player, rr.travel, rr.search, rr.printed, rr.shadow-effects (data/rules/entries.json). The verbs of Fangs in the Dark and the records that lean on engine behaviour, on the
// scenario's real cards.
import { describe, expect, it } from "vitest";

import { tableFromLayout, type Layout } from "../../../../../test/harness/layout.ts";
import type { Instruction } from "../../../../catalog/boundary.ts";
import type { EngineStep } from "../../../core/intents.ts";
import { pileOf } from "../../../core/piles.ts";
import { destroyCard } from "../../../core/destroy.ts";
import { printedOf } from "../../../core/printed.ts";
import { sideBCode } from "../side-b.ts";
import { updateCard, type GameEvent, type ScenarioState } from "../../../core/state.ts";
import { spawn } from "../../../core/zones.ts";
import { settle } from "../../../engine/machine.ts";
import { reduce, type ReduceContext } from "../../../engine/reduce.ts";
import { pushEffectFrame } from "../../../interpret/effect-frames.ts";
import { fireForced } from "../../../windows/triggers.ts";
import { createBreeLandersDeck, dealBreeLanders } from "./deal.ts";
import { WOLFSBANE_JACK as JACK } from "./seat.ts";

const DECK = ["309053", "309054", "309055", "309056", "309057", "309058"];
const POST = "309063";
const MATRIARCH = "309061";
const WOLF = "309062";
const ORC = sideBCode("309060");

type Game = { state: ScenarioState; ctx: ReduceContext };

function table(layout: Layout = {}): Game {
  const made = tableFromLayout("fangs-in-the-dark", { setAside: ["309051", JACK, ...DECK], ...layout }, { extra: DECK });
  return { state: { ...createBreeLandersDeck(dealBreeLanders(made.state), made.ctx), window: null }, ctx: made.ctx };
}

const idOf = (state: ScenarioState, code: string): string => Object.values(state.cards).find((card) => card.code === code)!.id;
const codes = (state: ScenarioState, ids: readonly string[]): string[] => ids.map((id) => state.cards[id]!.code);
const jack = (state: ScenarioState): string => state.seats[state.ally!]!.heroes[0]!;

function run({ state, ctx }: Game, instructions: Instruction[], sourceId: string | null = null, actor = 0): ScenarioState {
  const steps: EngineStep[] = [];
  return settle(pushEffectFrame(state, { frame: "forced", sourceId, actor, peril: false, effectId: "test", instructions, cancel: null, blockCancel: null }, steps), ctx, steps);
}

// Jack with health to take both attacks and be read afterwards.
const sturdy = (ctx: ReduceContext): ReduceContext => ({ ...ctx, cards: new Map(ctx.cards).set(JACK, { ...ctx.cards.get(JACK)!, health: 100 }) });

function choose(state: ScenarioState, ctx: ReduceContext, optionId: string): ScenarioState {
  const result = reduce(state, { type: "Choose", optionId }, ctx);
  if (!result.ok) throw new Error(result.reason);
  return result.state;
}

function announce({ state, ctx }: Game, event: GameEvent): ScenarioState {
  const steps: EngineStep[] = [];
  return settle(fireForced(state, event, ctx, steps), ctx, steps);
}

describe("FangsRevealBree", () => {
  it("has the first player take one of the top two, which enters play, the other going to the bottom", () => {
    const made = table();
    const allies = ["309053", "309054"].map((code) => idOf(made.state, code));
    const deck = [...allies, ...pileOf(made.state, "breeLandersDeck").filter((id) => !allies.includes(id))];
    const game = { ...made, state: { ...made.state, piles: { ...made.state.piles, breeLandersDeck: deck } } };
    const asked = run(game, [{ verb: "FangsRevealBree", look: 2 }]);
    expect(asked.window?.kind === "choose" && asked.window.options).toEqual(deck.slice(0, 2));
    const state = choose(asked, game.ctx, deck[1]!);
    expect(state.cards[deck[1]!]).toMatchObject({ zone: "play", controller: state.ally, face: "up", temporary: true });
    expect(pileOf(state, "breeLandersDeck")).toEqual([...deck.slice(2), deck[0]]);
  });

  it("attaches an Item of the deck to Wolfsbane Jack as it enters play", () => {
    const game = table();
    const item = idOf(game.state, "309057");
    const top: Game = { ...game, state: { ...game.state, piles: { ...game.state.piles, breeLandersDeck: [item, ...pileOf(game.state, "breeLandersDeck").filter((id) => id !== item)] } } };
    const state = run(top, [{ verb: "FangsRevealBree", look: 1 }]);
    expect(state.cards[item]).toMatchObject({ zone: "attached", host: jack(state) });
  });
});

describe("FangsPickSeat and FangsEngagePrevious", () => {
  it("moves every engaged Wolf to the player before the acting one", () => {
    const game = table({ seats: 2, engaged: [{ code: WOLF, seat: 0 }, { code: MATRIARCH, seat: 1 }] });
    const ally = game.state.ally!;
    const state = run(game, [{ verb: "FangsEngagePrevious", trait: "Wolf" }], null, 0);
    expect(codes(state, state.seats[ally]!.engaged).sort()).toEqual([MATRIARCH, WOLF]);
    expect(state.seats[0].engaged).toEqual([]);
  });

  it("names the Bree-landers player", () => {
    const state = run(table({ staging: [MATRIARCH] }), [{ verb: "FangsPickSeat", which: "breeLanders" }, { verb: "ActAs", who: "pickedPlayer" }, { verb: "Pick", pick: { type: "enemy", control: "any", stagingOnly: true } }, { verb: "AttackFromStaging" }]);
    expect(state.pendingAttack?.seat).toBe(state.ally);
  });
});

describe("Girdley Island (309060)", () => {
  const explored = (): Game => {
    // Pack Matriarch prints no shadow effect.
    const game = table({ active: "309060", deck: [MATRIARCH, POST] });
    const island = idOf(game.state, "309060");
    return { ...game, state: announce(game, { trigger: "activeExplored", seat: null, cardId: island }) };
  };

  it("turns into Orc-eyes in the staging area, not immune, and he attacks the Bree-landers", () => {
    const { state, ctx } = explored();
    const orc = idOf(state, ORC);
    expect(state.cards[orc]).toMatchObject({ zone: "staging", face: "B" });
    const printed = printedOf(ctx.cards, ORC);
    expect([printed.type, printed.health, printed.victory, printed.keywords.immuneToPlayerCardEffects]).toEqual(["enemy", 9, 5, false]);
    expect(state.pendingAttack).toMatchObject({ enemyId: orc, seat: state.ally });
  });

  it("makes one additional attack, the attack after its shadow card having none of its own", () => {
    let { state, ctx } = explored();
    ctx = sturdy(ctx);
    const orc = state.pendingAttack!.enemyId;
    const attack = printedOf(ctx.cards, ORC).attack!;
    let attacks = 0;
    for (let guard = 0; guard < 20 && state.pendingAttack; guard += 1) {
      const defense = state.window?.kind === "defense";
      if (defense) attacks += 1;
      if (defense && attacks === 2) expect(state.cards[orc]?.shadowId ?? null).toBeNull();
      const result = reduce(state, defense ? { type: "Undefended", heroId: jack(state) } : { type: "Pass" }, ctx);
      if (!result.ok) throw new Error(result.reason);
      state = result.state;
    }
    expect(attacks).toBe(2);
    expect(state.cards[jack(state)]!.damage).toBeGreaterThanOrEqual(2 * attack);
  });
});

describe("FangsSpendFromJack", () => {
  const withResources = (amount: number): Game => {
    const game = table({ staging: ["309064"], phase: "Travel" });
    return { ...game, state: updateCard(game.state, jack(game.state), { resources: amount }) };
  };

  it("pays the travel to Cliffs of Girdley from Jack's pool, and bars it with less than 2", () => {
    const poor = withResources(1);
    expect(run(poor, [{ verb: "FangsSpendFromJack", amount: 2 }]).cards[jack(poor.state)]!.resources).toBe(1);
    const rich = withResources(3);
    expect(run(rich, [{ verb: "FangsSpendFromJack", amount: 2 }]).cards[jack(rich.state)]!.resources).toBe(1);
  });
});

describe("FangsSearchHighestAttack", () => {
  it("has the player take one enemy of the highest printed Attack from the deck or discard pile into the staging area", () => {
    const game = table({ deck: [WOLF, POST], discard: [MATRIARCH] });
    const asked = run(game, [{ verb: "FangsSearchHighestAttack" }]);
    expect(asked.window?.kind === "choose" && codes(asked, asked.window.options).sort()).toEqual([MATRIARCH, WOLF]);
    const state = choose(asked, game.ctx, idOf(asked, MATRIARCH));
    expect(codes(state, state.staging)).toEqual([MATRIARCH]);
  });
});

describe("the Bree-landers cards and the clock", () => {
  it("cancels 1 damage of an undefended attack on Wolfsbane Jack with Wolf-biter (309058:A:3)", () => {
    const hit = (item: boolean): number => {
      const made = table();
      const ally = made.state.ally!;
      let state = made.state;
      if (item) state = run({ ...made, state: { ...state, piles: { ...state.piles, breeLandersDeck: [idOf(state, "309058")] } } }, [{ verb: "FangsRevealBree", look: 1 }]);
      const spawned = spawn(state, MATRIARCH, { zone: "engaged", seat: ally });
      const ctx = sturdy(made.ctx);
      state = run({ state: spawned.state, ctx }, [{ verb: "ImmediateAttack", shadow: false }], spawned.id, ally);
      for (let guard = 0; guard < 4 && state.window?.kind !== "defense"; guard += 1) {
        const passed = reduce(state, { type: "Pass" }, ctx);
        if (!passed.ok) throw new Error(passed.reason);
        state = passed.state;
      }
      const result = reduce(state, { type: "Undefended", heroId: jack(state) }, ctx);
      if (!result.ok) throw new Error(result.reason);
      return result.state.cards[jack(result.state)]!.damage;
    };
    expect(hit(false) - hit(true)).toBe(1);
  });

  it("is lost when a blanked Wolfsbane Jack leaves play (alep.faq-307014)", () => {
    const made = table();
    const bree = jack(made.state);
    const blank: ScenarioState = { ...made.state, modifiers: [...made.state.modifiers, { instanceId: bree, sourceId: bree, stat: "blankText", amount: 1, until: "endOfRound" }] };
    expect(destroyCard(blank, bree, made.ctx.cards, [])).toMatchObject({ lost: true, lossReason: "Wolfsbane Jack left play" });
  });

  it("is lost when the last time counter leaves Follow the Trail", () => {
    const game = table({ staging: ["309059"] });
    const state = announce(game, { trigger: "lastTimeCounterRemoved", seat: null, subject: idOf(game.state, "309059") });
    expect(state).toMatchObject({ lost: true, lossReason: "The last time counter was removed from Follow the Trail" });
  });

  it("is won with Orc-eyes and Pack Matriarch in the victory display", () => {
    const game = table({ stage: "309073", victory: ["309060", MATRIARCH] });
    const orc = idOf(game.state, "309060");
    const state = settle(updateCard(game.state, orc, { code: ORC, face: "B" }), game.ctx, []);
    expect(state.stageCleared).toBe(true);
  });

  it("deals nothing of the Bree-landers to an empty deck", () => {
    const game = table({ setAside: ["309051", JACK] });
    const spawned = spawn(game.state, WOLF, { zone: "staging" }).state;
    expect(run({ ...game, state: spawned }, [{ verb: "FangsRevealBree", look: 2 }]).window?.kind).not.toBe("choose");
  });
});

describe("a discard and the victory display", () => {
  // rr.victory: a location goes to the victory display when it is "defeated or explored"; Caught in the Trap only discards it (309073:A:1).
  it("309073:A:1 discards an active Ancient Dwarven Post to the encounter discard pile", () => {
    const game = table({ stage: "309073", active: POST, setAside: ["309051", JACK, ...DECK, "309060", MATRIARCH] });
    const record = game.ctx.effects.find((effect) => effect.id === "309073:whenRevealed:1")!;
    const state = run(game, [...record.instructions]);
    expect(state.cards[idOf(state, POST)]!.zone).toBe("encounterDiscard");
  });

  it("309063 explored goes to the victory display", () => {
    const game = table({ active: POST });
    const state = destroyCard(game.state, idOf(game.state, POST), game.ctx.cards, [], true);
    expect(state.cards[idOf(state, POST)]!.zone).toBe("victory");
  });
});
