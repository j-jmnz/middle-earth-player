// Rules: faq.enemy-attacks-outside-combat, rr.then, rr.travel (data/rules/entries.json); ledger lines 08054:A:1, 08054:A:2, 903507:A:1, 906007:A:1, 904205:A:1. An attack whose shadow effect waits for a player ends before the effect that made it goes on.
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

import { fight, idOf, opened, resolveRecords, send, tableFromLayout, type Layout } from "../../../test/harness/scene-kit.ts";
import type { EngineStep } from "../core/intents.ts";
import { updateCard, type ScenarioState } from "../core/state.ts";
import { MAKES_ATTACK, NO_ENEMY_ATTACK, ON_THIS_ATTACK } from "./attack-steps.ts";

const WAITS = "07050"; // Ancient Forest: "Shadow: Exhaust a character", which a player chooses.
const over = (state: ScenarioState) => state.pendingAttack == null && state.stack.length === 0;
// The attacks that landed, by the attacking enemy's code.
const strikes = (run: { state: ScenarioState; steps: readonly EngineStep[] }) => run.steps.flatMap((step) => (step.kind === "strike" && step.side === "enemy" ? [run.state.cards[step.enemyId]?.code] : []));
const catalogVerbs = (folder: string): string[] =>
  readdirSync(folder, { withFileTypes: true }).flatMap((entry) => {
    const path = join(folder, entry.name);
    if (entry.isDirectory()) return catalogVerbs(path);
    return entry.name.endsWith(".ts") && !entry.name.endsWith(".test.ts") ? [...readFileSync(path, "utf8").matchAll(/verb: z\.literal\("(\w+)"\)/g)].map((match) => match[1] ?? "") : [];
  });

describe("the verbs with Attack in their name", () => {
  it("each is in one of the three lists, and a list names no other verb", () => {
    const named = [...new Set(catalogVerbs("src/catalog"))];
    const listed = [...MAKES_ATTACK, ...ON_THIS_ATTACK, ...NO_ENEMY_ATTACK];
    expect(named.filter((verb) => /Attack/.test(verb) && !listed.includes(verb) && verb !== "EngageAttachedEnemy")).toEqual([]);
    expect(listed.filter((verb) => !named.includes(verb))).toEqual([]);
    expect(new Set(listed).size).toBe(listed.length);
  });
});

describe("an attack that waits on its shadow effect", () => {
  it("08054:A:1 an additional attack from a shadow lands before the next Guardian's attack", () => {
    const table = (last: string) => {
      const made = tableFromLayout("the-three-trials", { engaged: [{ code: "08040", seat: 0, resources: 2 }, { code: "08041", seat: 0, resources: 3 }], deck: ["08054", last, "f0", "f0", "f0"] }, { extra: ["08054", WAITS] });
      const start = resolveRecords(made.state, made.ctx, "08054", "whenRevealed", undefined, undefined, false);
      return fight(made, start, over);
    };
    const plain = strikes(table("f0"));
    expect(plain.length).toBeGreaterThanOrEqual(3);
    expect(strikes(table(WAITS))).toEqual(plain);
  });

  it("903507:A:1 the last attack's destroyed character counts for the damage on the active location", () => {
    const made = tableFromLayout("celebrimbors-secret", { staging: ["08124"], active: "08133", deck: [WAITS, "f0", "f0", "f0"] }, { extra: ["903507", WAITS] });
    const hurt = updateCard(made.state, made.state.seats[0]?.heroes[0] ?? "", { damage: 3 });
    const done = fight(made, resolveRecords(hurt, made.ctx, "903507", "whenRevealed", undefined, undefined, false), over).state;
    expect(done.cards[idOf(done, "08133")]?.damage).toBe(1);
  });

  it("904205:A:1 two Giant Beetles engaged with the traveling player both land their attack", () => {
    const travel = (first: string) => {
      const layout: Layout = { stage: "10064", phase: "Travel", staging: ["10069"], engaged: [{ code: "904205", seat: 0 }, { code: "904205", seat: 0 }], deck: [first, "f0", "f0", "f0"] };
      const made = tableFromLayout("across-the-ettenmoors", layout, { extra: [WAITS] });
      const run = send(opened(made), { type: "Travel", locationId: idOf(made.state, "10069") }, made.ctx);
      return fight(made, run, over);
    };
    expect(strikes(travel("f0"))).toEqual(["904205", "904205"]);
    expect(strikes(travel(WAITS))).toEqual(["904205", "904205"]);
  });
});
