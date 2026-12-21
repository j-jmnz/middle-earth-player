// Rules: rr.quest-advancement, rr.step-3-4, rr.search, rr.removed-from-the-game, rr.forced, rr.action, faq.progress-without-advancing, emce.side-quests-in-play (data/rules/entries.json); ledger lines 500004:A:1, 500004:B:1, 500004:B:2, 500005:A:1, 500005:B:1, 500005:B:2, 500005:B:3, 500015:A:1, 500015:A:2 (docs/scenarios/alep-standalone-scenarios/the-scouring-of-the-shire.md)
// An audit of The Scouring of the Shire, the stages The Battle of Bywater and The Very Last Stroke and Gríma's Choice: each test is built from the printed words, the rule spans and the readings of the scenario's file, on the smallest table of the scene kit, and runs again without its line's records.
import { describe, expect } from "vitest";

import { lineSpec } from "../../../../test/harness/line-spec.ts";
import { answering, drive, idOf, legalIntents, resolveRecords, send, start, statOf, tableFromLayout, type Layout, type LayoutTable } from "../../../../test/harness/scene-kit.ts";
import type { Effect } from "../../../catalog/boundary.ts";
import type { ScenarioState } from "../../../rules/core/state.ts";
import type { PlayerIntent } from "../../../rules/engine/reduce.ts";
import { syncConstants } from "../../../rules/interpret/constants.ts";

const SID = "the-scouring-of-the-shire";
const EOWYN = "01007";
const tableOf = (effects: readonly Effect[], round = 0) => (layout: Layout): LayoutTable => tableFromLayout(SID, { stage: "500003", ...layout }, { effects, extra: [EOWYN], round });
const codeOf = (state: ScenarioState, id: string): string => state.cards[id]?.code ?? "";
const zoneOf = (state: ScenarioState, code: string): string | undefined => state.cards[idOf(state, code)]?.zone;
const stageCode = (state: ScenarioState): string => codeOf(state, state.questStage ?? "");
const inStaging = (state: ScenarioState): string[] => state.staging.map((id) => codeOf(state, id));
const engagedWith = (state: ScenarioState, seat: number): string[] => (state.seats[seat]?.engaged ?? []).map((id) => codeOf(state, id));

/**
 * The round is played from the layout's phase (Planning) to the end of the quest phase: the first player chooses `current` (the main quest when absent) when asked, the heroes of each seat (or `commit`) commit, `use` names
 * the Responses taken when offered, and the other choices take `pick`.
 */
function questRound(made: LayoutTable, options: { current?: string; commit?: readonly string[]; pick?: (state: ScenarioState) => string; use?: readonly string[] } = {}): ScenarioState {
  let run = start(syncConstants(made.state, made.ctx));
  const committed = new Set<number>();
  for (let guard = 0; guard < 80 && !run.state.lost && !run.state.stageCleared; guard += 1) {
    const state = run.state;
    if (state.phase !== "Planning" && state.phase !== "Quest" && state.window?.kind !== "choose") break;
    if (state.window?.kind === "choose") {
      const wanted = options.current ? state.window.options.find((id) => codeOf(state, id) === options.current) : undefined;
      const main = state.window.options.includes("main") && options.current == null ? "main" : undefined;
      run = send(run, { type: "Choose", optionId: wanted ?? main ?? options.pick?.(state) ?? state.window.options[0] ?? "" }, made.ctx);
      continue;
    }
    const intents = legalIntents(state, made.ctx);
    const response = intents.find((intent) => intent.type === "Trigger" && options.use?.includes(intent.effectId) === true);
    if (response) {
      run = send(run, response as PlayerIntent, made.ctx);
      continue;
    }
    const commit = intents.find((intent) => intent.type === "Commit");
    if (commit && !committed.has(state.activeSeat)) {
      committed.add(state.activeSeat);
      const own = options.commit ? options.commit.map((code) => idOf(made.state, code)).filter((id) => state.cards[id]?.controller === state.activeSeat) : [...(state.seats[state.activeSeat]?.heroes ?? [])];
      if (own.length > 0) {
        run = send(run, { type: "Commit", cardIds: own }, made.ctx);
        continue;
      }
    }
    const pass = intents.find((intent) => intent.type === "Pass");
    if (!pass) break;
    run = send(run, pass as PlayerIntent, made.ctx);
  }
  return run.state;
}

describe("500004 The Battle of Bywater", () => {
  const revealed = (effects: readonly Effect[], layout: Layout): ScenarioState => {
    const made = tableOf(effects)({ stage: "500004", side: "A", ...layout });
    return resolveRecords(made.state, made.ctx, "500004", "whenRevealed", idOf(made.state, "500004")).state;
  };
  lineSpec("500004:A:1", "Shirriff enemies in play and in the encounter deck leave the game; the first player searches the victory display for Gang of Ruffians and engages it", (effects) => {
    const done = revealed(effects, { seats: 1, engaged: [{ code: "500023", seat: 0 }], deck: ["500023", "500024"], victory: ["500026"] });
    expect(engagedWith(done, 0)).toEqual(["500026"]);
    expect(Object.values(done.cards).filter((card) => card.code === "500023").map((card) => card.zone).every((zone) => zone !== "engaged" && zone !== "encounterDeck")).toBe(true);
  });
  lineSpec("500004:A:1", "with two players the player not engaged with a Ruffian searches the deck for one and engages it", (effects) => {
    const done = revealed(effects, { seats: 2, deck: ["500024"], victory: ["500026"] });
    expect([engagedWith(done, 0), engagedWith(done, 1)]).toEqual([["500026"], ["500024"]]);
  });
  lineSpec("500004:A:1", "X enemies are discarded from the encounter deck and added to the staging area, X being the number of encounter side quests in play, which then leave the game", (effects) => {
    const done = revealed(effects, { seats: 1, staging: ["500016", "500017"], deck: ["f0", "f0", "f0", "f0"], victory: ["500026"] });
    expect(inStaging(done).filter((code) => code === "f0")).toHaveLength(2);
    expect(inStaging(done)).not.toContain("500016");
    expect(inStaging(done)).not.toContain("500017");
    // With no Gang of Ruffians to find, the steps after the search are not resolved: the side quest stays in play.
    const none = revealed(effects, { seats: 1, staging: ["500016"], deck: ["f0", "f0"] });
    expect(inStaging(none)).toContain("500016");
    expect(inStaging(none)).not.toContain("f0");
  });
  lineSpec("500004:B:1", "Ruffian enemies are indestructible while any Ruffian in play has hit points left", (effects) => {
    const hurt = tableOf(effects)({ stage: "500004", seats: 1, engaged: [{ code: "500024", seat: 0, damage: 1 }, "f0"].slice(0, 1) as Layout["engaged"] });
    expect(statOf(hurt.state, hurt.ctx.cards, "500024", "indestructible")).toBe(1);
    const spent = tableOf(effects)({ stage: "500004", seats: 1, engaged: [{ code: "500024", seat: 0, damage: 2 }, { code: "500025", seat: 0, damage: 3 }] });
    expect(statOf(spent.state, spent.ctx.cards, "500024", "indestructible")).toBe(0);
    const mixed = tableOf(effects)({ stage: "500004", seats: 1, engaged: [{ code: "500024", seat: 0, damage: 2 }, { code: "500025", seat: 0 }] });
    expect([statOf(mixed.state, mixed.ctx.cards, "500024", "indestructible"), statOf(mixed.state, mixed.ctx.cards, "500025", "indestructible")]).toEqual([1, 1]);
  });
  lineSpec("500004:B:2", "with no enemies in play the quest advances to the next stage, and it does not while an enemy is in play", (effects) => {
    const empty = tableOf(effects, 1)({ stage: "500004", seats: 1, phase: "Quest", setAside: ["500007", "500015"], deck: ["place", "place", "place"] });
    const done = drive(empty, start(syncConstants(empty.state, empty.ctx)), (state) => state.phase !== "Quest");
    expect(stageCode(done.state)).toBe("500005");
    const held = tableOf(effects, 1)({ stage: "500004", seats: 1, phase: "Quest", staging: ["500024"], deck: ["f0", "f0", "f0"] });
    expect(stageCode(drive(held, start(syncConstants(held.state, held.ctx)), (state) => state.phase !== "Quest").state)).toBe("500004");
  });
});

describe("500005 The Very Last Stroke", () => {
  lineSpec("500005:A:1", "When Revealed: Saruman and Gríma's Choice join the staging area, and in the combat phase the phase ends", (effects) => {
    const made = tableOf(effects)({ stage: "500005", side: "A", seats: 1, phase: "Quest", setAside: ["500007", "500015"], deck: ["f0"] });
    const done = resolveRecords(made.state, made.ctx, "500005", "whenRevealed", idOf(made.state, "500005")).state;
    expect(inStaging(done)).toEqual(expect.arrayContaining(["500007", "500015"]));
    // Revealed in the combat phase it ends the phase: the engaged enemy makes no attack.
    const combat = tableOf(effects)({ stage: "500005", side: "A", seats: 1, phase: "Combat", setAside: ["500007", "500015"], engaged: [{ code: "500024", seat: 0 }], deck: ["f0", "f0"] });
    const revealedInCombat = resolveRecords(combat.state, combat.ctx, "500005", "whenRevealed", idOf(combat.state, "500005"), undefined, false);
    const next = drive(combat, revealedInCombat, (state) => state.phase !== "Combat" || state.window?.kind === "defense");
    expect(next.state.window?.kind).not.toBe("defense");
    expect(next.state.phase).not.toBe("Combat");
  });
  lineSpec("500005:B:1", "X is 6 Per Player quest points", (effects) => {
    const one = tableOf(effects)({ stage: "500005", seats: 1 });
    const two = tableOf(effects)({ stage: "500005", seats: 2 });
    expect([statOf(one.state, one.ctx.cards, "500005", "questPoints"), statOf(two.state, two.ctx.cards, "500005", "questPoints")]).toEqual([6, 12]);
  });
  // Saruman (Threat 4) holds 1 or 5 tokens and gets 1 more at the end of the staging step; Éowyn (Willpower 4) quests with the two heroes: 8 - 4 = 4 progress.
  const progressWith = (effects: readonly Effect[], saruman: { code: string; resources: number }): number | undefined => {
    const made = tableOf(effects)({ stage: "500005", seats: 1, phase: "Planning", heroes: [{ code: EOWYN }], staging: [saruman], deck: ["f0", "f0", "f0"] });
    return questRound(made, { commit: ["dh1", "dh2", EOWYN] }).cards[made.state.questStage ?? ""]?.progress;
  };
  lineSpec("500005:B:1", "this stage cannot have more progress than the resource tokens on Saruman", (effects) => {
    expect(progressWith(effects, { code: "500007", resources: 1 })).toBe(2);
    expect(progressWith(effects, { code: "500007", resources: 5 })).toBe(4);
  });
  lineSpec("500005:B:2", "Action: exhaust a hero and discard 1 resource from its pool to add 1 resource token to Saruman, while Saruman is in play", (effects) => {
    const made = tableOf(effects)({ stage: "500005", seats: 1, phase: "Quest", staging: ["500007"], heroResources: 1, deck: ["f0"] });
    const trigger = legalIntents(made.state, made.ctx).find((intent) => intent.type === "Trigger" && intent.effectId === "500005:action:1");
    expect(trigger).toBeDefined();
    const done = drive(made, send(start(syncConstants(made.state, made.ctx)), trigger as PlayerIntent, made.ctx), (state) => state.window?.kind !== "choose", answering("dh1").pick).state;
    expect(done.cards[idOf(done, "dh1")]).toMatchObject({ exhausted: true, resources: 0 });
    expect(done.cards[idOf(done, "500007")]?.resources).toBe(1);
    const absent = tableOf(effects)({ stage: "500005", seats: 1, phase: "Quest", heroResources: 1, deck: ["f0"] });
    expect(legalIntents(absent.state, absent.ctx).some((intent) => intent.type === "Trigger" && intent.effectId === "500005:action:1")).toBe(false);
  });
  lineSpec("500005:B:3", "this stage cannot be defeated while Saruman is in play; defeating it wins the game", (effects) => {
    const quest = (staging: Layout["staging"]) => questRound(tableOf(effects)({ stage: "500005", seats: 1, phase: "Planning", progress: 4, heroes: [{ code: EOWYN }], staging, deck: ["f0", "f0", "f0"] }), { commit: ["dh1", "dh2", EOWYN] });
    const held = quest([{ code: "500007", resources: 6 }]);
    expect(held.stageCleared).not.toBe(true);
    expect(stageCode(held)).toBe("500005");
    const free = quest([]);
    expect(free.stageCleared).toBe(true);
  });
});

describe("500015 Gríma's Choice", () => {
  lineSpec("500015:A:1", "X is 3 Per Player quest points", (effects) => {
    const one = tableOf(effects)({ stage: "500005", seats: 1, staging: ["500015"] });
    const two = tableOf(effects)({ stage: "500005", seats: 2, staging: ["500015"] });
    expect([statOf(one.state, one.ctx.cards, "500015", "questPoints"), statOf(two.state, two.ctx.cards, "500015", "questPoints")]).toEqual([3, 6]);
  });
  // The first player chooses the current quest at the start of the quest phase: the ids offered.
  const offered = (effects: readonly Effect[], progress: number): string[] => {
    const made = tableOf(effects)({ stage: "500005", seats: 1, phase: "Planning", progress, staging: ["500007", "500015", "500016"], deck: ["f0", "f0"] });
    const run = drive(made, start(syncConstants(made.state, made.ctx)), (state) => state.window?.kind === "choose");
    return run.state.window?.kind === "choose" ? run.state.window.options.map((id) => (id === "main" ? id : codeOf(run.state, id))) : [];
  };
  lineSpec("500015:A:1", "this stage cannot be chosen as the current quest while The Very Last Stroke has remaining quest points", (effects) => {
    expect(offered(effects, 3)).toEqual(expect.arrayContaining(["main", "500016"]));
    expect(offered(effects, 3)).not.toContain("500015");
    expect(offered(effects, 6)).toContain("500015");
  });
  lineSpec("500015:A:2", "Forced: when this stage is defeated, Saruman is discarded from play", (effects) => {
    const made = tableOf(effects)({ stage: "500005", seats: 1, phase: "Planning", progress: 6, heroes: [{ code: EOWYN }], staging: ["500007", { code: "500015", progress: 1 }], deck: ["f0", "f0"] });
    const done = questRound(made, { current: "500015", commit: ["dh1", "dh2", EOWYN] });
    expect(zoneOf(done, "500007")).not.toBe("staging");
    expect(zoneOf(done, "500015")).not.toBe("staging");
  });
});
