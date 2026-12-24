// Rules: rr.action, rr.cost, rr.limits, rr.attachment-cards, rr.resources, rr.exhausted (data/rules/entries.json).
// Seasoned Forager (303077), Pint (303078) and Gift of Foresight (303082) of The Gap of Rohan (A Long-extended Party, fan-made: docs/brief.md, The Gap of Rohan player card readings),
// written from their printed lines (data/printed/player-cards.json). The table kit is test/player-cards/tgor-kit.ts.
import { describe, expect, it } from "vitest";

import { EFFECTS } from "../../effects/index.ts";
import { forgetCommitted } from "../../rules/families/costs/pay.ts";
import { addModifier } from "../../rules/core/modified-stat.ts";
import { updateCard } from "../../rules/core/state.ts";
import { legalIntents } from "../../rules/engine/reduce.ts";
import { lineSpec } from "../../../test/harness/line-spec.ts";
import { begin, type Run, type Table, idsOf } from "../../../test/harness/scene.ts";
import { ALLIANCE, BREEALLY, BREEHERO, DWARF, FORAGER, GIFT, GUARD, HOBBIT, ITEM, PINT, SCHOLAR, STEWARD, WARDEN, costOn, paymentsOf, table, used } from "../../../test/player-cards/tgor-kit.ts";
import { canPlay, endRound, exhausted, hosts, questUntil, sendUnledgered, stat, triggers } from "../../../test/harness/player-table.ts";

const pool = (run: Run, id: string): number => run.state.cards[id]?.resources ?? 0;
const hurt = (tab: Table, id: string, damage: number): Table => ({ ...tab, state: updateCard(tab.state, id, { damage }) });
const damageOf = (run: Run, id: string): number => run.state.cards[id]?.damage ?? 0;

describe("Seasoned Forager (303077)", () => {
  const scene = (extra: object = {}) => ({ heroes: [{ code: HOBBIT, seat: 0 }, { code: WARDEN, seat: 0 }], attached: [{ code: FORAGER, host: HOBBIT }], hand: [{ code: BREEALLY, seat: 0 }, { code: GUARD, seat: 0 }, { code: ITEM, seat: 0 }], ...extra });

  // "Attach to a hero you control. Limit 1 per player.": the heroes of the player, not another player's.
  lineSpec("303077:A:1", "Forager: attaches to a hero you control, one per player", (effects) => {
    const tab = table(effects, { seats: 2, heroes: [{ code: HOBBIT, seat: 0 }, { code: WARDEN, seat: 0 }, { code: DWARF, seat: 1 }], hand: [{ code: FORAGER, seat: 0 }] });
    expect(hosts(tab, idsOf(tab, FORAGER))).toEqual([idsOf(tab, HOBBIT), idsOf(tab, WARDEN)].sort());
  });

  // "Limit 1 per player": with one in play, a second copy in hand is not played (the control change is the test below).
  it("303077:A:1 Forager: a second copy is not played while one is in play, a first copy is", () => {
    const second = table(EFFECTS, { heroes: [{ code: HOBBIT, seat: 0 }], attached: [{ code: FORAGER, host: HOBBIT }], hand: [{ code: FORAGER, seat: 0 }] });
    const inHand = (second.ids[FORAGER] ?? []).find((id) => second.state.cards[id]?.zone === "hand") ?? "";
    expect(canPlay(second.state, second, inHand)).toBe(false);
    const first = table(EFFECTS, { heroes: [{ code: HOBBIT, seat: 0 }], hand: [{ code: FORAGER, seat: 0 }] });
    expect(canPlay(first.state, first, idsOf(first, FORAGER))).toBe(true);
  });

  // alep.faq-303077: seat 1 plays Desperate Alliance and gives seat 0 its hero, which holds a second Forager. The Forager that just came under seat 0's control goes to its owner's (seat 1's) discard pile; the first stays.
  it("303077:A:1 Forager: the copy that came with a hero under the player's control is discarded", () => {
    const tab = table(EFFECTS, { seats: 2, heroes: [{ code: HOBBIT, seat: 0 }, { code: BREEHERO, seat: 1 }, { code: SCHOLAR, seat: 1 }], attached: [{ code: FORAGER, host: HOBBIT }], hand: [{ code: ALLIANCE, seat: 1 }, { code: FORAGER, seat: 1 }] });
    const [hobbit, bree, alliance] = [idsOf(tab, HOBBIT), idsOf(tab, BREEHERO), idsOf(tab, ALLIANCE)];
    const copies = tab.ids[FORAGER] ?? [];
    const onHobbit = copies.find((id) => tab.state.cards[id]?.host === hobbit) ?? "";
    const onBree = copies.find((id) => tab.state.cards[id]?.zone === "hand") ?? "";
    // Seat 1 plays its own Forager on its hero (the real play puts it under seat 1's control), then Desperate Alliance.
    const start = begin({ ...tab.state, activeSeat: 1, planningSeat: 1 });
    const placed = sendUnledgered(start, { type: "PlayCard", cardId: onBree, hostId: bree, payments: paymentsOf(start, tab, onBree, 1) }, tab.ctx);
    expect([placed.state.cards[onBree]?.controller, placed.state.cards[onBree]?.host]).toEqual([1, bree]);
    let run = sendUnledgered(placed, { type: "PlayCard", cardId: alliance, payments: paymentsOf(placed, tab, alliance, 1) }, tab.ctx);
    if (run.state.window?.kind === "choose") run = sendUnledgered(run, { type: "Choose", optionId: bree }, tab.ctx);
    expect(run.state.cards[bree]?.controller).toBe(0);
    expect(run.state.cards[onBree]?.zone).toBe("discard");
    expect(run.state.seats[1]?.discard).toContain(onBree);
    expect(run.state.cards[onHobbit]?.zone).toBe("play");
    expect(run.state.cards[onHobbit]?.host).toBe(hobbit);
  });

  // alep.faq-303077, the return: a Forager comes with its hero to another player and stays there (that player controls none), and when the hero comes back at the end of the phase to a player who controls a Forager by then, the copy that came under that control is discarded.
  it("303077:A:1 Forager: the copy that returns with its hero at the end of the phase is discarded when its controller holds another", () => {
    const tab = table(EFFECTS, { seats: 2, heroes: [{ code: HOBBIT, seat: 0 }, { code: BREEHERO, seat: 1 }, { code: SCHOLAR, seat: 1 }], hand: [{ code: ALLIANCE, seat: 1 }, { code: FORAGER, seat: 1 }, { code: FORAGER, seat: 1 }] });
    const [bree, scholar, alliance] = [idsOf(tab, BREEHERO), idsOf(tab, SCHOLAR), idsOf(tab, ALLIANCE)];
    const [onBree, inHand] = tab.ids[FORAGER] ?? ["", ""];
    // Seat 1 plays one Forager on its hero, then Desperate Alliance, which gives the hero to seat 0 until the end of the phase.
    const start = begin({ ...tab.state, activeSeat: 1, planningSeat: 1 });
    const placed = sendUnledgered(start, { type: "PlayCard", cardId: onBree, hostId: bree, payments: paymentsOf(start, tab, onBree, 1) }, tab.ctx);
    let run = sendUnledgered(placed, { type: "PlayCard", cardId: alliance, payments: paymentsOf(placed, tab, alliance, 1) }, tab.ctx);
    if (run.state.window?.kind === "choose") run = sendUnledgered(run, { type: "Choose", optionId: bree }, tab.ctx);
    // The hero is seat 0's with its Forager, and seat 0 holds no other: the copy stays in play.
    expect([run.state.cards[bree]?.controller, run.state.cards[onBree]?.zone]).toEqual([0, "play"]);
    // Seat 1 plays its own copy on the Scholar meanwhile (it controls none now).
    run = sendUnledgered(run, { type: "PlayCard", cardId: inHand, hostId: scholar, payments: paymentsOf(run, tab, inHand, 1) }, tab.ctx);
    expect(run.state.cards[inHand]?.zone).toBe("play");
    // Just before the phase ends the hero is still seat 0's; just after, it is back with seat 1, and the copy that came with it is discarded.
    const phase = run.state.phase;
    for (let guard = 0; guard < 12 && run.state.phase === phase; guard += 1) {
      expect(run.state.cards[bree]?.controller, `phase ${run.state.phase}`).toBe(0);
      const intent = legalIntents(run.state, tab.ctx).find((one) => one.type === "Pass");
      if (!intent) break;
      run = sendUnledgered(run, intent, tab.ctx);
    }
    expect(run.state.phase).not.toBe(phase);
    expect([run.state.cards[bree]?.controller, run.state.cards[onBree]?.zone, run.state.cards[inHand]?.zone]).toEqual([1, "discard", "play"]);
  });

  // "Your heroes cannot gain resources from player card effects.": Steward of Gondor on the Warden would add 2 resources, and with Forager in play the Action would change nothing, so it is not offered.
  lineSpec("303077:A:2", "Forager: its player's heroes gain no resources from player card effects", (effects) => {
    const tab = table(effects, { heroes: [{ code: HOBBIT, seat: 0 }, { code: WARDEN, seat: 0 }], attached: [{ code: FORAGER, host: HOBBIT }, { code: STEWARD, host: WARDEN }] }, 0);
    const [warden, steward] = [idsOf(tab, WARDEN), idsOf(tab, STEWARD)];
    expect(() => used(begin(tab.state), tab, steward, "01026:action:1")).toThrow("would change nothing");
    expect(pool(begin(tab.state), warden)).toBe(0);
  });

  it("303077:A:2 Forager: without it Steward of Gondor adds 2 resources to the Warden", () => {
    const tab = table(EFFECTS, { heroes: [{ code: HOBBIT, seat: 0 }, { code: WARDEN, seat: 0 }], attached: [{ code: STEWARD, host: WARDEN }] }, 0);
    expect(pool(used(begin(tab.state), tab, idsOf(tab, STEWARD), "01026:action:1"), idsOf(tab, WARDEN))).toBe(2);
  });

  // Another player's hero is not "your heroes".
  it("303077:A:2 Forager: another player's heroes still gain resources", () => {
    const tab = table(EFFECTS, { seats: 2, heroes: [{ code: HOBBIT, seat: 0 }, { code: DWARF, seat: 1 }], attached: [{ code: FORAGER, host: HOBBIT }, { code: STEWARD, host: DWARF }] }, 0);
    const [dwarf, charm] = [idsOf(tab, DWARF), idsOf(tab, STEWARD)];
    expect(pool(used(begin(tab.state), tab, charm, "01026:action:1"), dwarf)).toBe(2);
  });

  // "Action: Exhaust Seasoned Forager to reduce the cost of the next card you play this phase that matches the attached hero's sphere by 1.": the Hobbit is Lore, the Bree Ally is Lore (1 to 0), the Guard Tactics stays at 1.
  lineSpec("303077:A:3", "Forager: the next card of the attached hero's sphere costs 1 less this phase", (effects) => {
    const tab = table(effects, scene());
    const [forager, ally, guard] = [idsOf(tab, FORAGER), idsOf(tab, BREEALLY), idsOf(tab, GUARD)];
    const run = used(begin(tab.state), tab, forager, "303077:action:1");
    expect(costOn(run, tab, ally)).toBe(0);
    expect(costOn(run, tab, guard)).toBe(1);
    expect(run.state.cards[forager]?.exhausted).toBe(true);
  });

  // "the next card": once a card is played the reduction is used up.
  it("303077:A:3 Forager: only the next card is reduced", () => {
    const tab = table(EFFECTS, scene());
    const [forager, ally, item] = [idsOf(tab, FORAGER), idsOf(tab, BREEALLY), idsOf(tab, ITEM)];
    let run = used(begin(tab.state), tab, forager, "303077:action:1");
    expect(costOn(run, tab, item, idsOf(tab, HOBBIT))).toBe(1);
    run = sendUnledgered(run, { type: "PlayCard", cardId: ally, payments: [] }, tab.ctx);
    expect(costOn(run, tab, item, idsOf(tab, HOBBIT))).toBe(2);
  });

  // "this phase": the reduction is gone when the phase ends.
  it("303077:A:3 Forager: the reduction ends with the phase", () => {
    const tab = table(EFFECTS, scene());
    const [forager, ally] = [idsOf(tab, FORAGER), idsOf(tab, BREEALLY)];
    let run = used(begin(tab.state), tab, forager, "303077:action:1");
    const phase = run.state.phase;
    for (let guard = 0; guard < 10 && run.state.phase === phase; guard += 1) {
      expect(costOn(run, tab, ally)).toBe(0);
      const intent = legalIntents(run.state, tab.ctx).find((one) => one.type === "Pass");
      if (!intent) break;
      run = sendUnledgered(run, intent, tab.ctx);
    }
    expect(run.state.phase).not.toBe(phase);
    expect(costOn(run, tab, ally)).toBe(1);
  });

  // The cost is exhausting Forager.
  it("303077:A:3 Forager: not offered while it is exhausted", () => {
    const tab = table(EFFECTS, scene());
    const tired = exhausted(tab, idsOf(tab, FORAGER));
    expect(triggers(begin(tired.state).state, tired)).not.toContain("303077:action:1");
  });
});

describe("Pint (303078)", () => {
  const scene = (extra: object = {}) => ({ heroes: [{ code: BREEHERO, seat: 0 }, { code: HOBBIT, seat: 0 }, { code: WARDEN, seat: 0 }], allies: [{ code: BREEALLY, seat: 0 }], hand: [{ code: PINT, seat: 0 }], ...extra });
  const attached = (extra: object = {}) => ({ heroes: [{ code: BREEHERO, seat: 0 }, { code: WARDEN, seat: 0 }], attached: [{ code: PINT, host: WARDEN }], ...extra });

  // "Play only if you control a unique Bree character.": the Bree hero or the unique Bree ally is enough.
  lineSpec("303078:A:1", "Pint: played only while its player controls a unique Bree character", (effects) => {
    const withBree = table(effects, scene());
    expect(canPlay(withBree.state, withBree, idsOf(withBree, PINT))).toBe(true);
    const without = table(effects, { heroes: [{ code: HOBBIT, seat: 0 }, { code: DWARF, seat: 0 }], allies: [{ code: GUARD, seat: 0 }], hand: [{ code: PINT, seat: 0 }] });
    expect(canPlay(without.state, without, idsOf(without, PINT))).toBe(false);
  });

  it("303078:A:1 Pint: a unique Bree ally is enough, a Bree character that is not unique is not, and another player's is not yours", () => {
    const ally = table(EFFECTS, { heroes: [{ code: HOBBIT, seat: 0 }], allies: [{ code: BREEALLY, seat: 0 }], hand: [{ code: PINT, seat: 0 }] });
    expect(canPlay(ally.state, ally, idsOf(ally, PINT))).toBe(true);
    const common = table(EFFECTS, { heroes: [{ code: HOBBIT, seat: 0 }], allies: [{ code: GUARD, seat: 0 }], hand: [{ code: PINT, seat: 0 }] });
    expect(canPlay(common.state, common, idsOf(common, PINT))).toBe(false);
    const other = table(EFFECTS, { seats: 2, heroes: [{ code: HOBBIT, seat: 0 }, { code: BREEHERO, seat: 1 }], hand: [{ code: PINT, seat: 0 }] });
    expect(canPlay(other.state, other, idsOf(other, PINT))).toBe(false);
  });

  // "Attach to a hero.": the heroes may carry it, an ally may not.
  it("303078:A:2 Pint: attaches to a hero only", () => {
    const tab = table(EFFECTS, scene());
    expect(hosts(tab, idsOf(tab, PINT))).toEqual([idsOf(tab, BREEHERO), idsOf(tab, HOBBIT), idsOf(tab, WARDEN)].sort());
  });

  // "Action: Exhaust Pint to heal 1 damage from attached hero.": 2 damage becomes 1.
  lineSpec("303078:A:3", "Pint: exhausts to heal 1 damage from the attached hero", (effects) => {
    const base = table(effects, attached());
    const [warden, pint] = [idsOf(base, WARDEN), idsOf(base, PINT)];
    const tab = hurt(base, warden, 2);
    const run = used(begin(tab.state), tab, pint, "303078:action:1");
    expect(damageOf(run, warden)).toBe(1);
    expect(run.state.cards[pint]?.exhausted).toBe(true);
    expect(run.state.cards[pint]?.zone).toBe("play");
  });

  // "Action: Discard Pint to heal 5 damage from attached hero.": the damage of 2 is gone and Pint is discarded.
  lineSpec("303078:A:4", "Pint: is discarded to heal 5 damage from the attached hero", (effects) => {
    const base = table(effects, attached());
    const [warden, pint] = [idsOf(base, WARDEN), idsOf(base, PINT)];
    const tab = hurt(base, warden, 2);
    const run = used(begin(tab.state), tab, pint, "303078:action:2");
    expect(damageOf(run, warden)).toBe(0);
    expect(run.state.cards[pint]?.zone).toBe("discard");
  });

  // The damage that counts is the attached hero's: another hero's damage does not offer either Action, nor does a hero with none.
  it("303078:A:3 Pint: not offered while the attached hero has no damage, or exhausted", () => {
    const base = table(EFFECTS, attached());
    const [bree, warden, pint] = [idsOf(base, BREEHERO), idsOf(base, WARDEN), idsOf(base, PINT)];
    expect(triggers(begin(hurt(base, bree, 2).state).state, base)).not.toContain("303078:action:1");
    expect(triggers(begin(hurt(base, bree, 2).state).state, base)).not.toContain("303078:action:2");
    const tab = exhausted(hurt(base, warden, 2), pint);
    const offered = triggers(begin(tab.state).state, tab);
    expect(offered).not.toContain("303078:action:1");
    expect(offered).toContain("303078:action:2");
  });
});

describe("Gift of Foresight (303082)", () => {
  const scene = (extra: object = {}) => ({ heroes: [{ code: BREEHERO, seat: 0 }, { code: SCHOLAR, seat: 0 }, { code: WARDEN, seat: 0 }], hand: [{ code: GIFT, seat: 0 }, { code: GIFT, seat: 0 }], ...extra });
  const both = (extra: object = {}) => scene({ start: "quest" as const, hand: [], attached: [{ code: GIFT, host: BREEHERO }, { code: GIFT, host: SCHOLAR }], ...extra });

  // "Attach to a hero with at least 2 printed Willpower. Limit 1 per hero.": the Bree hero (2) and the Scholar (3) are hosts, the Warden (1) is not.
  lineSpec("303082:A:1", "Gift: attaches to a hero with at least 2 printed Willpower, one for each hero", (effects) => {
    const tab = table(effects, scene());
    const [first] = tab.ids[GIFT] ?? [];
    expect(hosts(tab, first ?? "")).toEqual([idsOf(tab, BREEHERO), idsOf(tab, SCHOLAR)].sort());
  });

  it("303082:A:1 Gift: a hero that has one is no host for a second", () => {
    const tab = table(EFFECTS, scene({ hand: [{ code: GIFT, seat: 0 }], attached: [{ code: GIFT, host: BREEHERO }] }));
    const inHand = (tab.ids[GIFT] ?? []).find((id) => tab.state.cards[id]?.zone === "hand") ?? "";
    expect(hosts(tab, inHand)).toEqual([idsOf(tab, SCHOLAR)]);
  });

  // The printed Willpower counts, not the current: a hero whose Willpower is lowered below 2 is still a host, and one whose Willpower is raised to 2 is not.
  it("303082:A:1 Gift: reads the printed Willpower", () => {
    const tab = table(EFFECTS, scene({ hand: [{ code: GIFT, seat: 0 }] }));
    const [scholar, warden, bree] = [idsOf(tab, SCHOLAR), idsOf(tab, WARDEN), idsOf(tab, BREEHERO)];
    const shifted = { ...tab, state: addModifier(addModifier(tab.state, scholar, scholar, "willpower", -2, "endOfRound"), warden, warden, "willpower", 1, "endOfRound") };
    expect([stat(shifted.state, shifted, scholar, "willpower"), stat(shifted.state, shifted, warden, "willpower")]).toEqual([1, 2]);
    expect(hosts(shifted, idsOf(tab, GIFT))).toEqual([bree, scholar].sort());
  });

  // "Attached hero gets +2 Defense if it has not committed to the quest this round.": before the quest both heroes have it.
  lineSpec("303082:A:2", "Gift: +2 Defense while the hero has not committed to the quest this round", (effects) => {
    const tab = table(effects, both());
    const [bree, scholar] = [idsOf(tab, BREEHERO), idsOf(tab, SCHOLAR)];
    expect(stat(tab.state, tab, bree, "defense")).toBe(3);
    expect(stat(tab.state, tab, scholar, "defense")).toBe(3);
    const quested = questUntil(tab, [bree], (run) => run.state.phase !== "Quest");
    expect(stat(quested.state, tab, bree, "defense")).toBe(1);
    expect(stat(quested.state, tab, scholar, "defense")).toBe(3);
  });

  // A hero removed from the quest after it resolved (by a card the next stage reveals) has still quested this round.
  it("303082:A:2 Gift: stays off for a hero removed from the quest once it has resolved", () => {
    const tab = table(EFFECTS, both());
    const bree = idsOf(tab, BREEHERO);
    const { state } = questUntil(tab, [bree], (run) => run.state.cards[bree]?.committed === true);
    expect(forgetCommitted({ ...state, questResolved: true }, bree).quested?.committed).toEqual([bree]);
    expect(forgetCommitted(state, bree).quested?.committed).toEqual([]);
  });

  // The commit is history: the bonus stays off for the rest of the round (after the quest phase), and is back with the next round.
  it("303082:A:2 Gift: stays off after the quest phase and returns the next round", () => {
    const tab = table(EFFECTS, both());
    const bree = idsOf(tab, BREEHERO);
    const quested = questUntil(tab, [bree]);
    expect(quested.state.phase).not.toBe("Quest");
    expect(stat(quested.state, tab, bree, "defense")).toBe(1);
    const next = endRound(quested.state, tab);
    expect(stat(next.state, tab, bree, "defense")).toBe(3);
  });
});
