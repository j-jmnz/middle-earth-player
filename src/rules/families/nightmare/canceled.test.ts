// Rules: rr.cancel, rr.forced, rr.shadow-effects (data/rules/entries.json); ledger line 906706:A:1.
import { describe, expect, it } from "vitest";

import { tableFromLayout } from "../../../../test/harness/scene-kit.ts";
import type { Frame } from "../../core/state.ts";
import { announceEffectCanceled } from "./canceled.ts";

// A paid cancel of an encounter card's own effect (`cancel` on its record) is heard by the cards that listen for a canceled encounter card effect (Enchanted Land, 906706:A:1), as the event of the effect's kind.
const frame = (name: Frame["frame"], cardId: string | null): Frame => ({ frame: name, cardId, seat: 0, peril: false, step: 1, data: { kind: "effect" } } as unknown as Frame);

describe("906706:A:1 the paid cancel of an encounter card effect is announced", () => {
  const listening = tableFromLayout("the-uruk-hai", { staging: ["906706"] });
  const triggers = (name: Frame["frame"]): string[] => (announceEffectCanceled(listening.state, frame(name, "i1"), listening.ctx).pendingEvents ?? []).map((event) => event.trigger);

  it("906706:A:1 a Shadow effect canceled by its cost is a shadowCanceled event", () => {
    expect(triggers("shadow")).toEqual(["shadowCanceled"]);
  });

  it("906706:A:1 a When Revealed effect canceled by its cost is a whenRevealedCanceled event about its card", () => {
    expect(triggers("whenRevealed")).toEqual(["whenRevealedCanceled"]);
    const event = announceEffectCanceled(listening.state, frame("whenRevealed", "i1"), listening.ctx).pendingEvents?.[0];
    expect(event?.subject).toBe("i1");
  });

  it("906706:A:1 a Forced effect canceled by its cost is a forcedCanceled event", () => {
    expect(triggers("forced")).toEqual(["forcedCanceled"]);
  });

  it("906706:A:1 no event is queued for another kind of effect, or while no card listens", () => {
    expect(triggers("response")).toEqual([]);
    const quiet = tableFromLayout("the-uruk-hai", { staging: ["f0"] });
    expect(announceEffectCanceled(quiet.state, frame("shadow", "i1"), quiet.ctx).pendingEvents ?? []).toEqual([]);
  });
});
