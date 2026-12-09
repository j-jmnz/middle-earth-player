// Rules: alep.caves-movement, rr.shadow-effects, rr.combat-phase, rr.forced (data/rules/entries.json); ledger lines 304112:A:2, 304121:A:2, 304121:A:3
import { expect } from "vitest";

import { lineSpec } from "../../../../test/harness/line-spec.ts";
import { fight, idOf, opened, tableFromLayout } from "../../../../test/harness/scene-kit.ts";
import { settle } from "../../../rules/engine/machine.ts";
import { fireForced } from "../../../rules/windows/triggers.ts";

// Helm's end-of-combat move: the shadow cards dealt to Helm stay on him, so the attack in the next combat phase uses them.
lineSpec("304112:A:2", "Helm moves to the player's cave and keeps the shadow card dealt to him, so his attack is 9 (7 and 2 shadow cards)", (effects) => {
  const made = tableFromLayout("the-glittering-caves", { stage: "304142", phase: "Combat", staging: ["304112", "304121"], deck: ["f0", "f0", "f0"], caves: { at: ["304140"], helm: "304139" } } as never, { effects });
  const steps: never[] = [];
  const dealt = settle(fireForced({ ...made.state, window: null }, { trigger: "leftPlay", seat: 0, cardId: idOf(made.state, "304121"), explored: true } as never, made.ctx, steps), made.ctx, steps);
  const done = fight(made, opened(made, dealt), (state) => state.round > 0 || (state.phase === "Refresh" && state.pendingAttack == null && state.stack.length === 0 && state.window?.kind !== "defense"));
  const strike = done.steps.find((step) => step.kind === "strike") as { attack: number } | undefined;
  expect(strike?.attack).toBe(9);
});

lineSpec("304121:A:3", "when Radiant Cavern is destroyed the defending player raises their threat by 2", (effects) => {
  const made = tableFromLayout("the-glittering-caves", { stage: "304142", phase: "Combat", staging: ["304112", "304121"], deck: ["f0", "f0", "f0"], caves: { at: ["304140"], helm: "304139" } } as never, { effects });
  const steps: never[] = [];
  const dealt = settle(fireForced({ ...made.state, window: null }, { trigger: "leftPlay", seat: 0, cardId: idOf(made.state, "304121"), explored: true } as never, made.ctx, steps), made.ctx, steps);
  const done = fight(made, opened(made, dealt), (state) => state.round > 0 || (state.phase === "Refresh" && state.pendingAttack == null && state.stack.length === 0 && state.window?.kind !== "defense"));
  expect(done.steps.some((step) => step.kind === "threat" && (step as { amount: number }).amount === 2)).toBe(true);
});
