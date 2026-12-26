// Rules: faq.commit-at-once, rr.step-3-2, rr.triggering-condition (data/rules/entries.json); ledger lines 04102:A:1, 02087:A:1, 905602:A:1. A player commits every character at once, uses the Responses to that commit, and then the next player commits.
import { describe, expect, it } from "vitest";

import type { Layout } from "../../../test/harness/layout.ts";
import { idOf, idsOf, legalIntents, legalTargets, type Run, send, start, tableFromLayout } from "../../../test/harness/scene-kit.ts";
import { mustCommitMissing, type PlayerIntent, reduce } from "../engine/reduce.ts";
import { withMode } from "../core/state.ts";
import { commitClosed, noteCommit } from "./commit-once.ts";

const ELDER = "04102";
const TRACKER = "01045";
const FOREST_ROAD = "01099";
const ONCE = "A player commits all their characters to the quest at once";

const quest = (layout: Partial<Layout> = {}) => tableFromLayout("passage-through-mirkwood", { stage: "01120", phase: "Quest", deck: [FOREST_ROAD, FOREST_ROAD], play: [ELDER, TRACKER], ...layout }, { extra: [ELDER, TRACKER] });

describe("a player commits once (faq.commit-at-once)", () => {
  it("refuses a second commit after Longbeard Elder's look at the top card, and still lets the player pass", () => {
    const made = quest();
    const elder = idOf(made.state, ELDER);
    let run = send(start(made.state), { type: "Commit", cardIds: [elder] }, made.ctx);
    run = send(run, { type: "Trigger", cardId: elder, effectId: "04102:response:1" }, made.ctx);
    expect(run.state.window?.kind).toBe("look");
    run = send(run, { type: "Pass" }, made.ctx);
    expect(run.state).toMatchObject({ mode: "questCommit", window: { kind: "pass" }, activeSeat: 0 });
    expect(reduce(run.state, { type: "Commit", cardIds: [made.hero] }, made.ctx)).toMatchObject({ ok: false, reason: ONCE });
    expect(legalTargets(run.state, { type: "Commit" }, made.ctx)).toEqual([]);
    expect(legalIntents(run.state, made.ctx).map((intent) => intent.type)).toEqual(["Pass"]);
  });

  it("commits every character of one commit together, and the mark is gone once the step ends", () => {
    const made = quest({ play: [TRACKER] });
    let run = send(start(made.state), { type: "Commit", cardIds: [made.hero, made.hero2] }, made.ctx);
    expect([made.hero, made.hero2].every((id) => run.state.cards[id]?.committed)).toBe(true);
    expect(run.state.commits).toEqual([0]);
    run = send(run, { type: "Pass" }, made.ctx);
    expect(run.state.mode).not.toBe("questCommit");
    expect(run.state).not.toHaveProperty("commits");
  });

  it("gives the next player their own commit once the first has used the Responses", () => {
    const made = quest({ seats: 2 });
    const theirs = made.seat1Hero ?? "";
    let run = send(start(made.state), { type: "Commit", cardIds: [made.hero] }, made.ctx);
    run = send(run, { type: "Pass" }, made.ctx);
    expect(run.state.activeSeat).toBe(1);
    run = send(run, { type: "Commit", cardIds: [theirs] }, made.ctx);
    expect(run.state.cards[theirs]?.committed).toBe(true);
  });

  it("closes the commit of an earlier player once a later one has committed, counted from the first player", () => {
    const made = quest({ seats: 2 });
    expect(commitClosed(made.state, 0)).toBe(false);
    const second = noteCommit(made.state, 1);
    expect([commitClosed(second, 0), commitClosed(second, 1)]).toEqual([true, true]);
    const first = noteCommit(made.state, 0);
    expect([commitClosed(first, 0), commitClosed(first, 1)]).toEqual([true, false]);
    const turned = noteCommit({ ...made.state, firstPlayer: 1 }, 1);
    expect([commitClosed(turned, 0), commitClosed(turned, 1)]).toEqual([false, true]);
    // The token moves to the next player after the first has committed (Rowan's Quest Action, or the first player eliminated): the next player still has a commit.
    expect(commitClosed({ ...first, firstPlayer: 1 }, 1)).toBe(false);
    expect(withMode(first, "staging")).not.toHaveProperty("commits");
  });

  it("keeps the order the step opened with when a Quest Action moves the first player token in it (305144:A:3)", () => {
    const ROWAN = "305144";
    const table = (seat: 0 | 1) => tableFromLayout("passage-through-mirkwood", { seats: 2, stage: "01120", phase: "Quest", deck: [FOREST_ROAD, FOREST_ROAD], play: [{ code: ROWAN, seat }] }, { extra: [ROWAN] });
    const handOver = (run: Run, made: ReturnType<typeof table>) => {
      const action = legalIntents(run.state, made.ctx).find((intent) => intent.type === "Trigger" && intent.cardId === idOf(made.state, ROWAN));
      const asked = send(run, action as PlayerIntent, made.ctx);
      const given = asked.state.window?.kind === "choose" ? send(asked, { type: "Choose", optionId: "seat:1" }, made.ctx) : asked;
      expect(given.state.firstPlayer).toBe(1);
      return given;
    };
    // The first player gives the token away, then commits: the next player still has their commit.
    const early = table(0);
    let run = handOver(start(early.state), early);
    run = send(run, { type: "Commit", cardIds: [early.hero] }, early.ctx);
    run = send(run, { type: "Pass" }, early.ctx);
    expect(run.state.activeSeat).toBe(1);
    run = send(run, { type: "Commit", cardIds: [early.seat1Hero ?? ""] }, early.ctx);
    expect(run.state.commits).toEqual([0, 1]);
    // The first player passes, and the next one takes the token and commits: the first does not commit after that.
    const late = table(1);
    run = handOver(send(start(late.state), { type: "Pass" }, late.ctx), late);
    run = send(run, { type: "Commit", cardIds: [late.seat1Hero ?? ""] }, late.ctx);
    expect(run.state.commits).toEqual([0, 1]);
    expect(withMode(run.state, "staging")).not.toHaveProperty("commitOpener");
  });
});

describe("a character that must commit is in the one commit", () => {
  it("02087:A:1 Rauros Falls refuses a commit that leaves a character out, and a Pass, and takes the whole one", () => {
    const made = tableFromLayout("the-hills-of-emyn-muil", { active: "02087", phase: "Quest" });
    const state = start(made.state).state;
    const reason = (cardIds: string[]) => reduce(state, { type: "Commit", cardIds }, made.ctx);
    expect(mustCommitMissing(state, [made.hero], made.ctx)).toEqual([made.hero2]);
    expect(reason([made.hero])).toMatchObject({ ok: false, reason: "dh2 must commit to the quest (Rauros Falls)" });
    const run = send(start(made.state), { type: "Commit", cardIds: [made.hero, made.hero2] }, made.ctx);
    expect(legalIntents(run.state, made.ctx).some((intent) => intent.type === "Pass")).toBe(true);
  });

  it("lets the seat pass when effects have filled the limit, so no window is without an answer", () => {
    const made = quest({ play: [TRACKER] });
    const other = idOf(made.state, TRACKER);
    const cards = { ...made.state.cards, [other]: { ...(made.state.cards[other] as NonNullable<(typeof made.state.cards)[string]>), committed: true } };
    const state = { ...made.state, cards, modifiers: [...made.state.modifiers, { instanceId: "table", stat: "commitCharacterLimit" as const, amount: 1, until: "endOfPhase" as const, sourceId: made.hero }, { instanceId: made.hero, stat: "mustCommit" as const, amount: 1, until: "endOfPhase" as const, sourceId: made.hero }] };
    expect(legalIntents(state, made.ctx).some((intent) => intent.type === "Pass")).toBe(true);
  });

  it("asks for no more than the table's limit on a commit allows (905602:A:1)", () => {
    const made = quest({ play: [ELDER, TRACKER] });
    const held = (instanceId: string, stat: "mustCommit" | "commitCharacterLimit", amount: number) => ({ instanceId, stat, amount, until: "endOfPhase" as const, sourceId: made.hero });
    const free = idsOf(made.state, TRACKER)[0] ?? "";
    const state = { ...made.state, modifiers: [...made.state.modifiers, held("table", "commitCharacterLimit", 1), held(made.hero, "mustCommit", 1), held(made.hero2, "mustCommit", 1)] };
    expect(mustCommitMissing(state, [made.hero], made.ctx)).toEqual([]);
    expect(mustCommitMissing(state, [free], made.ctx)).toEqual([made.hero, made.hero2]);
  });
});
