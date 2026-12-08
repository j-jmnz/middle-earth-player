// Rules: rr.action, rr.response, rr.cost, rr.then, rr.limits, rr.ownership-and-control, rr.play-restrictions-and-permissions, rr.lasting-effects, rr.encounter-deck, hrd.encounter-keyword (data/rules/entries.json).
// The attachments and events of Fire on the Eastemnet (302043 to 302044, 302048 to 302051; A Long-extended Party, fan-made: docs/brief.md, Fire on the Eastemnet player card readings), written from their printed lines
// (data/printed/player-cards.json). Box of Earth 302043:A:2 and Guided by Fate 302051:A:1 are in oaths-of-the-rohirrim.test.ts. The table kit is test/harness/fote-kit.ts.
import { describe, expect, it } from "vitest";

import { EFFECTS } from "../../effects/index.ts";
import { updateCard, withThreat } from "../../rules/core/state.ts";
import { hasTrait } from "../../rules/interpret/conditions.ts";
import { lineSpec } from "../../../test/harness/line-spec.ts";
import { type Run, begin, idsOf } from "../../../test/harness/scene.ts";
import { BOX, CROWN, EAGLE, EAGLEHERO, FATE, FLIGHT, HERBMASTER, LESSON, LURKER, NOBLE, NORTH, PAL, PLACE, ROAD, SAGE, SCHOLAR, ROOSTS, BIGEAGLE, base, table, used } from "../../../test/harness/fote-kit.ts";
import { canPlay, choices, endRound, fillers, play, sendUnledgered, triggers } from "../../../test/harness/player-table.ts";

const answered = (run: Run, tab: ReturnType<typeof table>, optionId: string): Run => sendUnledgered(run, { type: "Choose", optionId }, tab.ctx);
const handOf = (tab: ReturnType<typeof table>, code: string, run: Run = begin(tab.state)): string => tab.ids[code]?.find((id) => run.state.cards[id]?.zone === "hand") ?? "";

describe("Box of Earth (302043:A:1, A:3)", () => {
  // "Play only if you control a Noldor or Silvan hero.": the Noldor hero lets it be played, a Lore hero of another Trait does not.
  lineSpec("302043:A:1", "Box of Earth: played only with a Noldor or Silvan hero", (effects) => {
    const noldor = table(effects, { heroes: [{ code: PAL, seat: 0 }, { code: SAGE, seat: 0 }], hand: [{ code: BOX, seat: 0 }] });
    expect(canPlay(noldor.state, noldor, idsOf(noldor, BOX))).toBe(true);
    const none = table(effects, { heroes: [{ code: SCHOLAR, seat: 0 }], hand: [{ code: BOX, seat: 0 }] });
    expect(canPlay(none.state, none, idsOf(none, BOX))).toBe(false);
  });

  const withBox = (effects: readonly import("../../catalog/boundary.ts").Effect[], staging: readonly string[]) => {
    const tab = table(effects, { heroes: [{ code: SAGE, seat: 0 }], attached: [{ code: BOX, host: SAGE }], staging });
    return { tab, box: idsOf(tab, BOX) };
  };
  // "Action: Exhaust Box of Earth to choose a location. Place 1 progress on that location and give it the Forest trait until the end of the round.": 1 progress, the trait for the round on that card only, the Box exhausted.
  lineSpec("302043:A:3", "Box of Earth: 1 progress and the Forest trait until the end of the round", (effects) => {
    const { tab, box } = withBox(effects, [PLACE, ROAD]);
    const [place, road] = [idsOf(tab, PLACE), idsOf(tab, ROAD)];
    const run = begin(tab.state);
    expect(triggers(run.state, tab)).toContain("302043:action:1");
    const asked = used(run, tab, box, "302043:action:1");
    expect(asked.state.cards[box]?.exhausted).toBe(true);
    expect(choices(asked.state, tab).sort()).toEqual([place, road].sort());
    const done = answered(asked, tab, road);
    expect(done.state.cards[road]?.progress).toBe(1);
    expect(done.state.cards[place]?.progress ?? 0).toBe(0);
    expect(hasTrait(done.state, road, "Forest", tab.ctx)).toBe(true);
    expect(hasTrait(done.state, place, "Forest", tab.ctx)).toBe(false);
    // The trait ends with the round; the progress stays.
    const next = endRound(done.state, tab);
    expect(hasTrait(next.state, road, "Forest", tab.ctx)).toBe(false);
    expect(next.state.cards[road]?.progress).toBe(1);
    // The Box is exhausted, so a second use is not offered.
    expect(triggers(done.state, tab)).not.toContain("302043:action:1");
  });

  it("302043:A:3 Box of Earth: not offered with no location in play", () => {
    const { tab } = withBox(EFFECTS, []);
    expect(triggers(begin(tab.state).state, tab)).not.toContain("302043:action:1");
  });
});

describe("Roving Herbmaster (302044:A:1)", () => {
  // Two players: seat 0 holds the Herbmaster and a damaged Leadership hero, and plays A Lesson in Caution (draw, then lower the threat by 2), which lowers its threat.
  const lowered = (effects: readonly import("../../catalog/boundary.ts").Effect[], seats: 1 | 2 = 2, damage = 1) => {
    const heroes = [{ code: PAL, seat: 0 }, ...(seats === 2 ? [{ code: NOBLE, seat: 1 }] : [])];
    const made = table(effects, { seats, heroes, allies: [{ code: HERBMASTER, seat: 0 }], hand: [{ code: LESSON, seat: 0 }, { code: LESSON, seat: 0 }], playerDeck: fillers("card", 6) });
    const pal = idsOf(made, PAL);
    const tab = { ...made, state: updateCard(withThreat(made.state, 0, 30), pal, { damage }) };
    let run = play(begin(tab.state), tab, handOf(tab, LESSON));
    run = answered(run, tab, "threat");
    return { tab, run, pal, herb: idsOf(tab, HERBMASTER) };
  };

  // "Response: After a player reduces their threat, heal 1 damage from a character you control. Then, you may give control of Roving Herbmaster to another player.": the damage is healed, then control may pass.
  lineSpec("302044:A:1", "Roving Herbmaster: heals 1 damage after a threat reduction, then may give control", (effects) => {
    const { tab, run, pal, herb } = lowered(effects);
    expect(triggers(run.state, tab)).toContain("302044:response:1");
    const asked = used(run, tab, herb, "302044:response:1");
    expect(asked.state.cards[pal]?.damage ?? 0).toBe(0);
    expect(choices(asked.state, tab).sort()).toEqual(["give", "keep"]);
    const given = answered(asked, tab, "give");
    expect(given.state.cards[herb]?.controller).toBe(1);
    const kept = answered(used(run, tab, herb, "302044:response:1"), tab, "keep");
    expect(kept.state.cards[herb]?.controller).toBe(0);
  });

  // "(Limit once per round.)": the limit is the card's, so after it is passed on the new controller cannot use it again this round, and it is offered again next round.
  lineSpec("302044:A:1", "Roving Herbmaster: the limit stays with the card after a change of control", (effects) => {
    const { tab, run, pal, herb } = lowered(effects, 2, 2);
    const given = answered(used(run, tab, herb, "302044:response:1"), tab, "give");
    const second = play(given, tab, handOf(tab, LESSON, given));
    const again = answered(second, tab, "threat");
    expect(again.state.cards[pal]?.damage).toBe(1);
    expect(triggers(again.state, tab)).not.toContain("302044:response:1");
  });

  // "heal 1 damage from a character you control": with no damaged character, or alone at the table, the Response is not offered or cannot give control.
  it("302044:A:1 Roving Herbmaster: not offered with no damage, and no give option in a game of one", () => {
    const clean = lowered(EFFECTS, 2, 0);
    expect(triggers(clean.run.state, clean.tab)).not.toContain("302044:response:1");
    const solo = lowered(EFFECTS, 1);
    const asked = used(solo.run, solo.tab, solo.herb, "302044:response:1");
    expect(asked.state.cards[solo.pal]?.damage ?? 0).toBe(0);
    expect(asked.state.cards[solo.herb]?.controller).toBe(0);
    expect(choices(asked.state, solo.tab)).not.toContain("give");
  });
});
