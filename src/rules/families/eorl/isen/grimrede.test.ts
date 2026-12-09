// Rules: rr.engaged, rr.modifiers, rr.forced (data/rules/entries.json); ledger lines 306208:B:1, 306196:A:1, 306201:A:3, 306206:A:1 (docs/scenarios/oaths-of-the-rohirrim/blood-in-the-isen.md, Grimrede, West Bank and the enemies; alep.faq-306194).
import { expect, it } from "vitest";

import type { EngineStep } from "../../../core/intents.ts";
import type { GameEvent } from "../../../core/state.ts";
import { defenseAsDefender } from "../../../core/modified-stat.ts";
import { settle } from "../../../engine/machine.ts";
import { syncConstants } from "../../../interpret/constants.ts";
import { engageWith } from "../../../quest/quest.ts";
import { queueEvent } from "../../../windows/queue.ts";
import { finish, idOf, run, tableFromLayout } from "../../../../../test/harness/scene-kit.ts";
import type { Layout } from "../../../../../test/harness/scene-kit.ts";

const table = (layout: Layout) => {
  const t = tableFromLayout("blood-in-the-isen", { seats: 1, ...layout } as Layout);
  return { ...t, state: syncConstants(t.state, t.ctx) };
};
const tokens = (state: ReturnType<typeof table>["state"], code: string) => state.cards[idOf(state, code)]?.resources ?? 0;

it("engagesFirst: Grimrede is engaged with the first player as the table settles, and stays", () => {
  const t = table({ stage: "306208", side: "B", staging: ["306194"] });
  const out = run(t, t.state, { verb: "FlipFords" });
  const grimrede = out.cards[idOf(out, "306194")];
  expect(grimrede?.zone).toBe("engaged");
  expect(grimrede?.controller).toBe(out.firstPlayer);
});

it("engagesFirst: with 2 players Grimrede is moved from the second player to the first", () => {
  const t = table({ stage: "306208", side: "B", seats: 2, engaged: [{ code: "306194", seat: 1 }] });
  const out = run(t, t.state, { verb: "FlipFords" });
  expect(out.cards[idOf(out, "306194")]?.controller).toBe(out.firstPlayer);
});

it("engagesFirst: an enemy that does not hold it is left in the staging area", () => {
  const t = table({ stage: "306208", side: "B", staging: ["306194", "f0"] });
  const out = run(t, t.state, { verb: "FlipFords" });
  expect(out.cards[idOf(out, "f0")]?.zone).toBe("staging");
});

it("engagesFirst: the move to the next player (306196:A:2) is made and undone at once, two engagements the Forced effects hear", () => {
  const t = table({ stage: "306208", side: "B", seats: 2, engaged: [{ code: "306194", seat: 0 }] });
  const steps: EngineStep[] = [];
  const out = run(t, t.state, { verb: "EngageNextPlayer", announces: true }, { sourceId: idOf(t.state, "306194"), steps });
  expect(out.cards[idOf(out, "306194")]?.controller).toBe(0);
  expect(steps.filter((step) => step.kind === "engage").map((step) => (step.kind === "engage" ? step.seat : -1))).toEqual([1, 0]);
});

it("heroDefenseIgnored: a hero defending against Rohan Renegade does not count its Defense, an ally does", () => {
  const t = table({ engaged: ["306196"], play: ["ally"] });
  const enemy = t.state.cards[idOf(t.state, "306196")];
  const hero = t.state.cards[Object.values(t.state.cards).find((card) => card.zone === "heroes")?.id ?? ""];
  const ally = t.state.cards[idOf(t.state, "ally")];
  expect(enemy && hero && ally).toBeTruthy();
  const attacked = { ...t.state, pendingAttack: { seat: 0, enemyId: enemy?.id ?? "" } as never };
  const defending = (card: NonNullable<typeof hero>) => defenseAsDefender(attacked, card.id, t.ctx.cards);
  expect(defending(hero as NonNullable<typeof hero>), "2 Defense is not counted").toBe(0);
  expect(defending(ally as NonNullable<typeof ally>), "an ally keeps its 1").toBe(1);
});

it("damagesAttackers: a character declared as an attacker against the enemy takes 1 damage", () => {
  const t = table({ engaged: ["f0"] });
  const enemy = idOf(t.state, "f0");
  const hero = Object.values(t.state.cards).find((card) => card.zone === "heroes")?.id ?? "";
  const flagged = { ...t.state, modifiers: [...t.state.modifiers, { instanceId: enemy, sourceId: enemy, stat: "damagesAttackers" as const, amount: 1, until: "endOfPhase" as const }] };
  const steps: EngineStep[] = [];
  const event = { trigger: "declaredAttacker", seat: 0, cardId: hero, other: enemy } as GameEvent;
  const out = finish({ state: settle(queueEvent({ ...flagged, window: null, mode: "stopped" }, event), t.ctx, steps), steps }, t.ctx);
  expect(out.state.cards[hero]?.damage).toBe(1);
  const quiet = finish({ state: settle(queueEvent({ ...t.state, window: null, mode: "stopped" }, event), t.ctx, []), steps: [] }, t.ctx);
  expect(quiet.state.cards[hero]?.damage, "no flag, no damage").toBe(0);
});

// Dunland Axe-hand (306197:A:1): after it engages you, remove 1 token from the Fords objective (or deal 2 damage).
const axehand = (layout: Layout) => {
  const t = table({ staging: [{ code: "306193", resources: 3 }, "306197", ...(layout.staging ?? [])], ...layout, ...(layout.staging ? { staging: [{ code: "306193", resources: 3 }, "306197", ...layout.staging] } : {}) });
  const steps: EngineStep[] = [];
  const engaged = engageWith(t.state, 0, idOf(t.state, "306197"), steps);
  const out = finish({ state: settle({ ...engaged, window: null, mode: "stopped" }, t.ctx, steps), steps }, t.ctx, (state) => (state.window?.kind === "choose" && state.window.options.includes("remove") ? "remove" : (state.window?.kind === "choose" ? state.window.options[0] ?? "" : "")));
  return { t, out };
};

it("repeatsEngagedForced: the Forced effect of a Dunland enemy that engages resolves once without Chaos and Confusion", () => {
  const { out } = axehand({});
  expect(tokens(out.state, "306193")).toBe(2);
});

it("repeatsEngagedForced: and twice with Chaos and Confusion in the staging area", () => {
  const { out } = axehand({ staging: ["306206"] });
  expect(tokens(out.state, "306193")).toBe(1);
});
