import { describe, expect, it } from "vitest";

import { idOf, opened, run, send, tableFromLayout, finish } from "../../../test/harness/scene-kit.ts";
import { legalIntents, type PlayerIntent } from "../engine/reduce.ts";

// Rules: rr.cancel, rr.damage, rr.objective-cards, hrd.objective-heroes (data/rules/entries.json); ledger line 10004:A:1, "cancel 1 point of damage just dealt to a character".
// Card damage, not combat damage, on an objective ally or an objective hero is offered to the Responses that answer damage, as on a hero.

const GUARD = "10004";

describe("card damage on an objective character is offered to a Response (10004:A:1)", () => {
  it.each([
    ["an objective ally", "309052"],
    ["an objective hero", "16033"],
    ["an objective ally that is Drogo Baggins", "310086"],
  ])("10004:A:1 %s: Honour Guard cancels 1 of it", (_name, code) => {
    const made = tableFromLayout("strange-news-in-bree", { play: [GUARD, code] }, { extra: [GUARD, code] });
    const hurt = run(made, opened(made).state, { verb: "DamageCard", amount: 1, target: "self" }, { seat: 0, sourceId: idOf(made.state, code) });
    const offered = legalIntents(hurt, made.ctx).find((intent) => intent.type === "Trigger" && hurt.cards[intent.cardId]?.code === GUARD);
    expect(offered).toBeDefined();
    const done = finish(send({ state: hurt, steps: [] }, offered as PlayerIntent, made.ctx), made.ctx);
    expect(done.state.cards[idOf(made.state, code)]?.damage).toBe(0);
  });
});
