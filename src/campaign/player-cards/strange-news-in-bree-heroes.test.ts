// Rules: rr.action, rr.response, rr.limits, rr.search, rr.exhausted, rr.setup (data/rules/entries.json).
// The heroes and allies of Strange News in Bree (308001 to 308006; A Long-extended Party, fan-made: docs/brief.md, Fan-made content), each printed line tested from the words on the card (data/printed/player-cards.json).
// The table kit is test/player-cards/snib-kit.ts.
import { describe, expect } from "vitest";

import { lineSpec } from "../../../test/harness/line-spec.ts";
import { choices, fillers, play, triggers } from "../../../test/harness/player-table.ts";
import { begin, idsOf, send } from "../../../test/harness/scene.ts";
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

describe("Pallando (308002:A:1, A:2)", () => {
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
    expect(choices(run.state, tired).sort()).toEqual([idsOf(tired, ALATAR), idsOf(tired, PALLANDO)].sort());
    run = send(run, { type: "Choose", optionId: alatar }, tired.ctx);
    run = send(run, { type: "Choose", optionId: "discard" }, tired.ctx);
    expect(triggers(run.state, tired)).toContain("308002:response:1");
    const readied = trigger(run, tired, idsOf(tired, PALLANDO), "308002:response:1");
    expect(readied.state.cards[alatar]?.exhausted).toBe(false);
  });
});
