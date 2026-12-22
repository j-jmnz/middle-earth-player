// Rules: rr.action, rr.response, rr.threat-threat-dial, rr.sentinel, rr.ranged, rr.lasting-effects, rr.limits (data/rules/entries.json).
// The Drúedain heroes and allies of The Brandywine Pursuit (310074 to 310080; A Long-extended Party, fan-made: docs/brief.md, Fan-made content), each printed line tested from the words on the card (data/printed/player-cards.json). The table kit is test/player-cards/tbp-kit.ts.
import { describe, expect, it } from "vitest";

import { EFFECTS } from "../../effects/index.ts";
import { spawn } from "../../rules/core/zones.ts";
import { lineSpec } from "../../../test/harness/line-spec.ts";
import { endRound, enter, play, stat, threatened, triggers } from "../../../test/harness/player-table.ts";
import { begin, idsOf, send } from "../../../test/harness/scene.ts";
import { DARTS, DRU, FOE, GATHERER, HUNTER, LORE_ATT, LOC3, LOC4, OSE, WOSE, table, trigger } from "../../../test/player-cards/tbp-kit.ts";
import type { Table } from "../../../test/harness/scene.ts";
import { syncConstants } from "../../rules/interpret/constants.ts";
import { updateCard, withThreat } from "../../rules/core/state.ts";
import { seatThreat } from "../../rules/families/play/hooks.ts";
import { hasKeyword } from "../../rules/core/keywords.ts";

describe("Sharp-eyed Drû (310076:A:1) and Gorgûn-hunter (310080:A:1)", () => {
  // "+1 Defense while your threat is 20 or less, and +1 Defense while the active location has at least 4 Threat. If both are true, also gains sentinel."
  const ally = (effects: Parameters<typeof table>[0], code: string, threat: number, active: string) =>
    resynced(threatened(table(effects, { heroes: [{ code: WOSE, seat: 0 }], allies: [{ code, seat: 0 }], active }), threat));
  const resynced = (tab: Table): Table => ({ ...tab, state: syncConstants(tab.state, tab.ctx) });
  const cases: readonly [string, "defense" | "attack", "sentinel" | "ranged"][] = [[DRU, "defense", "sentinel"], [HUNTER, "attack", "ranged"]];
  for (const [code, which, keyword] of cases) {
    lineSpec(`${code}:A:1`, `${code}: +1 ${which} for threat 20 or less, +1 for an active location of Threat 4, and ${keyword} for both`, (effects) => {
      const none = ally(effects, code, 21, LOC3);
      const id = idsOf(none, code);
      const printedStat = stat(none.state, none, id, which);
      expect(hasKeyword(none.state, id, keyword, none.ctx.cards)).toBe(false);
      const low = ally(effects, code, 20, LOC3);
      expect(stat(low.state, low, id, which)).toBe(printedStat + 1);
      expect(hasKeyword(low.state, idsOf(low, code), keyword, low.ctx.cards)).toBe(false);
      const active = ally(effects, code, 21, LOC4);
      expect(stat(active.state, active, idsOf(active, code), which)).toBe(printedStat + 1);
      expect(hasKeyword(active.state, idsOf(active, code), keyword, active.ctx.cards)).toBe(false);
      const both = ally(effects, code, 20, LOC4);
      expect(stat(both.state, both, idsOf(both, code), which)).toBe(printedStat + 2);
      expect(hasKeyword(both.state, idsOf(both, code), keyword, both.ctx.cards)).toBe(true);
    });
  }
});

describe("Ose-bori-Ose (310075:A:1), a raise while the threat is considered 20 (alep.faq-310075)", () => {
  // alep.faq-310075: a raise still moves the actual threat; the considered value stays 20.
  it("310075:A:1 alep.faq-310075: the dial takes a raise, the considered threat does not", () => {
    const tab = table(EFFECTS, { heroes: [{ code: OSE, seat: 0 }], hand: [{ code: DARTS, seat: 0 }], staging: [FOE] });
    const used = trigger(play(begin(tab.state), tab, idsOf(tab, DARTS), "staging"), tab, idsOf(tab, OSE), "310075:response:1");
    const raised = withThreat(used.state, 0, (used.state.seats[0]?.threat ?? 0) + 5);
    expect(raised.seats[0]?.threat).toBe((used.state.seats[0]?.threat ?? 0) + 5);
    expect(seatThreat(raised, 0)).toBe(20);
  });
});

describe("Sharp-eyed Drû (310076:A:1), two active locations", () => {
  // alep.faq-310076: with several active locations only one is considered, the first player's choice, so the bonus holds while any of them has at least 4 Threat.
  it("310076:A:1 alep.faq-310076: the Threat of one active location counts, never a total", () => {
    const tab = table(EFFECTS, { heroes: [{ code: WOSE, seat: 0 }], allies: [{ code: DRU, seat: 0 }], active: LOC3 });
    const id = idsOf(tab, DRU);
    const second = spawn(tab.state, LOC4, { zone: "secondActiveLocation" });
    const both = syncConstants(second.state, tab.ctx);
    const printedStat = stat(syncConstants(tab.state, tab.ctx), tab, id, "defense");
    const low = spawn(tab.state, LOC3, { zone: "secondActiveLocation" });
    // Two locations of Threat 3 add up to 6, but neither has 4.
    expect(stat(syncConstants(low.state, tab.ctx), tab, id, "defense")).toBe(printedStat);
    expect(stat(both, tab, id, "defense")).toBe(printedStat + 1);
  });
});

describe("Mushroom Gatherer (310077:A:2)", () => {
  // "Refresh Action: Exhaust Mushroom Gatherer to either deal 1 damage to any 1 enemy in play, or heal 1 damage from any 1 character in play.":
  // the Refresh Action exhausts the ally; the damage goes on the Foe, or the heal takes 1 damage off the damaged hero; outside the Refresh phase it is not offered.
  const gather = (effects: Parameters<typeof table>[0]) => {
    const tab = table(effects, { heroes: [{ code: WOSE, seat: 0 }], allies: [{ code: GATHERER, seat: 0 }], staging: [FOE] });
    const hero = idsOf(tab, WOSE);
    const hurt = { ...tab, state: updateCard(tab.state, hero, { damage: 2 }) };
    return { tab: hurt, hero, foe: idsOf(tab, FOE), gatherer: idsOf(tab, GATHERER) };
  };
  lineSpec("310077:A:2", "Mushroom Gatherer: exhausts in the refresh phase to deal 1 damage to an enemy", (effects) => {
    const { tab, foe, gatherer } = gather(effects);
    expect(triggers(begin(tab.state).state, tab)).not.toContain("310077:action:1");
    const refresh = enter(tab.state, tab, "refresh");
    expect(triggers(refresh.state, tab)).toContain("310077:action:1");
    const used = trigger(refresh, tab, gatherer, "310077:action:1");
    expect(used.state.cards[gatherer]?.exhausted).toBe(true);
    const done = send(used, { type: "Choose", optionId: "damage" }, tab.ctx);
    expect(done.state.cards[foe]?.damage).toBe(1);
  });

  lineSpec("310077:A:2", "Mushroom Gatherer: exhausts in the refresh phase to heal 1 damage from a character", (effects) => {
    const { tab, hero, gatherer } = gather(effects);
    const used = trigger(enter(tab.state, tab, "refresh"), tab, gatherer, "310077:action:1");
    const done = send(used, { type: "Choose", optionId: "heal" }, tab.ctx);
    expect(done.state.cards[hero]?.damage).toBe(1);
  });
});

describe("Ose-bori-Ose (310075:A:1): the considered threat ends at the end of the round", () => {
  // "Response: After you play a lore attachment, if it is not attached to a character, your threat is considered to be 20 until the end of the round.":
  // a Lore attachment played into the staging area (310081, a Trap) is attached to no character, so the threat is considered 20 (Secrecy and the dial: the reader `seatThreat`); one played on a hero is not.
  const ose = (effects: Parameters<typeof table>[0]) => table(effects, { heroes: [{ code: OSE, seat: 0 }, { code: WOSE, seat: 0 }], hand: [{ code: DARTS, seat: 0 }, { code: LORE_ATT, seat: 0 }], staging: [FOE] });
  lineSpec("310075:A:1", "Ose-bori-Ose: a lore attachment played on no character makes the threat considered 20 until the end of the round", (effects) => {
    const tab = ose(effects);
    const dial = tab.state.seats[0]?.threat ?? 0;
    expect(dial).not.toBe(20);
    const darts = idsOf(tab, DARTS);
    const played = play(begin(tab.state), tab, darts, "staging");
    expect(triggers(played.state, tab)).toContain("310075:response:1");
    const used = trigger(played, tab, idsOf(tab, OSE), "310075:response:1");
    expect(seatThreat(used.state, 0)).toBe(20);
    expect(used.state.seats[0]?.threat).toBe(dial);
    const over = endRound(used.state, tab).state;
    expect(seatThreat(over, 0)).toBe(over.seats[0]?.threat);
  });

  lineSpec("310075:A:1", "Ose-bori-Ose: a lore attachment attached to a character does not offer it", (effects) => {
    const tab = ose(effects);
    const played = play(begin(tab.state), tab, idsOf(tab, LORE_ATT), idsOf(tab, WOSE));
    expect(triggers(played.state, tab)).not.toContain("310075:response:1");
    const trap = play(begin(tab.state), tab, idsOf(tab, DARTS), "staging");
    expect(triggers(trap.state, tab)).toContain("310075:response:1");
  });
});
