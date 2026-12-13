// Rules: alep.multiple-stages, alep.west-and-east, alep.moves-west-or-east, alep.abandoning-a-main-quest, alep.errata.502007, rr.forced, rr.response, rr.then (data/rules/entries.json); ledger lines 502006:A:1, 502006:A:2, 502007:A:1, 502007:A:2, 502007:A:3, 502007:B:1, 502007:B:2, 502008:A:1, 502008:A:2, 502009:A:1, 502009:A:2, 502010:A:2, 502010:A:3, 502011:A:2, 502011:A:3, 502012:A:1, 502012:A:2, 502013:A:1, 502013:A:2, 502014:A:1, 502015:A:1, 502016:A:1, 502016:A:2, 502016:A:3.
// The objectives and the enemies of The Siege of Erebor on the game its Setup deals (lines-kit.ts): each test starts its title with the line id and runs again without the records of the line, where it must fail (lineSpec).
import { expect, it } from "vitest";

import { archeryTotal } from "../../../rules/combat/archery.ts";
import { modifiedStat } from "../../../rules/core/keywords.ts";
import { settle } from "../../../rules/engine/machine.ts";
import type { PlayerIntent } from "../../../rules/engine/reduce.ts";
import { siegeRevealSeats } from "../../../rules/families/alep-standalone/siege/choose.ts";
import { syncConstants } from "../../../rules/interpret/constants.ts";
import { finish, idOf, legalIntents, opening, resolveRecords, send } from "../../../../test/harness/scene-kit.ts";
import { withoutLine } from "../../../../test/harness/card-spec.ts";
import { lineSpec } from "../../../../test/harness/line-spec.ts";
import { announce, enter, patch, pickOf, play, put, seatsAt, stageOf, stagingCodes, table, trigger, type Table } from "../../../../test/scenarios/the-siege-of-erebor/lines-kit.ts";

const HOLD = "502006";
const damageOf = (state: Table["state"], code: string): number => state.cards[idOf(state, code)]?.damage ?? 0;
const progressOn = (state: Table["state"], code: string): number => state.cards[idOf(state, code)]?.progress ?? 0;
const hurt = (t: Table, state: Table["state"], code: string, amount: number) => play(t, state, idOf(state, HOLD), [{ verb: "DamageMainQuest", amount, quest: { code } }]);
const heroDamage = (state: Table["state"]): number => (state.seats[0]?.heroes ?? []).reduce((sum, id) => sum + (state.cards[id]?.damage ?? 0), 0);
const syncedStat = (t: Table, state: Table["state"], id: string, stat: Parameters<typeof modifiedStat>[2]): number => {
  const synced = syncConstants(state, t.ctx);
  return modifiedStat(synced, synced.cards[id]!, stat, t.ctx.cards);
};

lineSpec("502006:A:1", "Forced at the end of the round: each main quest takes damage equal to the enemies at its stage, then the eastmost takes 2 and Hold the North gets 1 progress", async (effects) => {
  const t = await table(effects);
  const dale = put(t.state, "502012", 1);
  const after = announce(t, dale.state, { trigger: "endOfRound", seat: null });
  expect(damageOf(after, "502004") - damageOf(t.state, "502004")).toBe(1);
  expect(damageOf(after, "502005")).toBe(damageOf(t.state, "502005"));
  expect(damageOf(after, "502002") - damageOf(t.state, "502002")).toBe(2);
  expect(progressOn(after, HOLD)).toBe(1);
});

lineSpec("502006:A:1", "Then (rr.then): a main quest that should take damage and cannot leaves the 2 damage and the token undone", async (effects) => {
  const t = await table(effects);
  const dale = put(put(t.state, "502012", 1).state, "502012", 2);
  const barred = play(t, dale.state, idOf(t.state, HOLD), [{ verb: "BarMainQuestDamage", quest: { code: "502004" } }]);
  const after = announce(t, barred, { trigger: "endOfRound", seat: null });
  // The Riverlands, with an enemy of its own, takes its 1 damage; Dale, barred, takes none, so the 2 damage and the token stay undone.
  expect(damageOf(after, "502003") - damageOf(t.state, "502003")).toBe(1);
  expect(damageOf(after, "502002")).toBe(damageOf(t.state, "502002"));
  expect(progressOn(after, HOLD)).toBe(0);
});

lineSpec("502006:A:2", "with 8 progress tokens and fewer enemies in play than stages the players win; 7 do not", async (effects) => {
  const t = await table(effects);
  // Without the record the engine's win check tells an event nobody hears and the round never settles: the step limit is the failed expectation there.
  const withTokens = (progress: number) => {
    try {
      return settle({ ...patch(t.state, idOf(t.state, HOLD), { progress }), window: null }, t.ctx, []);
    } catch {
      return null;
    }
  };
  expect(withTokens(8)?.stageCleared).toBeTruthy();
  expect(withTokens(7)?.stageCleared).toBeFalsy();
});

it("502007:A:1 the first player alone reveals 1 + 1 Per Player cards in the staging step, in place of each stage revealing (the engine reads the card)", async () => {
  const t = await table();
  expect(siegeRevealSeats(t.state)).toEqual([0, 0]);
});

it("502007:B:1 on its Easy side the first player alone reveals 1 + 1 Per Player cards too (the engine reads the card)", async () => {
  const t = await table();
  expect(siegeRevealSeats(patch(t.state, idOf(t.state, "502007"), { face: "B" }))).toEqual([0, 0]);
});

lineSpec("502007:A:2", "a main quest with 8 + 1 Per Player damage is abandoned, with 8 it stays", async (effects) => {
  const t = await table(effects);
  expect(hurt(t, t.state, "502002", 8).cards[idOf(t.state, "502002")]?.zone).toBe("questStage");
  expect(hurt(t, t.state, "502002", 9).cards[idOf(t.state, "502002")]?.zone).toBe("victory");
});

lineSpec("502007:B:2", "on the Easy side a main quest with 10 + 1 Per Player damage is abandoned, with 10 it stays", async (effects) => {
  const t = await table(effects);
  const easy = patch(t.state, idOf(t.state, "502007"), { face: "B" });
  expect(hurt(t, easy, "502002", 10).cards[idOf(t.state, "502002")]?.zone).toBe("questStage");
  expect(hurt(t, easy, "502002", 11).cards[idOf(t.state, "502002")]?.zone).toBe("victory");
});

lineSpec("502007:A:3", "Forced: after a player card effect cancels a When Revealed or a Shadow effect, 1 damage goes on the eastmost main quest", async (effects) => {
  const t = await table(effects);
  const revealed = announce(t, t.state, { trigger: "whenRevealedCanceled" });
  expect(damageOf(revealed, "502002") - damageOf(t.state, "502002")).toBe(1);
  const shadow = announce(t, t.state, { trigger: "shadowCanceled" });
  expect(damageOf(shadow, "502002") - damageOf(t.state, "502002")).toBe(1);
});

lineSpec("502008:A:1", "Iron Hills Reinforcements readies at the beginning of the refresh phase", async (effects) => {
  const t = await table(effects);
  const iron = t.state.siege!.stages[0]!.staging.find((id) => t.state.cards[id]?.code === "502008")!;
  const tired = { ...patch(t.state, iron, { exhausted: true }), phase: "Refresh" as const };
  const after = announce(t, tired, { trigger: "beginningOfPhase", phase: "Refresh", seat: null });
  expect(after.cards[iron]?.exhausted).toBe(false);
});

// The Action of the Iron Hills Reinforcements at Dale, any player at any stage may use it: the intent that uses it, on a table that has an action window open.
const ironAt = (t: Table, stage: number): string => t.state.siege!.stages[stage]!.staging.find((id) => t.state.cards[id]?.code === "502008")!;
const useIron = (t: Table, state: Table["state"], id: string, option: string) => {
  const open = { ...state, ...opening("Planning") };
  const intent = legalIntents(open, t.ctx).find((found) => found.type === "Trigger" && found.cardId === id && found.effectId === "502008:action:1") as PlayerIntent | undefined;
  expect(intent).toBeDefined();
  const chosen = send(send({ state: open, steps: [] }, intent as PlayerIntent, t.ctx), { type: "Choose", optionId: option }, t.ctx);
  return finish(chosen, t.ctx);
};

lineSpec("502008:A:2", "Action: exhaust it to place 2 progress on a location at its stage, heal 1 damage from its main quest, or move it east or west", async (effects) => {
  const t = await table(effects);
  const iron = ironAt(t, 1);
  const camp = put(t.state, "502020", 1);
  const ravenhill = put(camp.state, "502018", 0);
  const progress = useIron(t, ravenhill.state, iron, "progress");
  expect(progress.state.cards[camp.id]?.progress).toBe(2);
  expect(progress.state.cards[ravenhill.id]?.progress).toBe(0);
  expect(progress.state.cards[iron]?.exhausted).toBe(true);
  const healed = useIron(t, patch(t.state, idOf(t.state, "502004"), { damage: 2 }), iron, "heal");
  expect(damageOf(healed.state, "502004")).toBe(1);
  expect(stageOf(useIron(t, t.state, iron, "east").state, iron)).toBe(2);
  expect(stageOf(useIron(t, t.state, iron, "west").state, iron)).toBe(0);
});

lineSpec("502009:A:1", "Response: after an enemy enters this stage's staging area it takes 1 damage", async (effects) => {
  const t = await table(effects);
  const gate = put(t.state, "502009", 0);
  const here = enter(t, gate.state, "502012", 0);
  const offered = trigger(t, here.state, "502009:response:1");
  expect(offered).toBeDefined();
  expect(send({ state: here.state, steps: [] }, offered as PlayerIntent, t.ctx).state.cards[here.id]?.damage).toBe(1);
  expect(trigger(t, enter(t, gate.state, "502012", 1).state, "502009:response:1")).toBeUndefined();
});

lineSpec("502009:A:2", "Response: when X damage would be dealt to Erebor, X damage goes on 1 hero instead, healed off the main quest", async (effects) => {
  const t = await table(effects);
  const gate = put(t.state, "502009", 0);
  const hit = hurt(t, gate.state, "502005", 2);
  const offered = trigger(t, hit, "502009:response:2");
  expect(offered).toBeDefined();
  const done = finish(send({ state: hit, steps: [] }, offered as PlayerIntent, t.ctx), t.ctx).state;
  expect(damageOf(done, "502005")).toBe(damageOf(gate.state, "502005"));
  expect(heroDamage(done)).toBe(2);
  // Dale is hit, not Erebor: no Response.
  expect(trigger(t, hurt(t, gate.state, "502004", 2), "502009:response:2")).toBeUndefined();
});

// The Besiegers (502010, 502011): a Forced end of the round and a Response when destroyed. Hold the North's own damage is left out of the first check.
const endOfRound = async (effects: Parameters<typeof table>[0], code: string, stage: number, quest: string) => {
  const t = await table(withoutLine(effects ?? [], "502006:A:1"));
  const after = announce(t, put(t.state, code, stage).state, { trigger: "endOfRound", seat: null });
  expect(damageOf(after, quest) - damageOf(t.state, quest)).toBe(1);
};
const destroyed = async (effects: Parameters<typeof table>[0], code: string, stage: number, quest: string) => {
  const t = await table(effects);
  const here = put(patch(t.state, idOf(t.state, quest), { damage: 3 }), code, stage);
  const killed = play(t, here.state, here.id, [{ verb: "DamageCard", amount: 20, target: "self" }]);
  const offered = trigger(t, killed, `${code}:response:1`);
  expect(offered).toBeDefined();
  const done = send({ state: killed, steps: [] }, offered as PlayerIntent, t.ctx).state;
  expect(done.cards[here.id]?.zone).toBe("removed");
  expect(damageOf(done, quest)).toBe(2);
};
lineSpec("502010:A:2", "Forced at the end of the round: 1 damage to the main quest of its stage", (effects) => endOfRound(effects, "502010", 1, "502004"));
lineSpec("502010:A:3", "Response: when it is destroyed it leaves the game and heals 1 damage from the main quest of its stage", (effects) => destroyed(effects, "502010", 1, "502004"));
lineSpec("502011:A:2", "Forced at the end of the round: 1 damage to the main quest of its stage", (effects) => endOfRound(effects, "502011", 0, "502005"));
lineSpec("502011:A:3", "Response: when it is destroyed it leaves the game and heals 1 damage from the main quest of its stage", (effects) => destroyed(effects, "502011", 0, "502005"));

lineSpec("502012:A:1", "while in a staging area Forced: after an enemy with another name enters its stage's staging area it moves west", async (effects) => {
  const t = await table(effects);
  const vanguard = put(t.state, "502012", 1);
  const near = enter(t, vanguard.state, "502013", 1);
  expect(stageOf(near.state, vanguard.id)).toBe(0);
  const far = enter(t, vanguard.state, "502013", 2);
  expect(stageOf(far.state, vanguard.id)).toBe(1);
  const same = enter(t, vanguard.state, "502012", 1);
  expect(stageOf(same.state, vanguard.id)).toBe(1);
});

lineSpec("502012:A:2", "Shadow: the player either engages it or it is added to the eastmost staging area", async (effects) => {
  const t = await table(effects);
  const vanguard = put(t.state, "502012", 1);
  const run = resolveRecords(vanguard.state, t.ctx, "502012", "shadow", vanguard.id, pickOf("east"));
  expect(stagingCodes(run.state, 3)).toContain("502012");
});

lineSpec("502013:A:1", "Forced: after Wainriders enters a staging area 1 damage goes on the main quest of that stage", async (effects) => {
  const t = await table(effects);
  const after = enter(t, t.state, "502013", 1);
  expect(damageOf(after.state, "502004") - damageOf(t.state, "502004")).toBe(1);
  expect(damageOf(after.state, "502005")).toBe(damageOf(t.state, "502005"));
});

lineSpec("502013:A:2", "Forced at the end of the round: Wainriders in a staging area moves west", async (effects) => {
  const t = await table(effects);
  const wain = put(t.state, "502013", 2);
  const after = announce(t, wain.state, { trigger: "endOfRound", seat: null });
  expect(stageOf(after, wain.id)).toBe(1);
});

lineSpec("502014:A:1", "X is the stage number of the main quest: Threat, Attack and Defense are 2 at The Eastern Defenses and 4 at Dale", async (effects) => {
  const t = await table(effects);
  const east = put(t.state, "502014", 3);
  expect(["threat", "attack", "defense"].map((stat) => syncedStat(t, east.state, east.id, stat as "threat"))).toEqual([2, 2, 2]);
  const dale = put(t.state, "502014", 1);
  expect(["threat", "attack", "defense"].map((stat) => syncedStat(t, dale.state, dale.id, stat as "threat"))).toEqual([4, 4, 4]);
});

lineSpec("502015:A:1", "Forced: after it attacks and damages a character it moves west, or 4 damage goes on a hero; west only with a stage to the west", async (effects) => {
  const t = await table(effects);
  const atDale = { ...t.state, siege: { ...t.state.siege!, at: [1, 1] as const } };
  const avenger = put(atDale, "502015", 1, { seat: 0 });
  const west = announce(t, avenger.state, { trigger: "attackDamagedCharacter", cardId: avenger.id }, pickOf("west"));
  expect(stageOf(west, avenger.id)).toBe(0);
  expect(heroDamage(west)).toBe(0);
  const damage = announce(t, avenger.state, { trigger: "attackDamagedCharacter", cardId: avenger.id }, pickOf("damage"));
  expect(heroDamage(damage)).toBe(4);
  // At Erebor, the westmost stage, nothing is west: the choice is not offered and the 4 damage is dealt.
  const atErebor = put(t.state, "502015", 0, { seat: 0 });
  expect(heroDamage(announce(t, atErebor.state, { trigger: "attackDamagedCharacter", cardId: atErebor.id }, pickOf("west")))).toBe(4);
});

const archerAt = (t: Table, stage: number) => {
  const archer = put({ ...t.state, siege: { ...t.state.siege!, at: [stage, stage] as const } }, "502016", stage);
  return { ...archer, state: syncConstants(archer.state, t.ctx) };
};

lineSpec("502016:A:1", "Archery X is assigned only to characters at its stage", async (effects) => {
  const t = await table(effects);
  const east = archerAt(t, 3);
  expect(archeryTotal(east.state, t.ctx.cards, 0)).toBe(2);
  expect(archeryTotal({ ...east.state, siege: { ...east.state.siege!, at: [0, 0] as const } }, t.ctx.cards, 0)).toBe(0);
});

lineSpec("502016:A:2", "X is the stage number of the main quest: 4 at Dale", async (effects) => {
  const t = await table(effects);
  expect(archeryTotal(archerAt(t, 1).state, t.ctx.cards, 0)).toBe(4);
});

lineSpec("502016:A:3", "Shadow: X damage among characters you control, X the stage number of the main quest", async (effects) => {
  const t = await table(effects);
  const archer = put(t.state, "502016", 3);
  const run = resolveRecords(archer.state, t.ctx, "502016", "shadow", archer.id);
  expect(heroDamage(run.state)).toBe(2);
  const dale = put(t.state, "502016", 1);
  expect(heroDamage(resolveRecords(dale.state, t.ctx, "502016", "shadow", dale.id).state)).toBe(4);
});

it("502009:A:2 in a game of two with the players at different stages only the player at Erebor is offered the redirect, and a hero of that player takes the damage", async () => {
  const t = await table(undefined, 2);
  const gate = put(seatsAt(t.state, 0, 1), "502009", 0);
  const hit = hurt(t, gate.state, "502005", 2);
  expect(trigger(t, hit, "502009:response:2")).toBeDefined();
  expect(hit.window?.kind === "response" ? hit.window.seat : null).toBe(0);
  const done = finish(send({ state: hit, steps: [] }, trigger(t, hit, "502009:response:2") as PlayerIntent, t.ctx), t.ctx).state;
  const damageOn = (seat: number) => (done.seats[seat]?.heroes ?? []).reduce((sum, id) => sum + (done.cards[id]?.damage ?? 0), 0);
  expect([damageOn(0), damageOn(1)]).toEqual([2, 0]);
  // With both players at Dale nobody is at Erebor: the redirect is offered to no one.
  const apart = put(seatsAt(t.state, 1, 1), "502009", 0);
  expect(trigger(t, hurt(t, apart.state, "502005", 2), "502009:response:2")).toBeUndefined();
});
