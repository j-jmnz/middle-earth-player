// Rules: rr.search, rr.unique-cards (data/rules/entries.json); ledger lines 506078:A:1, 506079:A:1, 506080:A:1.
// The searches of the Farthing treacheries: the deck, the collection and the unearned boons, and the Item search of 506079.
import { describe, expect, it } from "vitest";

import { definePrinted, printedOf } from "../../../core/printed.ts";
import type { ScenarioState } from "../../../core/state.ts";
import { spawn } from "../../../core/zones.ts";
import { resolveRecords, tableFromLayout } from "../../../../../test/harness/scene-kit.ts";

const SWORD = definePrinted({ code: "t-sword", name: "Test Sword", type: "attachment", traits: ["Item", "Weapon"], cost: 1, sphere: "tactics" });
const PIPE = definePrinted({ code: "t-pipe", name: "Test Pipe", type: "attachment", traits: ["Item", "Pipe"], cost: 1, sphere: "lore" });
const MAGGOT = definePrinted({ code: "141008", name: "Farmer Maggot", type: "ally", traits: ["Hobbit"], cost: 3, sphere: "lore", health: 3, attack: 1, defense: 1, willpower: 1, isUnique: true });
const BADGER = definePrinted({ code: "t-badger", name: "Test Badger", type: "ally", traits: ["Creature"], cost: 2, sphere: "neutral", health: 2, attack: 1, defense: 1, willpower: 0 });
const table = (extra: Record<string, unknown> = {}) => {
  const made = tableFromLayout("the-mirror-of-galadriel", { seats: 1, phase: "Travel", ...extra });
  const cards = new Map([...made.ctx.cards, ...[SWORD, PIPE, MAGGOT, BADGER].map((card) => [card.code, card] as const)]);
  return { ...made, ctx: { ...made.ctx, cards } };
};
const answer = (id: string) => (state: ScenarioState): string => (state.window?.kind === "choose" ? (state.window.options.find((option) => option === id) ?? state.window.options.find((option) => state.cards[option] != null) ?? state.window.options[0] ?? "") : "");
const codesIn = (state: ScenarioState, zone: string): string[] => Object.values(state.cards).filter((card) => card.zone === zone).map((card) => card.code);

describe("506078 Farthing (A:1)", () => {
  it("discards 2 random cards, then puts Farmer Maggot from the deck into play and shuffles", () => {
    const made = table({ hand: ["f0", "f0", "f0"], deckOf: ["f0", "f0"] });
    const maggot = spawn(made.state, "141008", { zone: "deck", seat: 0 });
    const run = resolveRecords(maggot.state, made.ctx, "506078", "travel", undefined, answer("search"));
    expect(run.state.seats[0]?.hand).toHaveLength(1);
    expect(run.state.cards[maggot.id]?.zone).toBe("play");
    expect(run.state.cards[maggot.id]?.controller).toBe(0);
  });

  it("takes a Creature ally of cost 2 or less from the collection when the deck holds none", () => {
    const made = table({ deckOf: ["f0", "f0"] });
    const run = resolveRecords(made.state, made.ctx, "506078", "travel", undefined, (state) => (state.window?.kind === "choose" ? (state.window.options.find((option) => state.cards[option]?.code === "t-badger") ?? answer("search")(state)) : ""));
    expect(codesIn(run.state, "play")).toContain("t-badger");
    expect(run.state.seats[0]?.deck).toHaveLength(2);
  });

  it("puts nothing into play when the player declines the search", () => {
    const made = table({ deckOf: ["f0"] });
    const run = resolveRecords(made.state, made.ctx, "506078", "travel", undefined, answer("decline"));
    expect(codesIn(run.state, "play").filter((code) => printedOf(made.ctx.cards, code).type === "ally")).toEqual([]);
  });
});

describe("506080 Farthing (A:1)", () => {
  it("raises threat by 5 and can put an unearned boon Hobbit ally into play without earning it", () => {
    const made = table({ deckOf: ["f0"], threat: [30, 30] });
    const asideBoon = spawn(made.state, "506066", { zone: "setAside" }, "down");
    const pick = (state: ScenarioState): string => (state.window?.kind === "choose" ? (state.window.options.find((option) => state.cards[option]?.code === "506066") ?? state.window.options.find((option) => option === "search") ?? state.window.options[0] ?? "") : "");
    const run = resolveRecords(asideBoon.state, made.ctx, "506080", "travel", undefined, pick);
    expect(run.state.seats[0]?.threat).toBe(35);
    expect(run.state.cards[asideBoon.id]?.zone).toBe("play");
    expect(run.state.mirror?.log ?? []).toEqual([]);
  });

  it("does not offer a boon the player has earned", () => {
    const made = table({ deckOf: ["f0"], threat: [30, 30] });
    const asideBoon = spawn(made.state, "506066", { zone: "setAside" }, "down");
    const earned = { ...asideBoon.state, mirror: { modules: {}, log: [["506066"]] } };
    const pick = (state: ScenarioState): string => (state.window?.kind === "choose" ? (state.window.options.find((option) => state.cards[option]?.code === "506066") ?? state.window.options.find((option) => option === "search") ?? state.window.options[0] ?? "") : "");
    const run = resolveRecords(earned, made.ctx, "506080", "travel", undefined, pick);
    expect(run.state.cards[asideBoon.id]?.zone).toBe("setAside");
  });
});

describe("506079 Farthing (A:1)", () => {
  const withAttachments = (count: number) => table({ deckOf: ["f0"], attached: Array.from({ length: count }, () => ({ code: "t-sword", to: "dh1" })) });
  const exhaustedAttachments = (state: ScenarioState): number => Object.values(state.cards).filter((card) => card.code === "t-sword" && card.exhausted).length;

  it("exhausts every ready attachment and searches for nothing with fewer than 3", () => {
    const made = withAttachments(2);
    const run = resolveRecords(made.state, made.ctx, "506079", "travel", undefined, answer("fewer"));
    expect(exhaustedAttachments(run.state)).toBe(2);
    expect(run.state.window?.kind === "choose").toBe(false);
  });

  it("puts an Item with the Pipe trait into play instead of adding it to the hand", () => {
    const made = withAttachments(3);
    const pipe = spawn(made.state, "t-pipe", { zone: "deck", seat: 0 });
    const run = resolveRecords(pipe.state, made.ctx, "506079", "travel", undefined, answer("search"));
    expect(run.state.cards[pipe.id]?.zone).toBe("play");
    expect(run.state.seats[0]?.hand).not.toContain(pipe.id);
  });

  it("with 3 attachments exhausted offers the search of the deck for an Item attachment", () => {
    const made = withAttachments(3);
    const item = spawn(made.state, "t-sword", { zone: "deck", seat: 0 });
    const searched = resolveRecords(item.state, made.ctx, "506079", "travel", undefined, answer("search"));
    expect(exhaustedAttachments(searched.state)).toBe(3);
    expect(searched.state.seats[0]?.hand).toContain(item.id);
    const declined = resolveRecords(item.state, made.ctx, "506079", "travel", undefined, answer("decline"));
    expect(exhaustedAttachments(declined.state)).toBe(3);
    expect(declined.state.seats[0]?.hand).not.toContain(item.id);
  });
});
