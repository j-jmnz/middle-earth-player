// Rules: alep.the-mirror-of-galadriel-earning-a-boon, alep.the-mirror-of-galadriel-mirror-log (data/rules/entries.json); ledger lines 505005:B:1, 505006:B:2, 505007:B:3.
// Setting the boons aside, earning one, and putting the boons of a Mirror log into play, read through the records of the stages.
import { describe, expect, it } from "vitest";

import type { ScenarioState } from "../../../core/state.ts";
import { updateCard } from "../../../core/state.ts";
import { spawn } from "../../../core/zones.ts";
import { idOf, resolveRecords, tableFromLayout } from "../../../../../test/harness/scene-kit.ts";
import { syncConstants } from "../../../interpret/constants.ts";
import { BOON_COPIES, logOf, unplacedBoons } from "./earn.ts";

const table = (extra: Record<string, unknown> = {}) => tableFromLayout("the-mirror-of-galadriel", { seats: 1, phase: "Quest", ...extra });
const withLog = (state: ScenarioState, ...logs: string[][]): ScenarioState => ({ ...state, mirror: { ...(state.mirror ?? { modules: {} }), log: logs } });
const setAside = (state: ScenarioState, code: string): number => state.setAside.filter((id) => state.cards[id]?.code === code).length;
// Answers a window with the option that ends with `id`, else the first one.
const picks = (state: ScenarioState): string => (state.window?.kind === "choose" ? (state.window.options.find((option) => option !== "none" && option !== "decline") ?? "") : "");
const answer = (id: string) => (state: ScenarioState): string => (state.window?.kind === "choose" ? (state.window.options.find((option) => option === id || option.endsWith(id)) ?? state.window.options[0] ?? "") : "");

describe("505005 Things that Yet May Be (B:1)", () => {
  it("sets aside every copy of every boon", () => {
    const made = table();
    const run = resolveRecords(made.state, made.ctx, "505005", "whenRevealed", undefined, answer("none"));
    for (const [code, copies] of Object.entries(BOON_COPIES)) expect(setAside(run.state, code) + Object.values(run.state.cards).filter((card) => card.code === code && card.zone !== "setAside").length).toBe(copies);
  });

  it("leaves the boons of the Mirror log out of play when the player answers none", () => {
    const made = table();
    const run = resolveRecords(withLog(made.state, ["505011", "505011"]), made.ctx, "505005", "whenRevealed", undefined, answer("none"));
    expect(logOf(run.state, 0)).toEqual(["505011", "505011"]);
    expect(unplacedBoons(run.state, 0)).toEqual(["505011", "505011"]);
  });

  it("puts a boon of the log into play on a hero when the player picks it, and asks again for the next copy", () => {
    const made = table();
    const run = resolveRecords(withLog(made.state, ["505011", "505011"]), made.ctx, "505005", "whenRevealed", undefined, picks);
    const hero = Object.values(run.state.cards).find((card) => card.zone === "heroes");
    const attached = (hero?.attachments ?? []).map((id) => run.state.cards[id]?.code);
    expect(attached).toEqual(["505011", "505011"]);
    expect(unplacedBoons(run.state, 0)).toEqual([]);
    expect(setAside(run.state, "505011")).toBe(3);
  });

  it("offers a boon of the log only to the player whose log holds it", () => {
    const made = tableFromLayout("the-mirror-of-galadriel", { seats: 2, phase: "Quest" });
    const run = resolveRecords(withLog(made.state, [], ["505013"]), made.ctx, "505005", "whenRevealed", undefined, picks);
    const owners = Object.values(run.state.cards).filter((card) => card.code === "505013" && card.zone !== "setAside").map((card) => card.owner);
    expect(owners).toEqual([1]);
  });

  it("earns no boon in a game that is not easy mode, and 1 random Tier 1 boon for each player in easy mode", () => {
    const made = table();
    const normal = resolveRecords(made.state, made.ctx, "505005", "whenRevealed", undefined, picks);
    expect(logOf(normal.state, 0)).toEqual([]);
    // Easy mode is the card 506068 on Siege of Middle-earth (506068:A:1), not a flag of the deal.
    const withCard = table({ staging: ["505019"], attached: [{ code: "506068", to: "505019" }] });
    const easy = resolveRecords(syncConstants(withCard.state, withCard.ctx), withCard.ctx, "505005", "whenRevealed", undefined, picks);
    expect(logOf(easy.state, 0)).toHaveLength(1);
  });
});

describe("505006 The First Wave (B:2) and 505007 The Second Wave (B:3)", () => {
  const stage = (code: string, progress: number, extra: Record<string, unknown> = {}) => {
    const made = table(extra);
    const aside = resolveRecords(made.state, made.ctx, "505005", "whenRevealed", undefined, answer("none"));
    const spawned = spawn(aside.state, code, { zone: "staging" });
    return { made, state: updateCard(spawned.state, spawned.id, { progress }), id: spawned.id };
  };

  it("lets each player earn a random Tier 1 boon when the progress is under 5 Per Player", () => {
    const { made, state, id } = stage("505006", 4);
    const run = resolveRecords(state, made.ctx, "505006", "forced", id, picks);
    const log = logOf(run.state, 0);
    expect(log).toHaveLength(1);
    expect(made.ctx.cards.get(log[0] ?? "")?.traits).toContain("Tier 1");
  });

  it("earns nothing at 5 Per Player progress or more", () => {
    const { made, state, id } = stage("505006", 5);
    expect(logOf(resolveRecords(state, made.ctx, "505006", "forced", id, picks).state, 0)).toEqual([]);
  });

  it("earns nothing while a Commander with the Wave 1 trait is in play", () => {
    const { made, state, id } = stage("505006", 1);
    const commander = spawn(state, "505022", { zone: "staging" });
    expect(logOf(resolveRecords(commander.state, made.ctx, "505006", "forced", id, picks).state, 0)).toEqual([]);
  });

  it("lets each player choose a Tier 1 or Tier 2 boon at the second wave", () => {
    const { made, state, id } = stage("505007", 2);
    const pick = (window: ScenarioState): string => {
      const options = window.window?.kind === "choose" ? window.window.options : [];
      const tier2 = options.find((option) => window.cards[option]?.code === "505015");
      return tier2 ?? options[0] ?? "";
    };
    const run = resolveRecords(state, made.ctx, "505007", "forced", id, pick);
    expect(logOf(run.state, 0)).toEqual(["505015"]);
    expect(idOf(run.state, "505015")).toBeTruthy();
  });
});
