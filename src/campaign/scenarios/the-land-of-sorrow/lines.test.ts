// Rules: rr.guarded, rr.objective-cards, rr.in-play-and-out-of-play, rr.setup, rr.travel (data/rules/entries.json).
// What a spec row cannot show: the Setup the quest card runs, and a Warden under a Camp, which is out of play (data/scenarios/the-land-of-sorrow.json deals the Camps to the staging area and the Captives and Wardens set aside).
import { describe, expect, it } from "vitest";

import { begin, send, type Run } from "../../../../test/harness/scene.ts";
import type { PlayerIntent, ReduceContext, ScenarioState } from "../../../rules/engine/reduce.ts";

import { EFFECTS } from "../../../effects/index.ts";
import { settle } from "../../../rules/engine/machine.ts";
import { syncConstants } from "../../../rules/interpret/constants.ts";
import { cardsUnder } from "../../../rules/core/zones.ts";
import { finish, idOf, revealFromTop, statOf, legalIntents, resolveRecords, tableFromLayout, type Layout } from "../../../../test/harness/scene-kit.ts";
import { lineDefault, lineSpec } from "../../../../test/harness/line-spec.ts";
import { playedLayout } from "../../../../test/harness/card-spec-play.ts";
import { announce, attack, defend, endPhase, endRound, quest } from "../../../../test/harness/card-spec.ts";

const ID = "the-land-of-sorrow";
const CAMPS = ["22121", "22122", "22123"];
const CAPTIVES = ["22124", "22125", "22126"];
const ARADOR_CODE = "22125";
const FARIN_CODE = "22126";
const WARDENS = ["22118", "22119", "22120"];
const table = (layout: Layout, effects = EFFECTS) => tableFromLayout(ID, { seats: 1, stage: "22135", phase: "Planning", ...layout }, { effects });

lineSpec("22135:A:1", "Setup: each Camp guards a random Captive and holds a random Warden faceup under it, out of play", (effects) => {
  const made = table({ staging: CAMPS, setAside: [...CAPTIVES, ...WARDENS], seed: 3 }, effects);
  const done = settle({ ...syncConstants(resolveRecords(made.state, made.ctx, "22135", "setup", idOf(made.state, "22135")).state, made.ctx), window: null, mode: "stopped" }, made.ctx, []);
  const heldBy = (code: string) => done.cards[done.cards[idOf(done, code)]?.host ?? ""]?.code;
  expect(CAMPS.map((camp) => heldBy(camp)).sort()).toEqual(CAPTIVES);
  for (const camp of CAMPS) {
    const under = cardsUnder(done, idOf(done, camp)).map((id) => done.cards[id]);
    expect(under).toHaveLength(1);
    expect(WARDENS).toContain(under[0]?.code);
    expect(under[0]?.face).toBe("up");
  }
  expect(done.setAside).toHaveLength(0);
  // The Captives are objectives in the staging area that no player controls, and no Warden is in play.
  for (const captive of CAPTIVES) expect(done.cards[idOf(done, captive)]?.zone).toBe("staging");
  expect(WARDENS.some((warden) => ["staging", "engaged"].includes(done.cards[idOf(done, warden)]?.zone ?? ""))).toBe(false);
});

lineSpec("22135:A:1", "Setup: the same seed deals the same cards; the seeds differ", (effects) => {
  const deal = (seed: number) => {
    const made = table({ staging: CAMPS, setAside: [...CAPTIVES, ...WARDENS], seed }, effects);
    const done = settle({ ...syncConstants(resolveRecords(made.state, made.ctx, "22135", "setup", idOf(made.state, "22135")).state, made.ctx), window: null, mode: "stopped" }, made.ctx, []);
    return CAMPS.map((camp) => `${done.cards[done.cards[idOf(done, camp)]?.host ?? ""]?.code}/${cardsUnder(done, idOf(done, camp)).map((id) => done.cards[id]?.code).join()}`).join(" ");
  };
  const seeds = [1, 2, 3, 4, 5, 6, 7, 8];
  expect(deal(2)).toBe(deal(2));
  expect(new Set(seeds.map(deal)).size).toBeGreaterThan(1);
});

lineDefault("22135:B:1", "A Warden under a Camp is not in play: the players can travel to a Camp while every Warden lies under one", (effects) => {
  const made = table({ phase: "Travel", staging: ["22121", "22124"], attached: [{ code: "22121", to: "22124", guard: true }], under: [{ code: "22118", to: "22121", up: true }] }, effects);
  expect(legalIntents(made.state, made.ctx).some((intent) => intent.type === "Travel")).toBe(true);
});

// The combat phase of a table on `layout` played to the next defense window; `defender` (a code) is declared there and the run stops before anyone passes, where a Response to the declaration is offered.
const toDefense = (made: { state: ScenarioState; ctx: ReduceContext }, from: Run): Run => {
  let run = from;
  for (let guard = 0; guard < 40 && run.state.window?.kind !== "defense"; guard += 1) {
    if (run.state.window?.kind === "chooseEnemy") {
      run = send(run, { type: "ChooseEnemy", enemyId: run.state.window.options[0] ?? "" }, made.ctx);
      continue;
    }
    const pass = legalIntents(run.state, made.ctx).find((intent) => intent.type === "Pass" || intent.type === "DeclineAttack" || intent.type === "DeclineEngage");
    if (!pass) break;
    run = send(run, pass as PlayerIntent, made.ctx);
  }
  expect(run.state.window?.kind).toBe("defense");
  return run;
};
const declare = (made: { ctx: ReduceContext }, run: Run, code: string): Run => send(run, { type: "DeclareDefender", defenderId: idOf(run.state, code) }, made.ctx);
const triggerFor = (made: { ctx: ReduceContext }, run: Run, code: string) => legalIntents(run.state, made.ctx).find((intent) => intent.type === "Trigger" && intent.cardId === idOf(run.state, code));

describe("22125:A:2 Arador limit once per round: a second attack in the same round finds him exhausted", () => lineSpec("22125:A:2", "Response: Arador is readied after he is declared as a defender, once in a round (a second enemy's attack in the same round finds him exhausted)", (effects) => {
  const made = table({ phase: "Encounter", engaged: ["f3", "f3"], play: [ARADOR_CODE], deck: ["f0", "f0", "f0", "f0"] }, effects);
  let run = toDefense(made, send(begin(syncConstants(made.state, made.ctx)), { type: "DeclineEngage" }, made.ctx));
  run = declare(made, run, ARADOR_CODE);
  expect(made.state.cards[idOf(made.state, ARADOR_CODE)]?.exhausted).toBeFalsy();
  const first = triggerFor(made, run, ARADOR_CODE);
  expect(first).toBeDefined();
  run = send(run, first as PlayerIntent, made.ctx);
  expect(run.state.cards[idOf(run.state, ARADOR_CODE)]?.exhausted).toBe(false);
  // The second attack of the round: Arador defends again, and the Response is not offered a second time.
  run = toDefense(made, run);
  run = declare(made, run, ARADOR_CODE);
  expect(run.state.cards[idOf(run.state, ARADOR_CODE)]?.exhausted).toBe(true);
  expect(triggerFor(made, run, ARADOR_CODE)).toBeUndefined();
}));

lineSpec("22126:A:2", "Response: after Farin is declared as an attacker against an enemy, 1 damage to an enemy engaged with a player", (effects) => {
  const made = table({ phase: "PlayerAttacks", engaged: ["f3"], play: [FARIN_CODE] }, effects);
  const run = begin(syncConstants(made.state, made.ctx));
  const enemy = idOf(made.state, "f3");
  const declared = send(run, { type: "DeclareAttackers", enemyId: enemy, attackerIds: [idOf(made.state, FARIN_CODE)] }, made.ctx);
  const intent = triggerFor(made, declared, FARIN_CODE);
  expect(intent).toBeDefined();
  // The attack lands the same either way, so the Response's 1 damage is the difference.
  const damageAfter = (next: PlayerIntent): number => finish(send(declared, next, made.ctx), made.ctx).state.cards[enemy]?.damage ?? 0;
  expect(damageAfter(intent as PlayerIntent) - damageAfter({ type: "Pass" })).toBe(1);
});

lineDefault("22136:B:3", "When this stage is defeated with no Warden in play, the players win the game (the engine's last-stage win, rr.quest-advancement)", (effects) => {
  const done = playedLayout(ID, { seats: 1, stage: "22136", phase: "Quest", progress: 17 }, quest("success"), effects);
  expect(done.run.state.stageCleared).toBe(true);
  expect(done.run.state.lost).toBeFalsy();
});

lineSpec("22127:A:2", "When Revealed: the first player assigns the archery damage, though the second player reveals the Guard", (effects) => {
  const made = table({ seats: 2, phase: "Quest", staging: ["22130"], firstPlayer: 0 }, effects);
  const revealed = revealFromTop(made.state, made.ctx, "22127", [], 1).state;
  expect(revealed.window).toMatchObject({ kind: "choose", seat: 0 });
});

lineSpec("22131:A:3", "When Revealed: a second Overseer's Whip attaches to the Easterling enemy that already carries one", (effects) => {
  const made = table({ staging: ["22127"], attached: [{ code: "22131", to: "22127", encounter: true }], deck: ["f0"] }, effects);
  const revealed = settle(revealFromTop(made.state, made.ctx, "22131", []).state, made.ctx, []);
  const guard = revealed.cards[idOf(revealed, "22127")];
  expect(guard?.attachments.filter((id) => revealed.cards[id]?.code === "22131")).toHaveLength(2);
});

lineSpec("22119:A:3", "Forced: Lorgan's one raise is 2 when the attack destroyed a character and 1 when it did not", (effects) => {
  const threatAfter = (layout: Layout) => {
    const done = playedLayout(ID, { seats: 1, stage: "22135", threat: [30, 30], engaged: ["22119"], ...layout }, [attack("22119"), ...(layout.play ? [defend("ally")] : [])], effects);
    return done.run.state.seats[0]?.threat;
  };
  expect(threatAfter({})).toBe(31);
  expect(threatAfter({ play: ["ally"] })).toBe(32);
});

describe("22123:A:1 the bonus and the cost cut of The Storehouse's Warden end at the end of the round", () => {
  it("Borlach has +3 Attack and -30 engagement cost this round, and his printed values again in the next round", () => {
    const layout = { stage: "22135", staging: ["22123", "22126"], attached: [{ code: "22123", to: "22126", guard: true as const }], under: [{ code: "22120", to: "22123", up: true as const }], modified: [{ code: "22126", from: "22123", stats: [["campCaptive", 1]] as const }] };
    const done = playedLayout(ID, layout, [announce("becameActive", "22123")]);
    const stat = (state: ScenarioState, which: "attack" | "engagementCost") => statOf(state, done.table.ctx.cards, "22120", which);
    expect(stat(done.run.state, "attack")).toBe(9);
    expect(stat(done.run.state, "engagementCost")).toBe(3);
    const later = playedLayout(ID, layout, [announce("becameActive", "22123"), endRound]);
    expect(stat(later.run.state, "attack")).toBe(6);
    expect(stat(later.run.state, "engagementCost")).toBe(33);
  });
});

describe("22132:A:2 the +2 Defense lasts until the end of the phase and ends with it", () => {
  it("the attacker has +2 Defense after the attack and its printed Defense again when the combat phase has ended", () => {
    const layout = { stage: "22135", engaged: ["f3"] };
    const during = playedLayout(ID, layout, [attack("f3", { shadow: "22132", undefended: true })]);
    expect(statOf(during.run.state, during.table.ctx.cards, "f3", "defense")).toBe(3);
    const after = playedLayout(ID, layout, [attack("f3", { shadow: "22132", undefended: true }), endPhase]);
    expect(statOf(after.run.state, after.table.ctx.cards, "f3", "defense")).toBe(1);
  });
});
