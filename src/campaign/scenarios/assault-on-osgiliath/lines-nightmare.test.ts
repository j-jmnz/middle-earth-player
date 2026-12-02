// Rules: rr.response, rr.explored, rr.active-location, rr.staging-area, rr.defending-player, rr.then (data/rules/entries.json); ledger lines 902501:A:3, 902502:A:2, 902507:A:1.
// The Nightmare cards of Assault on Osgiliath that a spec row cannot show: the setup card's Response with its choice and the leftover quest progress, the cost order of the Western Quarter's discard, and who "you" is in Invading Orc's Shadow.
// Each moment is the real one: the quest phase begins, the player chooses, the players quest, the enemy attacks.
import { describe, expect } from "vitest";

import type { Effect } from "../../../catalog/boundary.ts";
import type { ScenarioState } from "../../../rules/core/state.ts";
import type { PlayerIntent } from "../../../rules/engine/reduce.ts";
import { idOf, legalIntents, resolveRecords, send, type LayoutTable, type Run } from "../../../../test/harness/scene-kit.ts";
import { announce } from "../../../../test/harness/card-spec.ts";
import { playedLayout } from "../../../../test/harness/card-spec-play.ts";
import { modifiedStat } from "../../../rules/core/modified-stat.ts";
import { lineSpec } from "../../../../test/harness/line-spec.ts";
import { cardOf, drive, idByCode, opened, table } from "../../../../test/scenarios/assault-on-osgiliath/table.ts";

const ID = "assault-on-osgiliath";
const HARBOR = "06098";
const BRIDGE = "06099";
const WEST = "06100";
const SQUARE = "06102";
const RESPONSE = "902501:response:1";

/** The window of the Response is open: the first player has passed Planning. Returns the run and the table. */
function atQuestStart(layout: Parameters<typeof table>[0], effects: readonly Effect[]): { made: LayoutTable; run: Run } {
  const made = table({ nightmare: "902501", phase: "Planning", ...layout }, effects);
  const run = send(opened(made), { type: "Pass" }, made.ctx);
  return { made, run };
}

const offered = (made: LayoutTable, state: ScenarioState): boolean => legalIntents(state, made.ctx).some((intent) => intent.type === "Trigger" && intent.effectId === RESPONSE);

/** The Response is used and answers its choice with the location of this code; the quest phase then goes on: the heroes commit, the quest resolves. */
function questWithChoice(made: LayoutTable, run: Run, chosen: string | null): Run {
  let now = run;
  if (chosen != null) {
    const trigger = legalIntents(run.state, made.ctx).find((intent) => intent.type === "Trigger" && intent.effectId === RESPONSE);
    expect(trigger).toBeDefined();
    now = send(run, trigger as PlayerIntent, made.ctx);
    expect(now.state.window).toMatchObject({ kind: "choose" });
    now = send(now, { type: "Choose", optionId: idByCode(now.state, chosen) }, made.ctx);
  } else now = send(now, { type: "Pass" }, made.ctx);
  now = drive(made, now, (state) => state.phase === "Quest" && state.mode === "questCommit" && legalIntents(state, made.ctx).some((intent) => intent.type === "Commit"));
  now = send(now, { type: "Commit", cardIds: [made.hero, made.hero2, idByCode(now.state, "ally")] }, made.ctx);
  return drive(made, now, (state) => state.phase !== "Quest");
}

// Willpower 2 + 2 + 1 = 5 against the staged Threat 1 + 1 + 1 = 3 leaves 2 progress: West Quarter (3 quest points, 2 progress) takes 1 and 1 is left over.
const STAGED = { staging: [HARBOR, BRIDGE, SQUARE], active: { code: WEST, progress: 2 }, play: ["ally"] };

lineSpec("902501:A:3", "Response: offered at the beginning of the quest phase when more Osgiliath locations lie in the staging area than players, and not when there are as many", (effects) => {
  const { made, run } = atQuestStart(STAGED, effects);
  expect(offered(made, run.state)).toBe(true);
  const fewer = atQuestStart({ ...STAGED, staging: [HARBOR] }, effects);
  expect(offered(fewer.made, fewer.run.state)).toBe(false);
});

lineSpec("902501:A:3", "Response: not offered when no non-unique location can be chosen, though more Osgiliath locations are staged than players", (effects) => {
  const withOne = atQuestStart({ staging: [HARBOR, BRIDGE, SQUARE], play: ["ally"] }, effects);
  expect(offered(withOne.made, withOne.run.state)).toBe(true);
  // The Osgiliath locations here are unique, so with no other location in play nothing can be chosen.
  const none = atQuestStart({ staging: [HARBOR, BRIDGE], play: ["ally"] }, effects);
  expect(offered(none.made, none.run.state)).toBe(false);
});

lineSpec("902501:A:3", "Response: the chosen location, staged or active, takes the progress made beyond the active location's quest points when the players quest successfully", (effects) => {
  const { made, run } = atQuestStart(STAGED, effects);
  const done = questWithChoice(made, run, SQUARE);
  // West Quarter took the 1 progress it needed and was explored; the leftover 1 went on the staged Ruined Square, not on the quest.
  expect(cardOf(done.state, WEST)?.zone).not.toBe("activeLocation");
  expect(cardOf(done.state, SQUARE)).toMatchObject({ zone: "staging", progress: 1 });
  expect(done.state.cards[done.state.questStage ?? ""]?.progress ?? 0).toBe(0);
});

lineSpec("902501:A:3", "Response: with a staged location chosen the leftover progress is not placed on the current quest, while the quest takes it when nobody chose", (effects) => {
  const chosen = atQuestStart(STAGED, effects);
  const withResponse = questWithChoice(chosen.made, chosen.run, SQUARE);
  const plainMade = table({ phase: "Planning", ...STAGED }, effects);
  const plain = questWithChoice(plainMade, send(opened(plainMade), { type: "Pass" }, plainMade.ctx), null);
  expect(plain.state.cards[plain.state.questStage ?? ""]?.progress ?? 0).toBeGreaterThan(withResponse.state.cards[withResponse.state.questStage ?? ""]?.progress ?? 0);
  expect(cardOf(plain.state, SQUARE)?.progress ?? 0).toBe(0);
});

const ARAGORN = "01001";
const VANGUARD = "05058";


/** The encounter phase of a game, then the combat phase, of `seats`, `enemy` engaged with seat 0 and dealt `shadow`; the first player controls West Quarter; `defender` is the code of the character that defends (the Sentinel Aragorn of the first player). */
function attacked(seats: 1 | 2, firstPlayer: 0 | 1, defender: string | null, effects: readonly Effect[]): ScenarioState {
  const heroes = seats === 2 ? [{ code: ARAGORN, seat: 1 }] : [];
  const made = table({ seats, firstPlayer, phase: "Encounter", controlled: [WEST], heroes, engaged: [{ code: VANGUARD, seat: 0 }], deck: ["902502", "f0", "f0", "f0"] }, effects, [ARAGORN, VANGUARD]);
  const run = drive(made, opened(made), (state) => state.window?.kind === "defense");
  const answer: PlayerIntent = defender ? { type: "DeclareDefender", defenderId: idByCode(run.state, defender) } : { type: "DeclareDefender", defenderId: made.hero };
  return drive(made, send(run, answer, made.ctx), (state) => state.pendingAttack == null && state.phase !== "Combat").state;
}

lineSpec("902502:A:2", "Shadow: 'you' is the defending player: a Sentinel character of another player that is destroyed does not make that player return his location, the defending player returns his own", (effects) => {
  // The first player (seat 1) controls West Quarter; seat 0 is attacked and Aragorn, a Sentinel of seat 1, defends and is destroyed: the defending player controls no location, so West Quarter stays.
  const sentinel = attacked(2, 1, ARAGORN, effects);
  expect(cardOf(sentinel, ARAGORN)?.zone).toBe("discard");
  expect(cardOf(sentinel, "902502")?.zone).not.toBe("encounterDeck");
  expect(cardOf(sentinel, WEST)).toMatchObject({ zone: "play", controller: 1 });
  // One player, who is the first player and controls West Quarter: his hero defends the Vanguard (Attack 8 against Defense 2 and 6 hit points) and is destroyed, so he returns it.
  const killed = attacked(1, 0, null, effects);
  expect(cardOf(killed, "dh1")?.zone).toBe("discard");
  expect(cardOf(killed, WEST)?.zone).toBe("staging");
  expect(cardOf(killed, WEST)?.controller ?? null).toBeNull();
});

lineSpec("902507:A:1", "Forced: the attachment of the highest cost the player controls is discarded, not a cheaper one", (effects) => {
  // Celebrian's Stone costs 2 and the stand-in attachment 0; both are on the hero of the player who takes control.
  const made = table({ staging: ["902507"], attached: [{ code: "attachment", to: "dh1" }, { code: "01027", to: "dh1" }] }, effects, ["01027"]);
  const done = resolveRecords(made.state, made.ctx, "902507", "forced", idOf(made.state, "902507"));
  expect(cardOf(done.state, "01027")?.zone).toBe("discard");
  expect(cardOf(done.state, "attachment")?.zone).not.toBe("discard");
});

// Haradrim Warrior's Forced bonus lasts only to the end of the round (a lasting effect, faq.lasting-effects). Its Archery 2 in the staging area is distributed to the first hero each combat phase.
const WARRIOR = "902503";
const warriorStat = (state: ScenarioState, made: LayoutTable, name: "attack" | "defense"): number => modifiedStat(state, state.cards[idOf(state, WARRIOR)]!, name, made.ctx.cards);
const nextRound = (made: LayoutTable, from: Run): Run => {
  const round = from.state.round;
  let now = from;
  for (let guard = 0; guard < 40 && now.state.round === round; guard += 1) {
    now = now.state.window?.kind === "archery" ? send(now, { type: "Distribute", assignments: [{ cardId: made.hero2, amount: 2 }] }, made.ctx) : drive(made, now, (state) => state.round > round || state.window?.kind === "archery");
  }
  return now;
};

describe("902503:A:3 the lasting effect: until the end of the round, and again on a second engagement", () => {
  lineSpec("902503:A:3", "Forced: the +X Attack and +X Defense given after it engages a player end at the end of the round, and a second engagement gives them again", (effects) => {
    const layout = { controlled: [WEST, "06101"], staging: [WARRIOR], threat: [5, 5] } as const;
    const held = playedLayout(ID, layout, announce("engaged", WARRIOR), effects);
    expect([warriorStat(held.run.state, held.table, "attack"), warriorStat(held.run.state, held.table, "defense")]).toEqual([5, 5]);
    const ended = nextRound(held.table, held.run);
    expect([warriorStat(ended.state, held.table, "attack"), warriorStat(ended.state, held.table, "defense")]).toEqual([3, 3]);
    const again = playedLayout(ID, layout, [announce("engaged", WARRIOR), announce("engaged", WARRIOR)], effects);
    expect(warriorStat(again.run.state, again.table, "attack")).toBe(7);
  });
});
