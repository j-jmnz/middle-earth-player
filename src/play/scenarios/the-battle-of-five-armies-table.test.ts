// Rules: rr.when, rr.effects (data/rules/entries.json); ledger lines 906001:A:2, 906001:A:3, 906001:A:4, 906001:A:5, 906001:A:6, 906001:A:7 (docs/scenarios/the-hobbit/the-battle-of-five-armies.md, The Battle of Five Armies, Nightmare Table step).
// What the table says of the Nightmare setup card's progress against the number that loses the game, as a top-bar dial. The engine decides the number; nothing here changes a card.
import { describe, expect, it } from "vitest";

import { tableFromLayout } from "../../../test/harness/scene-kit.ts";

import { scenarioDials } from "../readouts/scenario-dials.ts";

const STAGE_5 = "132079";
const built = (layout: Parameters<typeof tableFromLayout>[1] = {}) => tableFromLayout("the-battle-of-five-armies", { stage: STAGE_5, ...layout });
const names = (made: ReturnType<typeof built>) => (code: string): string => made.cards.get(code)?.name ?? code;
const loss = (made: ReturnType<typeof built>) => scenarioDials(made.state, made.ctx, names(made)).find((dial) => dial.id === "loss");

describe("the Nightmare setup card's loss dial (906001:A:3 to A:7)", () => {
  it("906001:A:4 reads the progress on the setup card against 5 for 1 player and does not warm at the start", () => {
    const made = built({ nightmare: { code: "906001", progress: 1 } });
    expect(loss(made)).toMatchObject({ testID: "armies-loss", label: "Loss", value: 1, limit: 5, warms: true, limitWords: "5 progress lose the game", note: "4 to go" });
    expect(loss(made)?.warn).toBeUndefined();
  });

  it("906001:A:5 reads 7 for 2 players", () => {
    expect(loss(built({ seats: 2, nightmare: { code: "906001", progress: 2 } }))).toMatchObject({ value: 2, limit: 7 });
  });

  it("906001:A:3 warns near within 2 of the limit and critical within 1, in words", () => {
    expect(loss(built({ nightmare: { code: "906001", progress: 3 } }))?.warn).toEqual({ level: "near", words: "3 of 5 progress: at 5 the players lose the game" });
    expect(loss(built({ nightmare: { code: "906001", progress: 4 } }))?.warn?.level).toBe("critical");
  });

  it("906001:A:2 shows the dial at stage 5b with no progress yet, and before it only once the card holds some", () => {
    expect(loss(built({ nightmare: { code: "906001" } }))).toMatchObject({ value: 0, limit: 5 });
    expect(loss(built({ stage: "132075", nightmare: { code: "906001" } })), "stage 1, no progress").toBeUndefined();
    expect(loss(built({ stage: "132075", nightmare: { code: "906001", progress: 1 } }))).toMatchObject({ value: 1 });
  });

  it("906001:A:1 shows no dial on Normal: with no Nightmare setup card there is none", () => {
    expect(loss(built())).toBeUndefined();
  });
});
