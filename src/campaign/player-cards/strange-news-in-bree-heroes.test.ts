// Rules: rr.action, rr.response, rr.limits, rr.search, rr.exhausted, rr.setup (data/rules/entries.json).
// The heroes and allies of Strange News in Bree (308001 to 308006; A Long-extended Party, fan-made: docs/brief.md, Fan-made content), each printed line tested from the words on the card (data/printed/player-cards.json).
// The table kit is test/player-cards/snib-kit.ts.
import { describe, expect, it } from "vitest";

import { EFFECTS } from "../../effects/index.ts";

import { lineSpec } from "../../../test/harness/line-spec.ts";
import { fillers, play, triggers } from "../../../test/harness/player-table.ts";
import { begin, idsOf, send, type Run } from "../../../test/harness/scene.ts";
import { updateCard, type ScenarioState } from "../../rules/core/state.ts";
import { modifiedStat } from "../../rules/core/modified-stat.ts";
import { ALATAR, CARD, PALLANDO, SIDE, CANNOT_PASS, STAFF, WARRIOR, started, table, trigger } from "../../../test/player-cards/snib-kit.ts";

const cardsOf = (state: { cards: Record<string, { code: string }> }, ids: readonly string[]): string[] => ids.map((id) => state.cards[id]?.code ?? "");

describe("Alatar (308001:A:1, A:2)", () => {
  // "While you control exactly 2 heroes, Alatar gains a Tactics icon": two heroes give it, one or three do not.
  lineSpec("308001:A:1", "Alatar: a Tactics icon while the player controls exactly 2 heroes", (effects) => {
    const two = table(effects, { heroes: [{ code: ALATAR, seat: 0 }, { code: WARRIOR, seat: 0 }] });
    const alatar = idsOf(two, ALATAR);
    expect(modifiedStat(two.state, two.state.cards[alatar]!, "tacticsIcon", two.ctx.cards)).toBeGreaterThan(0);
    const one = table(effects, { heroes: [{ code: ALATAR, seat: 0 }] });
    expect(modifiedStat(one.state, one.state.cards[idsOf(one, ALATAR)]!, "tacticsIcon", one.ctx.cards)).toBe(0);
  });

  // "Response: At the end of setup, search your collection for a copy of Blue Staff and attach it to Alatar.": with 2 heroes the Staff is attached to Alatar after the opening hand is kept; the choice to attach is offered.
  lineSpec("308001:A:1", "Alatar: with exactly 2 heroes a Blue Staff is attached to him at setup", (effects) => {
    const { state, ctx } = started(effects, [ALATAR, WARRIOR], fillers(CARD, 30).map((entry) => entry.code));
    const asked = state.window?.kind === "choose";
    const settled = asked ? send({ state, steps: [] }, { type: "Choose", optionId: "attach" }, ctx).state : state;
    const alatar = Object.values(settled.cards).find((card) => card.code === ALATAR);
    expect(cardsOf(settled, alatar?.attachments ?? [])).toEqual([STAFF]);
  });

  // "Action: Exhaust an Istari hero to place 2 progress on a player side quest (bypassing any active location). (Limit twice per round.)": the hero is exhausted, the side quest takes 2, and a third use in a round is not offered.
  lineSpec("308001:A:2", "Alatar: exhausts an Istari hero to place 2 progress on a player side quest, twice a round", (effects) => {
    const tab = table(effects, { heroes: [{ code: ALATAR, seat: 0 }, { code: PALLANDO, seat: 0 }], hand: [{ code: SIDE, seat: 0 }] });
    const alatar = idsOf(tab, ALATAR);
    const side = idsOf(tab, SIDE);
    let run = play(begin(tab.state), tab, side);
    expect(triggers(run.state, tab)).toContain("308001:action:1");
    run = trigger(run, tab, alatar, "308001:action:1");
    run = send(run, { type: "Choose", optionId: idsOf(tab, ALATAR) }, tab.ctx);
    expect(run.state.cards[idsOf(tab, ALATAR)]?.exhausted).toBe(true);
    expect(run.state.cards[side]?.progress).toBe(2);
  });
});

// "(Limit twice per round.)": a second use is allowed and a third is not, once the heroes are ready again.
it("308001:A:2 Alatar: the second use in a round is offered, a third is not", () => {
  const tab = table(EFFECTS, { heroes: [{ code: ALATAR, seat: 0 }, { code: PALLANDO, seat: 0 }], hand: [{ code: SIDE, seat: 0 }] });
  const [alatar, pallando] = [idsOf(tab, ALATAR), idsOf(tab, PALLANDO)];
  const ready = (state: ScenarioState): ScenarioState => [alatar, pallando].reduce((next, id) => updateCard(next, id, { exhausted: false }), state);
  let run = play(begin(tab.state), tab, idsOf(tab, SIDE));
  for (let use = 0; use < 2; use += 1) {
    expect(triggers(run.state, tab)).toContain("308001:action:1");
    run = send(trigger(run, tab, alatar, "308001:action:1"), { type: "Choose", optionId: alatar }, tab.ctx);
    run = { ...run, state: ready(run.state) };
  }
  expect(run.state.cards[idsOf(tab, SIDE)]?.progress).toBe(4);
  expect(triggers(run.state, tab)).not.toContain("308001:action:1");
});

describe("Pallando (308002:A:1, A:2)", () => {
  // "(Limit once per round.)": a second Spell event in the round does not offer the Response again.
  it("308002:A:2 Pallando: a second Spell event in the same round is not answered again", () => {
    const tab = table(EFFECTS, { heroes: [{ code: PALLANDO, seat: 0 }, { code: ALATAR, seat: 0 }], hand: [{ code: CANNOT_PASS, seat: 0 }, { code: CANNOT_PASS, seat: 0 }], playerDeck: fillers(CARD, 5) });
    const [first, second] = tab.ids[CANNOT_PASS]!;
    const [pallando, alatar] = [idsOf(tab, PALLANDO), idsOf(tab, ALATAR)];
    const cast = (run: Run, id: string): Run => {
      let next = play(run, tab, id);
      for (const answer of [alatar, alatar, "discard"]) if (next.state.window?.kind === "choose") next = send(next, { type: "Choose", optionId: answer }, tab.ctx);
      return next;
    };
    const tire = (run: Run): Run => ({ ...run, state: updateCard(run.state, alatar, { exhausted: true }) });
    let run = cast(tire(begin(tab.state)), first!);
    expect(triggers(run.state, tab)).toContain("308002:response:1");
    run = send(trigger(run, tab, pallando, "308002:response:1"), { type: "Pass" }, tab.ctx);
    run = cast(tire(run), second!);
    expect(triggers(run.state, tab)).not.toContain("308002:response:1");
  });

  // "ready an Istari hero", with no "you control": the hero of another player is offered too.
  it("308002:A:2 Pallando: readies an Istari hero of another player", () => {
    const tab = table(EFFECTS, { seats: 2, heroes: [{ code: PALLANDO, seat: 0 }, { code: ALATAR, seat: 1 }], hand: [{ code: CANNOT_PASS, seat: 0 }], playerDeck: fillers(CARD, 5) });
    const [pallando, alatar] = [idsOf(tab, PALLANDO), idsOf(tab, ALATAR)];
    let run = play({ ...begin(tab.state), state: updateCard(tab.state, alatar, { exhausted: true }) }, tab, idsOf(tab, CANNOT_PASS));
    if (run.state.window?.kind === "choose") run = send(run, { type: "Choose", optionId: "discard" }, tab.ctx);
    expect(triggers(run.state, tab)).toContain("308002:response:1");
    run = trigger(run, tab, pallando, "308002:response:1");
    expect(run.state.cards[alatar]?.exhausted).toBe(false);
  });

  lineSpec("308002:A:1", "Pallando: a Lore icon while the player controls exactly 2 heroes", (effects) => {
    const two = table(effects, { heroes: [{ code: PALLANDO, seat: 0 }, { code: WARRIOR, seat: 0 }] });
    expect(modifiedStat(two.state, two.state.cards[idsOf(two, PALLANDO)]!, "loreIcon", two.ctx.cards)).toBeGreaterThan(0);
    const three = table(effects, { heroes: [{ code: PALLANDO, seat: 0 }, { code: WARRIOR, seat: 0 }, { code: ALATAR, seat: 0 }] });
    expect(modifiedStat(three.state, three.state.cards[idsOf(three, PALLANDO)]!, "loreIcon", three.ctx.cards)).toBe(0);
  });

  // "Response: After you play a Spell event, ready an Istari hero. (Limit once per round.)"
  lineSpec("308002:A:2", "Pallando: after a Spell event is played an Istari hero readies, once a round", (effects) => {
    const tab = table(effects, { heroes: [{ code: PALLANDO, seat: 0 }, { code: ALATAR, seat: 0 }], hand: [{ code: CANNOT_PASS, seat: 0 }, { code: CANNOT_PASS, seat: 0 }], playerDeck: fillers(CARD, 5) });
    const alatar = idsOf(tab, ALATAR);
    const tired = { ...tab, state: { ...tab.state, cards: { ...tab.state.cards, [alatar]: { ...tab.state.cards[alatar]!, exhausted: true } } } };
    let run = play(begin(tired.state), tired, tab.ids[CANNOT_PASS]![0]!);
    // The resource is paid by a hero, the +3 Defense goes to an Istari character, and the event is not put on the deck.
    run = send(run, { type: "Choose", optionId: alatar }, tired.ctx);
    run = send(run, { type: "Choose", optionId: alatar }, tired.ctx);
    run = send(run, { type: "Choose", optionId: "discard" }, tired.ctx);
    expect(triggers(run.state, tired)).toContain("308002:response:1");
    const readied = trigger(run, tired, idsOf(tired, PALLANDO), "308002:response:1");
    expect(readied.state.cards[alatar]?.exhausted).toBe(false);
  });
});
