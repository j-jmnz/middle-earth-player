// Rules: hob.multiple-stages-in-play, hob.current-quest-stage, rr.when, rr.effects, rr.cannot, rr.optional-engagement, rr.step-5-3, rr.travel, rr.step-4-2, rr.in-player-order, rr.defending-player, rr.attacks-outside-the-combat-phase, rr.step-6-4-2, rr.step-6-4-3, rr.destroy, rr.ownership-and-control, rr.lasting-effects, rr.modifiers, faq.lasting-effects, faq.enemy-attacks-outside-combat (data/rules/entries.json).
// The Battle of Five Armies Nightmare deck (906001 to 906007), each test from the printed line (data/printed/nightmare.json) on a table built from data/ by the layout kit, and run again without the records of its line (`lineSpec`). The stages 2 to 4 are in play together
// (`inPlay`, as the stage 1 When Revealed leaves them) or the table stands at stage 5. The single-step moments are rows of nightmare.test.ts.
import { describe, expect } from "vitest";

import type { Effect } from "../../../catalog/boundary.ts";
import { modifiedStat } from "../../../rules/core/keywords.ts";
import { spawn } from "../../../rules/core/zones.ts";
import { flagged, updateCard, type GameEvent, type ScenarioState } from "../../../rules/core/state.ts";
import { settle } from "../../../rules/engine/machine.ts";
import { runInstruction } from "../../../rules/interpret/interpret.ts";
import { syncConstants } from "../../../rules/interpret/constants.ts";
import { asCurrentQuest } from "../../../rules/families/sidequests/fixture.ts";
import { fightEnemy, first, legalTargets, resolveRecords, send, start, tableFromLayout, type Layout } from "../../../../test/harness/scene-kit.ts";
import { lineSpec } from "../../../../test/harness/line-spec.ts";

const ID = "the-battle-of-five-armies";
const [S1, S2, S3, S4, S5] = ["132075", "132076", "132077", "132078", "132079"] as const;
const SIDE_QUEST = "10034";
const table = (effects: readonly Effect[], layout: Layout = {}) => tableFromLayout(ID, { stage: S1, nightmare: "906001", ...layout }, { effects, extra: [SIDE_QUEST] });
// Stage 1's When Revealed has put stages 2, 3 and 4 into play, with side B up; stage 2 is the current stage.
function inPlay(effects: readonly Effect[], layout: Layout = {}) {
  const made = table(effects, layout);
  const run = resolveRecords(made.state, made.ctx, S1, "whenRevealed", first(made.state, S1));
  return { ...made, state: syncConstants(run.state, made.ctx) };
}
const idOf = (state: ScenarioState, code: string): string => Object.values(state.cards).find((card) => card.code === code)?.id ?? "";
const progressOn = (state: ScenarioState, code: string): number => state.cards[idOf(state, code)]?.progress ?? 0;
const withProgress = (state: ScenarioState, code: string, progress: number): ScenarioState => updateCard(state, idOf(state, code), { progress });
const threatOf = (state: ScenarioState, seat = 0): number => state.seats[seat]?.threat ?? -1;
const current = (state: ScenarioState): string | undefined => (state.questStage ? state.cards[state.questStage]?.code : undefined);
const SOURCE = { seat: 0, sourceId: null } as const;
const END_OF_ROUND = { trigger: "endOfRound", seat: null, phase: "End of round" } as GameEvent;
// A player side quest in the staging area, the current quest, holding `progress`.
function withSideQuest(state: ScenarioState, progress: number): { state: ScenarioState; id: string } {
  const made = spawn({ ...state, sideQuests: true }, SIDE_QUEST, { zone: "staging" });
  return { id: made.id, state: asCurrentQuest(updateCard(made.state, made.id, { progress }), made.id) };
}

// ---- 906001 The Battle of Five Armies Nightmare ----
describe("906001:A:2 at stage 5B each instruction to remove progress from a quest stage places 1 progress on the setup card instead", () => {
  lineSpec("906001:A:2", "at stage 5B the instruction places 1 progress on the setup card even though the stage holds none, whatever the amount", (effects) => {
    const made = table(effects, { stage: S5 });
    const setup = idOf(made.state, "906001");
    const removed = runInstruction(made.state, { verb: "RemoveProgressFromQuest", amount: 2 }, SOURCE, made.ctx, []);
    expect(removed.cards[setup]?.progress, "an instruction to remove 2").toBe(1);
    const all = runInstruction(removed, { verb: "RemoveAllQuestProgress" }, SOURCE, made.ctx, []);
    expect(all.cards[setup]?.progress, "a second instruction, to remove all").toBe(2);
    const stages = runInstruction(all, { verb: "RemoveProgressFromStages", amount: 1 }, SOURCE, made.ctx, []);
    expect(stages.cards[setup]?.progress, "one instruction, however many stages").toBe(3);
  });
  lineSpec("906001:A:2", "before stage 5B a removal works as it prints and the setup card takes none", (effects) => {
    const made = inPlay(effects);
    const setup = idOf(made.state, "906001");
    const ready = withProgress(made.state, S2, 3);
    const removed = runInstruction(ready, { verb: "RemoveProgressFromQuest", amount: 2 }, SOURCE, made.ctx, []);
    expect(progressOn(removed, S2), "2 progress come off stage 2").toBe(1);
    expect(removed.cards[setup]?.progress ?? 0, "nothing on the setup card before stage 5B").toBe(0);
    const at5 = table(effects, { stage: S5 });
    expect(runInstruction(at5.state, { verb: "RemoveProgressFromQuest", amount: 2 }, SOURCE, at5.ctx, []).cards[idOf(at5.state, "906001")]?.progress, "at stage 5B, for contrast").toBe(1);
  });
});
describe("906001:A:3 to A:7 the players lose when the setup card holds 5, 7, 9 or 11 progress for the players in the game", () => {
  // The layout kit builds 1 or 2 seats by type; the engine's state takes any number.
  const lostAt = (effects: readonly Effect[], seats: 1 | 2 | 3 | 4, progress: number): boolean => {
    const made = table(effects, { stage: S5, seats: Math.min(seats, 2) as 1 | 2, nightmare: { code: "906001", progress } });
    // A third or fourth player is a copy of the second seat.
    const filled = seats > 2 ? { ...made.state, seatCount: seats as 1 | 2, seats: [...made.state.seats, ...Array.from({ length: seats - 2 }, () => made.state.seats[1]!)] as unknown as ScenarioState["seats"] } : made.state;
    return Boolean(settle({ ...filled, window: null }, made.ctx, []).lost);
  };
  lineSpec("906001:A:3", "the players lose the game when the setup card holds X progress: the progress that reaches X loses at once", (effects) => {
    const made = table(effects, { stage: S5, nightmare: { code: "906001", progress: 4 } });
    expect(Boolean(settle({ ...made.state, window: null }, made.ctx, []).lost), "4 progress").toBe(false);
    const more = updateCard(made.state, idOf(made.state, "906001"), { progress: 5 });
    expect(Boolean(settle({ ...more, window: null }, made.ctx, []).lost), "the 5th progress").toBe(true);
  });
  lineSpec("906001:A:4", "1 player: X equals 5, so 5 progress lose the game and 4 do not", (effects) => {
    expect(lostAt(effects, 1, 5), "5 progress").toBe(true);
    expect(lostAt(effects, 1, 4), "4 progress").toBe(false);
  });
  lineSpec("906001:A:5", "2 players: X equals 7, so 7 progress lose the game and 6 do not", (effects) => {
    expect(lostAt(effects, 2, 7), "7 progress").toBe(true);
    expect(lostAt(effects, 2, 6), "6 progress, which is a loss for 1 player").toBe(false);
  });
  lineSpec("906001:A:6", "3 players: X equals 9, so 9 progress lose the game and 8 do not", (effects) => {
    expect(lostAt(effects, 3, 9), "9 progress").toBe(true);
    expect(lostAt(effects, 3, 8), "8 progress").toBe(false);
  });
  lineSpec("906001:A:7", "4 players: X equals 11, so 11 progress lose the game and 10 do not", (effects) => {
    expect(lostAt(effects, 4, 11), "11 progress").toBe(true);
    expect(lostAt(effects, 4, 10), "10 progress").toBe(false);
  });
});

// ---- 906002 Great Warg ----
describe("906002 Great Warg", () => {
  const warg = (effects: readonly Effect[], layout: Layout, tweak?: (state: ScenarioState) => ScenarioState, damage = 5) =>
    fightEnemy((one) => table(effects, one), "f0", "906002", { stage: S3, seats: 1 as const, progress: 4, ...layout }, { tweak: (state, made) => (tweak ?? ((same) => same))(updateCard(state, made.hero, { damage })) });
  lineSpec("906002:A:1", "Forced: after Great Warg attacks and destroys a character all progress is removed from the current quest, and the other stages keep theirs", (effects) => {
    const out = warg(effects, {});
    expect(out.run.state.cards[out.made.hero]?.zone, "the defender is destroyed").not.toBe("heroes");
    expect(progressOn(out.run.state, S3), "stage 3 is the current stage, the main quest").toBe(0);
  });
  lineSpec("906002:A:1", "no character destroyed, no progress removed", (effects) => {
    const hit = warg(effects, {}, undefined, 0);
    expect(hit.run.state.cards[hit.made.hero]?.zone, "3 damage on 6 hit points").toBe("heroes");
    expect(progressOn(hit.run.state, S3), "stage 3 keeps its progress").toBe(4);
    expect(progressOn(warg(effects, {}).run.state, S3), "contrast: a destroyed character").toBe(0);
  });
  lineSpec("906002:A:1", "with a player side quest in the staging area that is not the current quest, the main quest stage loses its progress and the side quest keeps its own", (effects) => {
    let side = "";
    const out = warg(effects, {}, (state) => {
      const made = spawn({ ...state, sideQuests: true }, SIDE_QUEST, { zone: "staging" });
      side = made.id;
      return updateCard(made.state, made.id, { progress: 3 });
    });
    expect(progressOn(out.run.state, S3), "stage 3 is the current stage, the main quest").toBe(0);
    expect(out.run.state.cards[side]?.progress, "the side quest").toBe(3);
  });
  lineSpec("906002:A:1", "with a player side quest as the current quest its progress is removed and the main quest stage keeps its own", (effects) => {
    let side = "";
    const out = warg(effects, {}, (state) => {
      const made = withSideQuest(state, 3);
      side = made.id;
      return { ...made.state, modifiers: made.state.modifiers.map((modifier) => (modifier.stat === "currentQuest" ? { ...modifier, until: "endOfRound" as const } : modifier)) };
    });
    expect(out.run.state.cards[side]?.progress, "the side quest, the current quest").toBe(0);
    expect(progressOn(out.run.state, S3), "stage 3, the main quest").toBe(4);
  });
  lineSpec("906002:A:2", "Shadow: the defending player chooses and discards 1 attachment he controls, one of any character", (effects) => {
    const out = fightEnemy((one) => table(effects, one), "906002", "f0", { stage: S5, seats: 1 as const, attached: [{ code: "attachment", to: "dh2" }] });
    const attachment = idOf(out.run.state, "attachment");
    expect(out.run.state.cards[attachment]?.zone, "discarded").not.toBe("attached");
    expect(out.run.state.cards[out.made.hero2]?.attachments ?? [], "no longer on the hero").toEqual([]);
  });
  lineSpec("906002:A:2", "Shadow: with no attachment to discard nothing happens", (effects) => {
    const bare = fightEnemy((one) => table(effects, one), "906002", "f0", { stage: S5, seats: 1 as const });
    expect(bare.run.state.cards[bare.made.hero]?.zone).toBe("heroes");
    const held = fightEnemy((one) => table(effects, one), "906002", "f0", { stage: S5, seats: 1 as const, attached: [{ code: "attachment", to: "dh2" }] });
    expect(held.run.state.cards[held.made.hero2]?.attachments ?? [], "contrast: one to discard").toEqual([]);
  });
});

// ---- 906003 Frenzied Warg-Rider ----
describe("906003 Frenzied Warg-Rider", () => {
  lineSpec("906003:A:1", "Forced: when it attacks 1 progress comes off each quest stage in play that holds some", (effects) => {
    const made = inPlay(effects, { staging: ["906003"] });
    const ready = withProgress(withProgress(made.state, S2, 3), S3, 1);
    const run = resolveRecords(ready, made.ctx, "906003", "forced", idOf(ready, "906003"));
    expect([progressOn(run.state, S2), progressOn(run.state, S3), progressOn(run.state, S4)]).toEqual([2, 0, 0]);
  });
  lineSpec("906003:A:1", "Forced: at stage 5B the removal is one instruction: 1 progress goes on the setup card", (effects) => {
    const made = table(effects, { stage: S5, staging: ["906003"] });
    const run = resolveRecords(made.state, made.ctx, "906003", "forced", idOf(made.state, "906003"));
    expect(run.state.cards[idOf(run.state, "906001")]?.progress).toBe(1);
  });
  lineSpec("906003:A:2", "Shadow: 1 damage to the defending character, 2 when the current quest has no progress", (effects) => {
    const some = fightEnemy((one) => table(effects, one), "906003", "f0", { stage: S3, seats: 1 as const, progress: 2 });
    expect(some.run.state.cards[some.made.hero]?.damage, "progress on the current quest").toBe(1);
    const none = fightEnemy((one) => table(effects, one), "906003", "f0", { stage: S3, seats: 1 as const, progress: 0 });
    expect(none.run.state.cards[none.made.hero]?.damage, "no progress on it").toBe(2);
  });
  lineSpec("906003:A:2", "Shadow: an undefended attack has no defending character, so the shadow deals no damage of its own", (effects) => {
    const bare = fightEnemy((one) => table(effects, one), "906003", "f0", { stage: S3, seats: 1 as const, progress: 0 }, { undefended: true });
    expect(bare.run.state.cards[bare.made.hero]?.damage, "only the 1 undefended damage of the attack").toBe(1);
    const defended = fightEnemy((one) => table(effects, one), "906003", "f0", { stage: S3, seats: 1 as const, progress: 0 });
    expect(defended.run.state.cards[defended.made.hero]?.damage, "contrast: a defended attack").toBe(2);
  });
});

// ---- 906004 Gundabad Elite ----
describe("906004:A:2 Gundabad Elite: at the end of the round, in the staging area, the first player removes 2 progress from the current quest or it attacks him", () => {
  const atEnd = (effects: readonly Effect[], layout: Layout, answers: readonly string[]) => {
    const made = table(effects, { staging: ["906004"], deck: ["f0", "f0", "f0"], ...layout });
    const fired = resolveRecords(made.state, made.ctx, "906004", "forced", idOf(made.state, "906004"), (state) => {
      const options = (state.window as { options?: string[] } | null)?.options ?? [];
      const wanted = answers[0];
      return options.includes(wanted ?? "") ? (wanted as string) : (options[0] ?? "");
    });
    return { made, state: fired.state };
  };
  lineSpec("906004:A:2", "with 2 progress to remove the first player may remove 2 progress from the current quest", (effects) => {
    const out = atEnd(effects, { stage: S3, progress: 3 }, ["remove"]);
    expect(progressOn(out.state, S3)).toBe(1);
    expect(out.state.pendingAttack, "no attack").toBeNull();
  });
  lineSpec("906004:A:2", "or he lets it attack him from the staging area, dealt a shadow card", (effects) => {
    const out = atEnd(effects, { stage: S3, progress: 3 }, ["attack"]);
    expect(progressOn(out.state, S3), "no progress removed").toBe(3);
    expect(out.state.pendingAttack, "an attack from the staging area on the first player").toMatchObject({ seat: 0, fromStaging: true });
  });
  lineSpec("906004:A:2", "with less than 2 progress, before stage 5B, the removal is not offered and it attacks", (effects) => {
    const out = atEnd(effects, { stage: S3, progress: 1 }, ["remove"]);
    expect(out.state.pendingAttack, "it attacks").toMatchObject({ seat: 0, fromStaging: true });
    expect(progressOn(out.state, S3)).toBe(1);
  });
  lineSpec("906004:A:2", "at stage 5B the removal is offered with no progress to remove, and it places 1 progress on the setup card", (effects) => {
    const out = atEnd(effects, { stage: S5 }, ["remove"]);
    expect(out.state.cards[idOf(out.state, "906001")]?.progress, "1 progress on the setup card").toBe(1);
    expect(out.state.pendingAttack, "no attack").toBeNull();
  });
});

// ---- 906005 Embattled Valley ----
describe("906005 Embattled Valley", () => {
  const damageOf = (state: ScenarioState): number => state.seats.reduce((sum, seat) => sum + seat.heroes.reduce((inner, id) => inner + (state.cards[id]?.damage ?? 0), 0), 0);
  lineSpec("906005:A:1", "Forced: at the end of the round each player assigns X damage among his heroes, X the quest stages in play with no progress", (effects) => {
    const made = inPlay(effects, { staging: ["906005"], seats: 2 });
    const ready = withProgress(made.state, S3, 1);
    const run = resolveRecords(ready, made.ctx, "906005", "forced", idOf(ready, "906005"));
    expect(damageOf(run.state), "2 stages with no progress, 2 players: 4 damage").toBe(4);
    expect(run.state.seats[1]?.heroes.reduce((sum, id) => sum + (run.state.cards[id]?.damage ?? 0), 0), "the second player's heroes").toBe(2);
  });
  lineSpec("906005:A:1", "X is 0 when every stage holds progress: no damage", (effects) => {
    const made = inPlay(effects, { staging: ["906005"] });
    const full = withProgress(withProgress(withProgress(made.state, S2, 1), S3, 1), S4, 1);
    expect(damageOf(resolveRecords(full, made.ctx, "906005", "forced", idOf(full, "906005")).state)).toBe(0);
    expect(damageOf(resolveRecords(made.state, made.ctx, "906005", "forced", idOf(made.state, "906005")).state), "contrast: 3 stages with none").toBe(3);
  });
  const travelTargets = (made: { ctx: Parameters<typeof legalTargets>[2] }, state: ScenarioState) => legalTargets({ ...state, phase: "Travel", mode: "travel", window: { kind: "travel" }, activeSeat: 0 }, { type: "Travel" }, made.ctx);
  lineSpec("906005:A:2", "Travel: the players exhaust X ready characters, X the quest stages with no progress, chosen by the first player", (effects) => {
    const made = inPlay(effects, { phase: "Travel", staging: ["906005"], engaged: [{ code: "f0", seat: 0 }], play: [{ code: "ally", seat: 0 }] });
    const place = idOf(made.state, "906005");
    expect(travelTargets(made, made.state), "3 ready characters for X = 3").toContain(place);
    const gone = send(start({ ...made.state, mode: "travel", window: { kind: "travel" }, activeSeat: 0 }), { type: "Travel", locationId: place }, made.ctx);
    let after = gone;
    for (let guard = 0; guard < 8 && after.state.window?.kind === "choose"; guard += 1) after = send(after, { type: "Choose", optionId: (after.state.window as unknown as { options: string[] }).options[0] ?? "" }, made.ctx);
    expect(after.state.activeLocation, "the players travel").toBe(place);
    const exhausted = [...(after.state.seats[0]?.heroes ?? []), idOf(after.state, "ally")].filter((id) => after.state.cards[id]?.exhausted);
    expect(exhausted.length, "3 characters are exhausted").toBe(3);
  });
  lineSpec("906005:A:2", "Travel: with fewer than X ready characters the cost cannot be paid and the players cannot travel here", (effects) => {
    const made = inPlay(effects, { phase: "Travel", staging: ["906005"], engaged: [{ code: "f0", seat: 0 }], play: [{ code: "ally", seat: 0 }] });
    const place = idOf(made.state, "906005");
    const tired = updateCard(made.state, idOf(made.state, "ally"), { exhausted: true });
    expect(travelTargets(made, tired), "2 ready characters for X = 3").not.toContain(place);
    expect(travelTargets(made, withProgress(tired, S2, 1)), "X = 2 and 2 ready characters").toContain(place);
    expect(travelTargets(made, made.state), "3 ready characters for X = 3").toContain(place);
  });
});

// ---- 906006 Eastern Ridge ----
describe("906006 Eastern Ridge", () => {
  lineSpec("906006:A:1", "Forced: at the end of the round each player raises his threat by 1 for each quest stage in play with no progress", (effects) => {
    const made = inPlay(effects, { staging: ["906006"], seats: 2 });
    const ready = withProgress(made.state, S4, 2);
    const run = resolveRecords(ready, made.ctx, "906006", "forced", idOf(ready, "906006"));
    expect([threatOf(run.state, 0), threatOf(run.state, 1)], "2 stages with no progress").toEqual([threatOf(ready, 0) + 2, threatOf(ready, 1) + 2]);
  });
  const defenseOf = (state: ScenarioState, id: string | undefined, cards: Parameters<typeof modifiedStat>[3]) => modifiedStat(state, state.cards[id ?? ""]!, "defense", cards);
  lineSpec("906006:A:2", "Shadow: until the end of the phase the attacking enemy gets +1 Defense for each quest stage with no progress", (effects) => {
    const hit = fightEnemy((one) => table(effects, one), "906006", "f0", { stage: S5, seats: 1 as const });
    const base = fightEnemy((one) => table(effects, one), "f0", "f0", { stage: S5, seats: 1 as const });
    expect(defenseOf(hit.during, hit.during.pendingAttack?.enemyId, hit.ctx.cards) - defenseOf(base.during, base.during.pendingAttack?.enemyId, base.ctx.cards), "stage 5 has no progress").toBe(1);
  });
  lineSpec("906006:A:2", "the count is read live until the end of the phase: progress on a stage lowers it, and it comes back as the progress leaves", (effects) => {
    // Stages 2 to 4 in play together, an enemy engaged with the first player attacks with the shadow card dealt.
    const stages = (one: Layout) => {
      const made = inPlay(effects, one);
      const fresh = tableFromLayout(ID, { stage: S1, ...one }, { effects }).state;
      return { ...made, state: { ...made.state, mode: fresh.mode, window: fresh.window } };
    };
    const out = fightEnemy(stages, "906006", "f0", { seats: 1 as const });
    const enemy = out.during.pendingAttack?.enemyId;
    const base = fightEnemy(stages, "f0", "f0", { seats: 1 as const });
    const bare = defenseOf(out.during, enemy, out.ctx.cards) - defenseOf(base.during, base.during.pendingAttack?.enemyId, base.ctx.cards);
    expect(bare, "3 stages with no progress").toBe(3);
    const progressed = withProgress(out.during, S3, 1);
    expect(defenseOf(progressed, enemy, out.ctx.cards) - defenseOf(base.during, base.during.pendingAttack?.enemyId, base.ctx.cards), "progress comes on a stage").toBe(2);
    expect(defenseOf(withProgress(progressed, S3, 0), enemy, out.ctx.cards) - defenseOf(base.during, base.during.pendingAttack?.enemyId, base.ctx.cards), "and goes again").toBe(3);
  });
});

// ---- 906007 Dread Has Come! ----
describe("906007 Dread Has Come!", () => {
  const dread = (effects: readonly Effect[], layout: Layout = {}, bolgAttack = 0) => {
    const made = table(effects, { stage: S3, progress: 0, staging: ["132053"], deck: ["f0", "f0", "f0"], phase: "Quest", ...layout });
    const bolg = idOf(made.state, "132053");
    const weak = bolgAttack === 0 ? made.state : syncConstants({ ...made.state, modifiers: [...made.state.modifiers, { instanceId: bolg, sourceId: bolg, stat: "attack", amount: -bolgAttack, until: "whileSourceInPlay" }] }, made.ctx);
    return { made: { ...made, state: weak }, bolg };
  };
  // The reveal and the attack on the first player: undefended, so the damage lands on the first hero.
  const reveal = (made: ReturnType<typeof dread>["made"]) => {
    const run = resolveRecords(made.state, made.ctx, "906007", "whenRevealed");
    let after: { state: ScenarioState; steps: typeof run.steps } = run;
    for (let guard = 0; guard < 12 && (after.state.pendingAttack != null || after.state.window?.kind === "defense" || after.state.window?.kind === "choose"); guard += 1) {
      const window = after.state.window;
      if (window?.kind === "defense") after = send(after, { type: "Undefended", heroId: made.hero }, made.ctx);
      else if (window?.kind === "choose") after = send(after, { type: "Choose", optionId: window.options[0] ?? "" }, made.ctx);
      else break;
    }
    return after.state;
  };
  const place = (state: ScenarioState, ctx: Parameters<typeof runInstruction>[3], amount: number) => runInstruction(state, { verb: "ProgressQuest", amount }, SOURCE, ctx, []);
  lineSpec("906007:A:1", "When Revealed: Bolg attacks each player; when a character is destroyed no progress can be placed on the current quest this round", (effects) => {
    const { made } = dread(effects, { seats: 1 });
    const after = reveal({ ...made, state: updateCard(made.state, made.hero, { damage: 5 }) });
    expect(after.cards[made.hero]?.zone, "the hero is destroyed").not.toBe("heroes");
    expect(flagged(after, "table", "noProgressOnCurrentQuest")).toBe(true);
    expect(progressOn(place(after, made.ctx, 3), S3), "no progress on the current quest").toBe(0);
  });
  lineSpec("906007:A:1", "no character destroyed: progress can still be placed", (effects) => {
    const { made } = dread(effects, { seats: 1 }, 20);
    const after = reveal(made);
    expect(flagged(after, "table", "noProgressOnCurrentQuest")).toBe(false);
    expect(progressOn(place(after, made.ctx, 3), S3), "progress is placed").toBe(3);
    const hurt = dread(effects, { seats: 1 });
    expect(flagged(reveal({ ...hurt.made, state: updateCard(hurt.made.state, hurt.made.hero, { damage: 5 }) }), "table", "noProgressOnCurrentQuest"), "contrast: a character destroyed").toBe(true);
  });
  lineSpec("906007:A:1", "the bar follows the current quest as it changes: a side quest that becomes the current quest takes none, and the main quest stage takes none while it is the current quest", (effects) => {
    const { made } = dread(effects, { seats: 1 });
    const barred = reveal({ ...made, state: updateCard(made.state, made.hero, { damage: 5 }) });
    const side = withSideQuest(barred, 0);
    const placed = place(syncConstants(side.state, made.ctx), made.ctx, 2);
    expect(placed.cards[side.id]?.progress ?? 0, "the side quest, now the current quest").toBe(0);
    expect(progressOn(place(barred, made.ctx, 2), S3), "the main quest stage as the current quest").toBe(0);
  });
  lineSpec("906007:A:1", "the bar also stops the progress that would go to the active location first", (effects) => {
    const { made } = dread(effects, { seats: 1, active: "place" });
    const barred = reveal({ ...made, state: updateCard(made.state, made.hero, { damage: 5 }) });
    const location = idOf(barred, "place");
    const placed = place(barred, made.ctx, 1);
    expect(placed.cards[location]?.progress ?? 0, "the active location takes none first").toBe(0);
    const open = place(reveal(dread(effects, { seats: 1, active: "place" }, 20).made), made.ctx, 1);
    expect(open.cards[idOf(open, "place")]?.progress, "contrast: with no bar the active location takes it first").toBe(1);
  });
  lineSpec("906007:A:2", "Shadow: the attacking enemy gets +2 Attack", (effects) => {
    const out = fightEnemy((one) => table(effects, one), "906007", "f0", { stage: S5, seats: 1 as const });
    expect(out.run.state.cards[out.made.hero]?.damage, "1 +2 Attack against 2 Defense").toBe(1);
  });
});
