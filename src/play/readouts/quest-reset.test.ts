// Rules: sotm.reset-the-quest-deck, rr.objective-cards, rr.quest-advancement (data/rules/entries.json); ledger lines 02013:B:1, 02014:A:2, 19047:B:2. What the table says when the quest deck goes back to an earlier stage: The Hunt for Gollum's stage 3B
// resets to stage 2B when no hero holds a Signs of Gollum. The banner leads with the return and names the stage that sent it, the quest advance screen reads "Back to stage 2 of 3" over the printed sentence, the log says "goes back", and a
// forward advance (Roam Across Rhovanion's random stage 2, a sibling listed before the one defeated) stays an advance.
import { describe, expect, it } from "vitest";

import { ruleCause } from "../../rules/core/cause.ts";
import type { EngineStep } from "../../rules/core/intents.ts";
import { placeDamage } from "../../rules/core/keywords.ts";
import type { ScenarioState } from "../../rules/core/state.ts";
import { moveCard } from "../../rules/core/zones.ts";
import { settle } from "../../rules/engine/machine.ts";

import { first, tableFromLayout } from "../../../test/harness/scene-kit.ts";

import { logLines } from "../store/log/log.ts";
import { momentOf } from "../store/outcome.ts";
import { advanceWords, advancedTo } from "./quest-advance.ts";
import { backFrom, stampBack } from "./quest-reset.ts";

type Made = ReturnType<typeof tableFromLayout>;
const nameOf = (made: Made) => (id: string) => made.ctx.cards.get(made.state.cards[id]?.code ?? "")?.name ?? id;
// The ledger line of stage 3B's reset (data/printed/shadows-of-mirkwood.json).
const RESET_LINE = "Any player who does not control a hero with at least 1 Clue objective attached cannot commit characters to this quest. If there are ever no heroes with Clue objectives attached in play, reset the quest deck to stage 2B.";
const ledger = (lineId: string) => (lineId === "02013:B:1" ? RESET_LINE : null);

// Stage 3B with the one Signs of Gollum on the first hero; the hero then takes 1 damage, which sends the Signs back and resets the quest deck.
function reset() {
  const made = tableFromLayout("the-hunt-for-gollum", { stage: "02013", progress: 5, claimed: [{ code: "02014", by: "dh1" }], phase: "Quest" });
  const before = settle({ ...made.state, window: null }, made.ctx, []);
  const steps: EngineStep[] = [];
  const hurt = placeDamage(before, made.hero, 1, made.ctx.cards, steps, "framework", ruleCause("rr.damage"));
  const after = settle({ ...hurt, window: null }, made.ctx, steps);
  return { made, before, after, steps };
}

describe("a reset of the quest deck", () => {
  it("02013:B:1 leads the banner with the return, names the stage that sent it, and tells the Signs of Gollum that left its hero", () => {
    const { made, before, after, steps } = reset();
    expect(after.cards[after.questStage ?? ""]?.code).toBe("02012");
    const moment = momentOf(before, after, steps, { card: nameOf(made) });
    const texts = moment?.lines.map((line) => line.text) ?? [];
    expect(moment?.title).toBe("The quest goes back");
    expect(moment?.tone).toBe("bad");
    expect(texts[0]).toBe("On the Trail sends the quest back to stage 2: A New Terror Abroad");
    expect(texts).toContain("Back into the encounter deck");
    expect(texts.some((text) => text.startsWith("Signs of Gollum leaves") && text.endsWith("goes back on top of the encounter deck"))).toBe(true);
    expect(texts.some((text) => text.startsWith("The quest advances"))).toBe(false);
  });

  it("02013:B:1 reads as a return on the quest advance screen, with the printed sentence that sent it", () => {
    const { made, before, after, steps } = reset();
    const reached = advancedTo({ seq: 1, kind: "sent", before, after, steps }, { questStage: after.questStage });
    expect(reached).toMatchObject({ stageId: after.questStage, back: { from: first(after, "02013") } });
    const words = advanceWords(after, made.ctx, reached?.stageId ?? "", "A New Terror Abroad", ledger, reached?.also, undefined, reached?.back);
    expect(words.eyebrow).toBe("Back to stage 2 of 3");
    expect(words.detail).toBe("If there are ever no heroes with Clue objectives attached in play, reset the quest deck to stage 2B. The quest goes back to this stage, with no progress on it. 10 quest points to complete it");
  });

  it("02013:B:1 tells the return as a return in the round's log", () => {
    const { made, before, after, steps } = reset();
    const kept = stampBack(steps, before, after);
    const lines = logLines(kept, { card: nameOf(made), code: (code) => code, effectCard: () => null, rule: () => null, line: () => null }).map((line) => line.text);
    expect(lines).toContain("The quest goes back to A New Terror Abroad");
    expect(lines.some((text) => text.startsWith("The quest advances"))).toBe(false);
  });

  it("02013:B:1 tells stage 3 revealed and left in one intent: the second advance is the return", () => {
    const made = tableFromLayout("the-hunt-for-gollum", { stage: "02012" });
    const stage2 = made.state.questStage ?? "";
    const stage3 = first(made.state, "02013");
    // Stage 2B defeated, stage 3B revealed with no Clue on a hero, back to stage 2B: stage 3B lies in the quest deck again.
    const after: ScenarioState = moveCard(made.state, stage3, { zone: "questDeck" });
    const steps: EngineStep[] = [{ kind: "advance", cardId: stage3 }, { kind: "advance", cardId: stage2 }];
    expect(backFrom(made.state, after, steps, 0)).toBeNull();
    expect(backFrom(made.state, after, steps, 1)).toBe(stage3);
  });

  it("19047:B:2 a random stage 2 listed before the one defeated is an advance, not a return", () => {
    const made = tableFromLayout("roam-across-rhovanion", { stage: "19050" });
    const defeated = made.state.questStage ?? "";
    const rolled = first(made.state, "19048");
    // The rolled sibling comes from the cards set aside; the defeated one goes back into the quest deck (families/wilderland/random-stage.ts, `back`), as a return would put it.
    const after = moveCard(moveCard(made.state, defeated, { zone: "questDeck" }), rolled, { zone: "questStage" });
    const steps: EngineStep[] = [{ kind: "advance", cardId: rolled }];
    expect(backFrom(made.state, after, steps, 0)).toBeNull();
    expect(momentOf(made.state, after, steps, { card: nameOf(made) })?.title).toBe("The quest advances");
  });
});
