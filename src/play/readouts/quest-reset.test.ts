// Rules: sotm.reset-the-quest-deck, rr.objective-cards (data/rules/entries.json); ledger lines 02013:B:1, 02014:A:2. What the table says when the quest deck goes back to an earlier stage: The Hunt for Gollum's stage 3B resets to stage 2B
// when its hero's damage sends the last Signs of Gollum back into the encounter deck. The banner tells the Clue and the return, and the quest advance screen reads "Back to stage 2 of 3"; a forward advance stays an advance.
import { describe, expect, it } from "vitest";

import type { EngineStep } from "../../rules/core/intents.ts";
import { placeDamage } from "../../rules/core/keywords.ts";
import { settle } from "../../rules/engine/machine.ts";

import { first, tableFromLayout } from "../../../test/harness/scene-kit.ts";

import { momentOf } from "../store/outcome.ts";
import { advanceWords, advancedTo } from "./quest-advance.ts";
import { wentBack } from "./quest-reset.ts";

const nameOf = (made: ReturnType<typeof tableFromLayout>) => (id: string) => made.ctx.cards.get(made.state.cards[id]?.code ?? "")?.name ?? id;

// Stage 3B with the one Signs of Gollum on the first hero; the hero then takes 1 damage, which sends the Signs back and resets the quest deck.
function reset() {
  const made = tableFromLayout("the-hunt-for-gollum", { stage: "02013", progress: 5, claimed: [{ code: "02014", by: "dh1" }], phase: "Quest" });
  const before = settle({ ...made.state, window: null }, made.ctx, []);
  const steps: EngineStep[] = [];
  const hurt = placeDamage(before, made.hero, 1, made.ctx.cards, steps, "framework", { rule: "test" } as never);
  const after = settle({ ...hurt, window: null }, made.ctx, steps);
  return { made, before, after, steps };
}

describe("a reset of the quest deck", () => {
  it("02013:B:1 tells the Signs of Gollum that left its hero and the quest that went back to stage 2", () => {
    const { made, before, after, steps } = reset();
    expect(after.cards[after.questStage ?? ""]?.code).toBe("02012");
    const moment = momentOf(before, after, steps, { card: nameOf(made) });
    const texts = moment?.lines.map((line) => line.text) ?? [];
    // The return leads; the Signs follows as a beat of its own.
    expect(moment?.title).toBe("The quest goes back");
    expect(moment?.tone).toBe("bad");
    expect(texts).toContain("Back into the encounter deck");
    expect(texts).toContain("The quest goes back to stage 2: A New Terror Abroad");
    expect(texts.some((text) => text.startsWith("Signs of Gollum leaves") && text.endsWith("goes back into the encounter deck"))).toBe(true);
    expect(texts.some((text) => text.startsWith("The quest advances"))).toBe(false);
  });

  it("02013:B:1 reads as a return on the quest advance screen", () => {
    const { made, before, after, steps } = reset();
    const reached = advancedTo({ seq: 1, kind: "sent", before, after, steps }, { questStage: after.questStage });
    expect(reached).toMatchObject({ stageId: after.questStage, back: true });
    const words = advanceWords(after, made.ctx, reached?.stageId ?? "", "A New Terror Abroad", () => null, reached?.also, undefined, reached?.back);
    expect(words.eyebrow).toBe("Back to stage 2 of 3");
    expect(words.detail?.startsWith("The quest deck went back to this stage")).toBe(true);
  });

  it("02013:B:1 tells the advance from stage 2 to stage 3 as an advance", () => {
    const made = tableFromLayout("the-hunt-for-gollum", { stage: "02012" });
    const stage3 = first(made.state, "02013");
    expect(wentBack(made.state, [{ kind: "advance", cardId: stage3 }], 0)).toBe(false);
    // Stage 3 revealed, then back to stage 2B in the same intent: the second advance is the return.
    const stage2 = made.state.questStage ?? "";
    expect(wentBack(made.state, [{ kind: "advance", cardId: stage3 }, { kind: "advance", cardId: stage2 }], 1)).toBe(true);
  });
});
