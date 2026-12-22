// Rules: alep.bree-landers-player, alep.bree-landers-deck, rr.sentinel, rr.defending-player, rr.player-elimination, mec108.time-x (data/rules/entries.json). Fangs in the Dark played through, its ways to be lost, and what the first
// player may do to keep Wolfsbane Jack out of harm. The goldens (golden.test.ts) pin whole games of the auto-player; the heroes here are big enough to win, to show the scenario can be won from stage 1.
import { describe, expect, it } from "vitest";

import { bree, effect, give, go, id, jack, legal, refusal, type Game } from "../../../../test/scenarios/fangs-in-the-dark/table.ts";
import { fangsStart, fangsWorld } from "../../../../test/scenarios/fangs-in-the-dark/game.ts";
import { opening } from "../../../../test/harness/scene-kit.ts";
import { legalIntents, reduce, startScenario, type PlayerIntent, type ReduceContext, type ScenarioState } from "../../../rules/engine/reduce.ts";
import { spawn } from "../../../rules/core/zones.ts";

const boss = (state: ScenarioState, entry: string) => (/^30906[01]/.test(state.cards[entry]!.code) ? 0 : 1);

// A player who keeps Jack home: he never commits or attacks, a choice never names him when it can name another, Orc-eyes and Pack Matriarch are engaged and attacked first, and every attack is taken undefended (the heroes have the health).
function move(state: ScenarioState, ctx: ReduceContext): PlayerIntent {
  const offered = legalIntents(state, ctx);
  const has = (type: PlayerIntent["type"]) => offered.find((intent) => intent.type === type) as PlayerIntent | undefined;
  const ok = (intent: PlayerIntent) => reduce(state, intent, ctx).ok;
  const players = state.ally!;
  const home = state.seats[players]!.heroes[0]!;
  const window = state.window;
  if (window?.kind === "mulligan") return { type: "Keep" };
  if (window?.kind === "choose") return { type: "Choose", optionId: window.options.find((option) => option !== home) ?? window.options[0]! };
  if (window?.kind === "chooseEnemy") return { type: "ChooseEnemy", enemyId: window.options[0]! };
  if (window?.kind === "defense") return { type: "Undefended", heroId: state.seats[window.seat]!.heroes[0]! };
  if (state.mode === "questCommit" && state.activeSeat < players) {
    const commit: PlayerIntent = { type: "Commit", cardIds: state.seats[state.activeSeat]!.heroes.slice(0, 1).filter((entry) => !state.cards[entry]!.exhausted) };
    if (commit.cardIds.length > 0 && ok(commit)) return commit;
  }
  const enemies = [...state.seats.flatMap((seat) => seat!.engaged), ...state.staging].sort((a, b) => boss(state, a) - boss(state, b));
  if (has("Engage") && state.activeSeat < players) {
    const next = enemies.find((enemyId) => state.staging.includes(enemyId) && ok({ type: "Engage", enemyId }));
    if (next) return { type: "Engage", enemyId: next };
  }
  if (has("DeclareAttackers")) {
    const ready = state.seats.slice(0, players).flatMap((seat) => [...seat!.heroes, ...seat!.play]).filter((entry) => !state.cards[entry]!.exhausted);
    for (const enemyId of enemies) {
      const attackerIds: string[] = [];
      for (const entry of ready) if (ok({ type: "DeclareAttackers", enemyId, attackerIds: [...attackerIds, entry] })) attackerIds.push(entry);
      if (attackerIds.length > 0) return { type: "DeclareAttackers", enemyId, attackerIds };
    }
  }
  if (has("DeclineTravel")) {
    const locationId = state.staging.find((entry) => ok({ type: "Travel", locationId: entry }));
    return locationId ? { type: "Travel", locationId } : { type: "DeclineTravel" };
  }
  return (has("Pass") ?? has("DeclineEngage") ?? has("DeclineAttack") ?? offered[0]) as PlayerIntent;
}

describe("the game from stage 1 to its end", () => {
  it("309073:B:3 is won, solo and two-handed, through the round ends, the three stages and the island, Jack in play", async () => {
    const base = (await fangsWorld("strong")).ctx;
    const cards = new Map(base.cards);
    cards.set("309052", { ...cards.get("309052")!, health: 100 });
    for (const [code, printed] of cards) if (printed.type === "hero") cards.set(code, { ...printed, willpower: 60, attack: 40, health: 100 });
    const ctx = { ...base, cards };
    for (const seats of [1, 2] as const) {
      let state = startScenario(fangsStart(seats, 1, "Normal"), ctx);
      const stages: string[] = [];
      for (let guard = 0; guard < 600 && !state.lost && !state.stageCleared; guard += 1) {
        const stage = state.cards[state.questStage!]!.code;
        if (stages.at(-1) !== stage) stages.push(stage);
        const result = reduce(state, move(state, ctx), ctx);
        if (!result.ok) throw new Error(result.reason);
        state = result.state;
      }
      expect([state.lossReason ?? null, state.stageCleared, stages]).toEqual([null, true, ["309071", "309072", "309073"]]);
      expect(state.round).toBeGreaterThan(2);
    }
  });
});

const over = (game: Game) => go({ ...game, state: { ...game.state, ...opening("Combat") } }, (state) => state.round > game.state.round);

describe("the ways to lose", () => {
  // The last time counter and Jack's leaving play are cards.test.ts and quest.test.ts.
  it("309052:A:3 is lost when an attack destroys Wolfsbane Jack", () => {
    const made = give(bree(), "309052", { damage: 4 });
    const spawned = spawn(made.state, "309062", { zone: "engaged", seat: made.state.ally! });
    const attack = effect({ ...made, state: spawned.state }, [{ verb: "ImmediateAttack", shadow: false }], spawned.id, made.state.ally!);
    const end = go(attack, (state) => state.lost === true || (state.pendingAttack == null && state.stack.length === 0));
    expect([end.state.lost, end.state.lossReason]).toEqual([true, "Wolfsbane Jack left play"]);
  });

  it("309051:A:1 is lost when every player is eliminated, the Bree-landers left alone", () => {
    for (const seats of [1, 2] as const) {
      const end = over(bree({ seats, stage: "309073", threat: seats === 1 ? [49] : [49, 49], staging: ["309062", "309062"] }));
      expect(end.state.lost).toBe(true);
    }
  });

  it("309051:A:1 goes on while one of two players is left", () => {
    const end = over(bree({ seats: 2, stage: "309073", threat: [49, 20], staging: ["309062", "309062"] }));
    expect([end.state.lost === true, end.state.seats[0].eliminated, end.state.seats[1].eliminated]).toEqual([false, true, false]);
  });
});

describe("keeping Wolfsbane Jack out of harm", () => {
  it("309051:A:1 lets the first player commit the Bree-landers' allies and not Jack, or nobody at all", () => {
    const made = bree({ deck: ["309063", "309063"] }, { play: ["309054"], phase: "Quest" });
    let game: Game = { ...made, state: { ...made.state, activeSeat: made.state.ally! } };
    expect(refusal(game, { type: "Commit", cardIds: [id(game.state, "309054")] })).toBeNull();
    expect(refusal(game, { type: "Pass" })).toBeNull();
    game = go(made, (state) => state.phase !== "Quest");
    expect(jack(game.state).exhausted).toBe(false);
  });

  it("309051:A:1 lets the first player defend an attack on the Bree-landers with their ally or another player's sentinel rather than Jack", () => {
    const made = bree({ play: ["309055"] }, { play: ["309054"] });
    const spawned = spawn(made.state, "309062", { zone: "engaged", seat: made.state.ally! });
    const attack = effect({ ...made, state: spawned.state }, [{ verb: "ImmediateAttack", shadow: false }], spawned.id, made.state.ally!);
    const game = go(attack, (at) => at.window?.kind === "defense");
    for (const defender of [id(game.state, "309054"), game.state.seats[0].play[0]!, jack(game.state).id]) expect(refusal(game, { type: "DeclareDefender", defenderId: defender })).toBeNull();
    expect(legal(game).some((intent) => intent.type === "Undefended")).toBe(true);
    // Undefended damage goes to a hero of the player attacked (rr.defending-player): Jack is theirs alone, and no other player's hero takes it.
    expect(refusal(game, { type: "Undefended", heroId: game.state.seats[0].heroes[0]! })).not.toBeNull();
  });
});
