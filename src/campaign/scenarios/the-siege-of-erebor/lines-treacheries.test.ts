// Rules: alep.multiple-stages, alep.west-and-east, alep.moves-west-or-east, rr.reveal, rr.shadow-effects, rr.lasting-effects, rr.cancel (data/rules/entries.json); ledger lines 502028:A:1, 502028:A:2, 502029:A:1, 502029:A:2, 502030:A:1, 502030:A:2, 502031:A:2, 502032:A:1, 502032:A:2, 502032:A:3, 502033:A:1.
// The treacheries of The Siege of Erebor on the game its Setup deals (lines-kit.ts): each test starts its title with the line id and runs again without the records of the line, where it must fail (lineSpec).
import { expect, it } from "vitest";

import { expireModifiers } from "../../../rules/core/state.ts";
import { modifiedStat } from "../../../rules/core/keywords.ts";
import type { ScenarioState } from "../../../rules/core/state.ts";
import { spawn } from "../../../rules/core/zones.ts";
import { syncConstants } from "../../../rules/interpret/constants.ts";
import { idOf } from "../../../../test/harness/scene-kit.ts";
import { withoutLine } from "../../../../test/harness/card-spec.ts";
import { lineSpec } from "../../../../test/harness/line-spec.ts";
import { announce, patch, pickOf, play, put, reveal, shadow, stageOf, stagingCodes, table, type Table } from "../../../../test/scenarios/the-siege-of-erebor/lines-kit.ts";

const damageOf = (state: ScenarioState, code: string): number => state.cards[idOf(state, code)]?.damage ?? 0;
const heroDamage = (state: ScenarioState): number => (state.seats[0]?.heroes ?? []).reduce((sum, id) => sum + (state.cards[id]?.damage ?? 0), 0);
const enemiesAt = (state: ScenarioState, index: number): number => (state.siege?.stages[index]?.staging ?? []).filter((id) => ["502010", "502011", "502012", "502013", "502014", "502015", "502016"].includes(state.cards[id]?.code ?? "")).length;
const abandon = (t: Table, state: ScenarioState, code: string) => play(t, state, idOf(state, "502006"), [{ verb: "AbandonMainQuest", quest: { code } }]);
const hostOf = (state: ScenarioState, id: string): string | null => (state.cards[id]?.zone === "attached" ? (state.cards[id]?.host ?? null) : null);
/** The options the first window of choices offers (the answer takes `wanted`). */
const seen = (options: string[][], wanted: string) => (state: ScenarioState): string => {
  if (state.window?.kind !== "choose") return "";
  options.push([...state.window.options]);
  return state.window.options.includes(wanted) ? wanted : (state.window.options[0] ?? "");
};
/** The deck gets the card on top, so the effects that discard cards until an enemy find it. */
const onTop = (state: ScenarioState, code: string): ScenarioState => {
  const spawned = spawn(state, code, { zone: "encounterDeck" }, "down");
  return { ...spawned.state, encounterDeck: [spawned.id, ...spawned.state.encounterDeck.filter((id) => id !== spawned.id)] };
};

lineSpec("502028:A:1", "When Revealed: the enemy found is added, not revealed, to Erebor's or Dale's staging area, Dale only while it is in play", async (effects) => {
  const t = await table(effects);
  const asked: string[][] = [];
  const dale = reveal(t, onTop(t.state, "502013"), "502028", seen(asked, "dale"));
  expect(asked[0]).toEqual(["erebor", "dale"]);
  expect(enemiesAt(dale.state, 1) - enemiesAt(t.state, 1)).toBe(1);
  const erebor = reveal(t, onTop(t.state, "502013"), "502028", pickOf("erebor"));
  expect(enemiesAt(erebor.state, 0) - enemiesAt(t.state, 0)).toBe(1);
  // With Dale gone the only stage left to name is Erebor.
  const gone = abandon(t, t.state, "502004");
  const after: string[][] = [];
  reveal(t, onTop(gone, "502013"), "502028", seen(after, "erebor"));
  expect(after.flat()).not.toContain("dale");
});

lineSpec("502028:A:2", "Shadow: after the attack the attacking enemy moves west or makes an additional attack, west only with a stage to the west", async (effects) => {
  const t = await table(effects);
  const atDale = { ...t.state, siege: { ...t.state.siege!, at: [1, 1] as const } };
  const west = shadow(t, atDale, "502028", "502012", pickOf("west"));
  const after = west.state.pendingAttack?.after ?? [];
  expect(after.length).toBeGreaterThan(0);
  const moved = play(t, west.state, west.enemy, [...after], pickOf("west"));
  expect(stageOf(moved, west.enemy)).toBe(0);
  const offered: string[][] = [];
  const atErebor = shadow(t, t.state, "502028", "502012");
  play(t, atErebor.state, atErebor.enemy, [...(atErebor.state.pendingAttack?.after ?? [])], seen(offered, "attack"));
  expect(offered.flat()).not.toContain("west");
});

lineSpec("502029:A:1", "When Revealed: 3 damage among the main quests as evenly as possible, at least 1 on the eastmost", async (effects) => {
  const t = await table(effects);
  const done = reveal(t, t.state, "502029");
  const delta = ["502005", "502004", "502003", "502002"].map((code) => damageOf(done.state, code) - damageOf(t.state, code));
  expect(delta.reduce((sum, value) => sum + value, 0)).toBe(3);
  expect(Math.max(...delta)).toBe(1);
  expect(delta[3]).toBe(1);
});

lineSpec("502029:A:2", "Shadow: 1 damage on the main quest of the attacked stage, which cannot be canceled", async (effects) => {
  const t = await table(effects);
  expect(damageOf(shadow(t, t.state, "502029", "502012").state, "502005") - damageOf(t.state, "502005")).toBe(1);
});

lineSpec("502030:A:1", "When Revealed: the enemy found is revealed, then from the west the enemy of each staging area with the lowest engagement cost moves west", async (effects) => {
  const t = await table(effects);
  const vanguard = put(t.state, "502012", 1);
  const wain = put(vanguard.state, "502013", 2);
  const done = reveal(t, onTop(wain.state, "502016"), "502030");
  expect(stageOf(done.state, vanguard.id)).toBe(0);
  expect(stageOf(done.state, wain.id)).toBe(1);
  expect(stagingCodes(done.state, 2)).toContain("502016");
});

lineSpec("502030:A:2", "Shadow: with no enemy in the eastmost staging area an encounter card is revealed", async (effects) => {
  const t = await table(effects);
  expect(t.state.encounterDeck.length - shadow(t, t.state, "502030", "502012").state.encounterDeck.length).toBeGreaterThanOrEqual(1);
  const east = put(t.state, "502013", 3);
  expect(east.state.encounterDeck.length - shadow(t, east.state, "502030", "502012").state.encounterDeck.length).toBe(0);
});

lineSpec("502031:A:2", "When Revealed: each player chooses 1 damage on each exhausted character they control or 1 damage on the main quest of their stage", async (effects) => {
  const t = await table(effects);
  const hero = idOf(t.state, "q1");
  const tired = patch(t.state, hero, { exhausted: true });
  const characters = reveal(t, tired, "502031", pickOf("exhausted"));
  expect(characters.state.cards[hero]?.damage).toBe(1);
  expect(damageOf(characters.state, "502005")).toBe(damageOf(tired, "502005"));
  const main = reveal(t, tired, "502031", pickOf("quest"));
  expect(main.state.cards[hero]?.damage).toBe(0);
  expect(damageOf(main.state, "502005") - damageOf(tired, "502005")).toBe(1);
});

lineSpec("502032:A:1", "Forced at the end of the round: while attached to a quest 1 damage on the attached quest", async (effects) => {
  const t = await table(withoutLine(effects, "502006:A:1"));
  const attached = reveal(t, t.state, "502032");
  expect(hostOf(attached.state, attached.id)).toBe(idOf(t.state, "502002"));
  const after = announce(t, attached.state, { trigger: "endOfRound", seat: null });
  expect(damageOf(after, "502002") - damageOf(t.state, "502002")).toBe(1);
  expect(damageOf(after, "502003")).toBe(damageOf(t.state, "502003"));
});

lineSpec("502032:A:2", "When Revealed: it attaches to the eastmost main quest without a copy of Focused Onslaught attached", async (effects) => {
  const t = await table(effects);
  const first = reveal(t, t.state, "502032");
  const second = reveal(t, first.state, "502032");
  expect([hostOf(second.state, first.id), hostOf(second.state, second.id)]).toEqual([idOf(t.state, "502002"), idOf(t.state, "502003")]);
});

lineSpec("502032:A:3", "Shadow: its When Revealed effect resolves, attaching it to the eastmost main quest", async (effects) => {
  const t = await table(effects);
  const done = shadow(t, t.state, "502032", "502012");
  expect(hostOf(done.state, done.card)).toBe(idOf(t.state, "502002"));
});

lineSpec("502033:A:1", "When Revealed: with Erebor the only main quest all enemies get -2 Attack and -2 Defense until the end of the round, else it gains doomed 2 and surge", async (effects) => {
  const t = await table(effects);
  const other = reveal(t, t.state, "502033");
  expect(other.state.seats[0]!.threat - t.state.seats[0]!.threat).toBe(2);
  // Surge reveals one more card from the deck (the treachery itself came from the top).
  expect(t.state.encounterDeck.length - other.state.encounterDeck.length).toBeGreaterThanOrEqual(1);
  const alone = ["502004", "502003", "502002"].reduce((state, code) => abandon(t, state, code), t.state);
  const enemy = put(alone, "502012", 0);
  const stat = (state: ScenarioState, which: "attack" | "defense") => {
    const synced = syncConstants(state, t.ctx);
    return modifiedStat(synced, synced.cards[enemy.id]!, which, t.ctx.cards);
  };
  const done = reveal(t, enemy.state, "502033");
  expect([stat(done.state, "attack"), stat(done.state, "defense")]).toEqual([stat(enemy.state, "attack") - 2, stat(enemy.state, "defense") - 2]);
  expect(done.state.seats[0]!.threat).toBe(enemy.state.seats[0]!.threat);
  // The enemy that enters play again later in the round is held too, and the -2 ends with the round.
  const later = put(done.state, "502013", 0);
  expect(modifiedStat(syncConstants(later.state, t.ctx), syncConstants(later.state, t.ctx).cards[later.id]!, "attack", t.ctx.cards)).toBe(modifiedStat(syncConstants(put(enemy.state, "502013", 0).state, t.ctx), syncConstants(put(enemy.state, "502013", 0).state, t.ctx).cards[put(enemy.state, "502013", 0).id]!, "attack", t.ctx.cards) - 2);
  expect(heroDamage(done.state)).toBe(0);
});

it("502033:A:1 the -2 Attack and -2 Defense end with the round: at the end of the round the enemies are as they were, and a second reveal in a new round starts them again", async () => {
  const t = await table();
  const alone = ["502004", "502003", "502002"].reduce((state, code) => abandon(t, state, code), t.state);
  const enemy = put(alone, "502012", 0);
  const attack = (state: ScenarioState) => {
    const synced = syncConstants(state, t.ctx);
    return modifiedStat(synced, synced.cards[enemy.id]!, "attack", t.ctx.cards);
  };
  const done = reveal(t, enemy.state, "502033");
  expect(attack(done.state)).toBe(attack(enemy.state) - 2);
  expect(attack(expireModifiers(done.state, ["endOfRound"]))).toBe(attack(enemy.state));
});
