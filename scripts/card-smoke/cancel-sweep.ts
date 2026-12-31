import { describe, expect, it } from "vitest";

import { PLAYABLE_SCENARIOS } from "../../src/campaign/playable.ts";
import { reduce, type LegalIntent } from "../../src/rules/engine/reduce.ts";
import { idOf, idsOf, legalIntents, opened, send, tableFromLayout, type Run } from "../../test/harness/scene-kit.ts";

// Rules: rr.cancel (data/rules/entries.json). Every encounter card of every playable scenario with a When Revealed effect is revealed, that effect is canceled with A Test of Will, and the second copy
// must not be offered for the same reveal: a card whose effect is canceled but not marked canceled is found here.

// Vitest runs a file in one worker, so the sweep is split across CANCEL_SHARDS files (cancel-sweep-<n>.test.ts). A shard takes every CANCEL_SHARDS-th scenario.
export const CANCEL_SHARDS = 2;

const EOWYN = "01007";
const TEST_OF_WILL = "01050";
const FILLER = "01096";
const OFFER = `${TEST_OF_WILL}:response:1`;

type Swept = { asked: number; again: string[] };

function sweep(scenario: string): Swept {
  const found: Swept = { asked: 0, again: [] };
  const base = tableFromLayout(scenario, {}, { extra: [TEST_OF_WILL] });
  const revealing = new Set(base.ctx.effects.filter((effect) => effect.timing === "whenRevealed").map((effect) => effect.cardCode));
  const codes = [...base.cards.values()].filter((card) => revealing.has(card.code) && ["enemy", "location", "treachery"].includes(card.type)).map((card) => card.code);
  for (const code of new Set(codes)) {
    const made = tableFromLayout(scenario, { phase: "Quest", heroes: [{ code: EOWYN, seat: 0, resources: 5 }], hand: [TEST_OF_WILL, TEST_OF_WILL], deck: [code, FILLER, FILLER, FILLER] }, { extra: [EOWYN, TEST_OF_WILL, FILLER, code] });
    const offered = (run: Run): boolean => legalIntents(run.state, made.ctx).some((intent) => intent.type === "Trigger" && intent.effectId === OFFER);
    const revealed = (run: Run) => run.state.stack.findLast((frame) => frame.frame === "whenRevealed")?.cardId ?? null;
    let run = opened(made);
    for (let step = 0; step < 10 && !offered(run); step += 1) {
      const legal: readonly LegalIntent[] = legalIntents(run.state, made.ctx);
      // A hero a card bars from committing leaves the pass.
      const commit = { type: "Commit" as const, cardIds: [idOf(run.state, EOWYN)] };
      if (step === 0 && legal.some((intent) => intent.type === "Commit") && reduce(run.state, commit, made.ctx).ok) run = send(run, commit, made.ctx);
      else if (legal.some((intent) => intent.type === "Pass")) run = send(run, { type: "Pass" }, made.ctx);
      else break;
    }
    const subject = revealed(run);
    // The offer may answer another card's effect first, or never come (an effect no card may cancel).
    if (!offered(run) || !subject || run.state.cards[subject]?.code !== code) continue;
    found.asked += 1;
    const inHand = idsOf(run.state, TEST_OF_WILL).find((id) => run.state.cards[id]?.zone === "hand") ?? "";
    const done = send(run, { type: "Trigger", cardId: inHand, effectId: OFFER, payments: [{ heroId: idOf(run.state, EOWYN), amount: 1 }] }, made.ctx);
    if (offered(done) && revealed(done) === subject) found.again.push(code);
  }
  return found;
}

export function cancelShard(shard: number): void {
  const ids = PLAYABLE_SCENARIOS.filter((_, index) => index % CANCEL_SHARDS === shard - 1);

  describe(`no second cancel of any When Revealed effect, shard ${shard} of ${CANCEL_SHARDS}`, () => {
    let asked = 0;
    for (const id of ids) {
      it(`${id}`, () => {
        const swept = sweep(id);
        asked += swept.asked;
        expect(swept.again).toEqual([]);
      }, 60_000);
    }
    // The sweep asks for a cancel at all: a harness that stopped reaching the offer would pass every scenario.
    it("asked for a cancel of most scenarios' cards", () => {
      expect(asked).toBeGreaterThan(ids.length * 4);
    });
  });
}
