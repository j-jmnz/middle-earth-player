// Rules: alep.bree-landers-player, alep.bree-landers-deck, rr.sentinel, rr.defending-player, rr.player-elimination, mec108.time-x (data/rules/entries.json). The ways to lose Fangs in the Dark, and what the first
// player may do to keep Wolfsbane Jack out of harm. Whole games are the goldens (golden.test.ts).
import { describe, expect, it } from "vitest";

import { bree, effect, give, go, id, jack, legal, refusal, type Game } from "../../../../test/scenarios/fangs-in-the-dark/table.ts";
import { opening } from "../../../../test/harness/scene-kit.ts";
import { spawn } from "../../../rules/core/zones.ts";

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
      const end = over(bree({ seats, stage: "309073", threat: [49, 49], staging: ["309062", "309062"] }));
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
