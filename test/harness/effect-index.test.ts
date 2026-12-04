import { describe, expect, it } from "vitest";

import type { Effect } from "../../src/catalog/boundary.ts";
import { codesWhere, derivedEffects, effectsByCode, effectWithId } from "../../src/catalog/effect-index.ts";
import { EFFECTS } from "../../src/effects/index.ts";
import { effectById, effectsOf } from "../../src/rules/windows/listen.ts";
import { gameReads, gameReadsOnTrigger } from "../../src/rules/core/game-reads.ts";
import { verbCodes } from "../../src/rules/interpret/constant-records.ts";
import type { ScenarioState } from "../../src/rules/core/state.ts";
import type { ReduceContext } from "../../src/rules/engine/reduce.ts";

// A list derived from another answers every index as a plain copy of the same records does: the derived list copies the base's entries and builds again only the codes it changed.

const filler = (code: string): Effect => ({ id: `${code}:action:1`, cardCode: code, lines: [`${code}:A:1`], timing: "action", instructions: [] });
const lineOf = (index: number): string => EFFECTS[index]?.lines[0] ?? "";

function plain(list: readonly Effect[]): readonly Effect[] {
  return [...list];
}

// Every index of the derived list against the same index of a copy that no link names.
function expectSameIndexes(derived: readonly Effect[]): void {
  const copy = plain(derived);
  const fromDerived = effectsByCode(derived);
  const fromCopy = effectsByCode(copy);
  expect([...fromDerived.keys()].sort()).toEqual([...fromCopy.keys()].sort());
  for (const [code, records] of fromCopy) expect(fromDerived.get(code)).toEqual(records);
  for (const effect of copy) expect(effectWithId(derived, effect.id)).toBe(effectWithId(copy, effect.id));
  expect(effectWithId(derived, "no such id")).toBeUndefined();
  for (const key of ["a:Deep", "a:progress", "a:ControlWhenFree"]) {
    const needle = key.slice(2);
    const matches = (effect: Effect): boolean => JSON.stringify(effect).includes(needle);
    expect(codesWhere(derived, key, matches)).toEqual(codesWhere(copy, key, matches));
  }
  const ctxDerived = { effects: derived, cards: new Map() } as unknown as ReduceContext;
  const ctxCopy = { effects: copy, cards: new Map() } as unknown as ReduceContext;
  const verbs = [...new Set(copy.flatMap((effect) => effect.instructions.map((instruction) => instruction.verb)))].slice(0, 15);
  for (const verb of verbs) for (const timing of [undefined, "constant", "forced"] as const) expect(verbCodes(ctxDerived, verb, timing)).toEqual(verbCodes(ctxCopy, verb, timing));
  // A game that holds one card of each code reads each reader as that card alone does.
  for (const code of fromCopy.keys()) {
    const state = { cards: { only: { code } } } as unknown as ScenarioState;
    for (const needle of ["progress", "Loot"]) expect(gameReads(state, ctxDerived, needle)).toBe(gameReads(state, ctxCopy, needle));
    expect(gameReadsOnTrigger(state, ctxDerived, "afterQuest", "X")).toBe(gameReadsOnTrigger(state, ctxCopy, "afterQuest", "X"));
  }
  for (const code of fromCopy.keys()) expect(effectsOf(ctxDerived, code)).toEqual(effectsOf(ctxCopy, code));
  for (const effect of copy.slice(0, 200)) expect(effectById(ctxDerived, effect.id)).toBe(effectById(ctxCopy, effect.id));
}

describe("derived effect lists", () => {
  it("index like a plain copy after a line is dropped", () => {
    const line = lineOf(500);
    expectSameIndexes(derivedEffects(EFFECTS, (effect) => !effect.lines.includes(line)));
  });

  it("index like a plain copy after an added record, and with the same records dropped and added", () => {
    expectSameIndexes(derivedEffects(EFFECTS, () => true, [filler("filler")]));
    const line = lineOf(900);
    expectSameIndexes(derivedEffects(EFFECTS, (effect) => !effect.lines.includes(line), [filler("filler"), filler("ally0")]));
  });

  it("index like a plain copy through a chain of derived lists, in an order that builds the base's entries last", () => {
    const first = derivedEffects(EFFECTS, (effect) => !effect.lines.includes(lineOf(100)));
    const second = derivedEffects(first, (effect) => !effect.lines.includes(lineOf(1500)), [filler("filler")]);
    const third = derivedEffects(second, (effect) => !effect.lines.includes(lineOf(2500)));
    expectSameIndexes(third);
    expectSameIndexes(second);
    expectSameIndexes(first);
  });

  it("keep list order for a card's records and the first record of a repeated id", () => {
    const one = filler("dup");
    const two = { ...filler("dup"), cardCode: "other" };
    const base = [one, two, filler("dup2")];
    const derived = derivedEffects(base, (effect) => effect.cardCode !== "dup2", [{ ...filler("dup"), lines: ["z"] }]);
    expect(effectsByCode(derived).get("dup")).toEqual([one, derived[2]]);
    expect(effectWithId(derived, "dup:action:1")).toBe(one);
    expectSameIndexes(derived);
  });

  it("leave the base list and its indexes as they were", () => {
    const before = [...effectsByCode(EFFECTS)].map(([code, records]) => [code, records.length]);
    derivedEffects(EFFECTS, (effect) => !effect.lines.includes(lineOf(10)));
    expect([...effectsByCode(EFFECTS)].map(([code, records]) => [code, records.length])).toEqual(before);
  });
});
