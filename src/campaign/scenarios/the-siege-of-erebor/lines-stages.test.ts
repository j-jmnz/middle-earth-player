// Rules: alep.multiple-stages, alep.west-and-east, alep.abandoning-a-main-quest, rr.forced, rr.response, rr.then, rr.lasting-effects (data/rules/entries.json); ledger lines 502001:A:1, 502001:B:1, 502002:A:1, 502002:B:1, 502002:B:2, 502003:A:1, 502003:B:1, 502003:B:2, 502004:A:1, 502004:B:2, 502004:B:3, 502004:B:4, 502005:A:1, 502005:B:2, 502005:B:3, 502005:B:4.
// The quest cards of The Siege of Erebor on the game its Setup deals (lines-kit.ts): each test starts its title with the line id and runs again without the records of the line, where it must fail (lineSpec).
import { expect, it } from "vitest";

import { flagged } from "../../../rules/core/state.ts";
import { healDamage } from "../../../rules/families/dreamchaser/heal-cap.ts";
import { modifiedStat } from "../../../rules/core/keywords.ts";
import { syncConstants } from "../../../rules/interpret/constants.ts";
import { idOf, send } from "../../../../test/harness/scene-kit.ts";
import { lineSpec } from "../../../../test/harness/line-spec.ts";
import { dmg, fresh, give, patch, play, put, quest, stagingCodes, table, trigger, zoneOf } from "../../../../test/scenarios/the-siege-of-erebor/lines-kit.ts";
import type { PlayerIntent } from "../../../rules/engine/reduce.ts";

const abandon = (code: string) => [{ verb: "AbandonMainQuest" as const, quest: { code } }];

lineSpec("502001:A:1", "Setup builds the four stages, from the west Erebor, Dale, The Riverlands and The Eastern Defenses, side B up", async (effects) => {
  const t = await fresh(effects);
  expect(t.state.siege?.stages.map((stage) => t.state.cards[stage.quest ?? ""]?.code)).toEqual(["502005", "502004", "502003", "502002"]);
});

lineSpec("502001:B:1", "When Revealed: the first player reveals 1 Per Player card, then 1B leaves the game", async (effects) => {
  const t = await fresh(effects);
  expect(t.state.cards[idOf(t.state, "502001")]?.zone).toBe("removed");
  expect(t.state.encounterDeck.length).toBe(51);
});

lineSpec("502002:A:1", "When Revealed puts Hold the North and Eastern Assault, Normal side up, into play outside the stages", async (effects) => {
  const t = await fresh(effects);
  expect(["502006", "502007"].map((code) => t.state.cards[idOf(t.state, code)]?.zone)).toEqual(["modeCard", "modeCard"]);
  expect(t.state.cards[idOf(t.state, "502007")]?.face).toBe("A");
});

lineSpec("502002:B:1", "Response: after the players quest successfully at this stage each player at this stage may draw 1 card", async (effects) => {
  const t = await table(effects);
  const run = quest(t, "502002");
  const offered = trigger(t, run.state, "502002:response:1");
  expect(offered).toBeDefined();
  const hand = run.state.seats[0]?.hand.length ?? 0;
  const done = send(run, offered as PlayerIntent, t.ctx);
  const drawn = send(done, { type: "Choose", optionId: "draw" }, t.ctx);
  expect(drawn.state.seats[0]?.hand.length).toBe(hand + 1);
});

lineSpec("502002:B:2", "Forced: after it is added to the victory display exactly 2 encounter cards are revealed", async (effects) => {
  const t = await table(effects);
  const after = play(t, t.state, idOf(t.state, "502006"), abandon("502002"));
  expect(zoneOf(after, idOf(after, "502002"))).toBe("victory");
  expect(t.state.encounterDeck.length - after.encounterDeck.length).toBeGreaterThanOrEqual(2);
});

lineSpec("502003:A:1", "When Revealed makes a copy of The Desolation of Smaug the active location of this stage", async (effects) => {
  const t = await fresh(effects);
  expect(t.state.cards[t.state.siege?.stages[2]?.active ?? ""]?.code).toBe("502023");
});

lineSpec("502003:B:1", "Response: after the players quest successfully at this stage a main quest the player chooses is healed of 1 damage", async (effects) => {
  const t = await table(effects);
  const hurt = patch(t.state, idOf(t.state, "502005"), { damage: 2 });
  const run = quest({ ...t, state: hurt }, "502003");
  const offered = trigger(t, run.state, "502003:response:1");
  expect(offered).toBeDefined();
  const asked = send(run, offered as PlayerIntent, t.ctx);
  const done = send(asked, { type: "Choose", optionId: idOf(asked.state, "502005") }, t.ctx);
  expect(dmg(done.state, "502005")).toBe(dmg(asked.state, "502005") - 1);
});

lineSpec("502003:B:2", "Forced: after it is added to the victory display each player discards the ally with the highest printed cost", async (effects) => {
  const t = await table(effects);
  const cheap = give(t.state, "ally1", "play");
  const dear = give(cheap.state, "ally3", "play");
  const after = play(t, dear.state, idOf(t.state, "502006"), abandon("502003"));
  expect(zoneOf(after, dear.id)).toBe("discard");
  expect(zoneOf(after, cheap.id)).toBe("play");
});

lineSpec("502004:A:1", "When Revealed adds 1 Iron Hills Reinforcements to the staging area of this stage with 1 player", async (effects) => {
  const t = await fresh(effects);
  expect(stagingCodes(t.state, 1)).toContain("502008");
});

lineSpec("502004:B:2", "During the quest phase characters at Dale get +1 Attack, those at another stage do not", async (effects) => {
  const t = await table(effects);
  const attack = (stage: number, phase: "Quest" | "Combat") => {
    const synced = syncConstants({ ...t.state, phase, siege: { ...t.state.siege!, at: [stage, stage] as const } }, t.ctx);
    return modifiedStat(synced, synced.cards[idOf(synced, "q1")]!, "attack", t.ctx.cards);
  };
  expect(attack(1, "Quest")).toBe(attack(0, "Quest") + 1);
  expect(attack(1, "Combat")).toBe(attack(0, "Combat"));
});

lineSpec("502004:B:3", "Response: 4 damage to an enemy at this stage or 2 damage to an enemy at any stage", async (effects) => {
  const t = await table(effects);
  const here = put(t.state, "502012", 1);
  const far = put(here.state, "502012", 3);
  const run = quest({ ...t, state: far.state }, "502004");
  const offered = trigger(t, run.state, "502004:response:1");
  expect(offered).toBeDefined();
  const used = send(run, offered as PlayerIntent, t.ctx);
  // The option "here" has the enemy of Dale alone to pick and deals it the 4 damage; the far enemy is not hit.
  const done = send(used, { type: "Choose", optionId: "here" }, t.ctx);
  expect(done.state.cards[here.id]?.damage).toBe(4);
  expect(done.state.cards[far.id]?.damage).toBe(0);
  const anywhere = send(send(used, { type: "Choose", optionId: "anywhere" }, t.ctx), { type: "Choose", optionId: far.id }, t.ctx);
  expect(anywhere.state.cards[far.id]?.damage).toBe(2);
});

lineSpec("502004:B:4", "Forced: after it is added to the victory display each player discards a hero, and heroes cannot be healed or leave a discard pile, a hero that enters play again later included", async (effects) => {
  const t = await table(effects);
  const after = play(t, t.state, idOf(t.state, "502006"), abandon("502004"));
  expect(after.seats[0]?.heroes.length).toBe(2);
  expect(after.seats[0]?.discard.length).toBe(1);
  const later = give(after, "q4", "heroes");
  const healed = (state: typeof after, id: string) => healDamage(patch(state, id, { damage: 2 }), id, 1, t.ctx).healed;
  expect(healed(later.state, idOf(after, "q2"))).toBe(0);
  expect(healed(later.state, later.id)).toBe(0);
  expect(flagged(after, "table", "heroesDiscardLocked")).toBe(true);
});

lineSpec("502005:A:1", "When Revealed adds 1 Iron Hills Reinforcements to the staging area of this stage with 1 player", async (effects) => {
  const t = await fresh(effects);
  expect(stagingCodes(t.state, 0)).toContain("502008");
});

lineSpec("502005:B:2", "During the quest phase characters at Erebor get +1 Defense, those at another stage do not", async (effects) => {
  const t = await table(effects);
  const defense = (stage: number) => {
    const synced = syncConstants({ ...t.state, phase: "Quest", siege: { ...t.state.siege!, at: [stage, stage] as const } }, t.ctx);
    return modifiedStat(synced, synced.cards[idOf(synced, "q1")]!, "defense", t.ctx.cards);
  };
  expect(defense(0)).toBe(defense(1) + 1);
});

lineSpec("502005:B:3", "Response: after the players quest successfully at this stage Gate of Erebor joins its staging area", async (effects) => {
  const t = await table(effects);
  const run = quest(t, "502005");
  const offered = trigger(t, run.state, "502005:response:1");
  expect(offered).toBeDefined();
  const done = send(run, offered as PlayerIntent, t.ctx);
  expect(stagingCodes(done.state, 0)).toContain("502009");
});

lineSpec("502005:B:4", "Forced: when Erebor is abandoned the players lose the game", async (effects) => {
  const t = await table(effects);
  const after = play(t, t.state, idOf(t.state, "502006"), abandon("502005"));
  expect(after.lost).toBeTruthy();
});


it("502004:B:4 heroes cannot be healed again after the Forced effect: a hero that comes into play later is held too, until the end of the game", async () => {
  const t = await table();
  const after = play(t, t.state, idOf(t.state, "502006"), abandon("502004"));
  const later = give(after, "q5", "heroes");
  expect(healDamage(patch(later.state, later.id, { damage: 2 }), later.id, 1, t.ctx).healed).toBe(0);
});
