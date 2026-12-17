// The online digest (online-digest.ts): the whole stored state in one canonical form.
import { describe, expect, it } from "vitest";

import type { CardInstance, ScenarioState } from "../core/state.ts";
import { updateCard } from "../core/state.ts";
import { idleScenario } from "../core/test-fixture.ts";
import type { Modifier } from "../windows/frame-types.ts";

import { onlineDigest } from "./online-digest.ts";

function card(id: string): CardInstance {
  return { id, code: `code-${id}`, zone: "play", exhausted: false, damage: 0, progress: 0, resources: 0, host: null, attachments: [], committed: false, shadowId: null, face: "up", controller: 0, enteredPlay: 1 };
}

function table(): ScenarioState {
  const state = idleScenario(2);
  const [first, second] = state.seats;
  return {
    ...state,
    cards: { c1: card("c1"), c2: card("c2") },
    seats: [{ ...first!, deck: ["c1", "c2", "c3"], hand: ["c4", "c5"] }, second!],
  };
}

const modifier: Modifier = { instanceId: "c1", sourceId: "c2", stat: "attack", amount: 1, until: "endOfPhase" } as Modifier;

describe("onlineDigest", () => {
  it("is 16 hex digits, and the same for the same table in another key order", () => {
    const base = table();
    expect(onlineDigest(base)).toMatch(/^[0-9a-f]{16}$/);
    const reversed = Object.fromEntries(Object.entries(base).reverse()) as unknown as ScenarioState;
    expect(onlineDigest({ ...reversed, cards: { c2: card("c2"), c1: card("c1") } })).toBe(onlineDigest(base));
  });

  it("does not see an absent field apart from an undefined one, or the undo log", () => {
    const base = table();
    expect(onlineDigest({ ...base, part: undefined })).toBe(onlineDigest(base));
    expect(onlineDigest({ ...base, undo: { ...base.undo, intents: [] } })).toBe(onlineDigest(base));
  });

  it("changes with the order of a deck and of a hand", () => {
    const base = table();
    const [first, second] = base.seats;
    const swap = (patch: { deck?: string[]; hand?: string[] }): ScenarioState => ({ ...base, seats: [{ ...first!, ...patch }, second!] });
    const seen = new Set([onlineDigest(base), onlineDigest(swap({ deck: ["c2", "c1", "c3"] })), onlineDigest(swap({ hand: ["c5", "c4"] }))]);
    expect(seen.size).toBe(3);
  });

  it("changes with the seed cursor, a modifier, a flag and a card field `tableDigest` leaves out", () => {
    const base = table();
    const seen = new Set([
      onlineDigest(base),
      onlineDigest({ ...base, seedCursor: base.seedCursor + 1 }),
      onlineDigest({ ...base, modifiers: [modifier] }),
      onlineDigest({ ...base, modifiers: [{ ...modifier, amount: 2 }] }),
      onlineDigest({ ...base, mulliganTaken: !base.mulliganTaken }),
      onlineDigest({ ...base, stageCleared: !base.stageCleared }),
      onlineDigest({ ...base, separate: true }),
      onlineDigest(updateCard(base, "c1", { enteredPlay: 9 })),
    ]);
    expect(seen.size).toBe(8);
  });
});
