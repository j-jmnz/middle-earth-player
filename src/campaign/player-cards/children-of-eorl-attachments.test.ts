// Rules: rr.attachment-cards, rr.restricted, rr.response, rr.then (data/rules/entries.json).
// The Children of Eorl attachment written from its printed text (data/printed/player-cards.json, read against the publisher's pictures; A Long-extended Party, docs/scenarios/oaths-of-the-rohirrim.md):
// Light-footed Steed 300016:A:1 and A:2.
import { beforeAll, describe, expect, it } from "vitest";

import type { Effect } from "../../catalog/boundary.ts";
import { EFFECTS } from "../../effects/index.ts";
import { hasKeyword } from "../../rules/core/keywords.ts";
import { definePrinted } from "../../rules/core/printed.ts";
import { updateCard } from "../../rules/core/state.ts";
import { starterBase } from "../../../test/scenarios/a-shadow-of-the-past/starter-scene.ts";
import { loadPrinted } from "../../../test/harness/catalog.ts";
import { lineSpec } from "../../../test/harness/line-spec.ts";
import { type Run, type Table, begin, idsOf, send } from "../../../test/harness/scene.ts";
import { combat, destroyed, endRound, hosts, play, playerTableFor, stat, triggers } from "../../../test/harness/player-table.ts";

const STEED = "300016";
// Thengel (Spirit, Rohan) and Herubrand (Tactics, Rohan) are Rohan heroes; Ingold (Gondor) is not. Deeping Bowman is a Rohan ally.
const THENGEL = "300003";
const HERUBRAND = "300004";
const INGOLD = "300001";
const BOWMAN = "300005";
// Worthy of Remembrance discards a Rohan ally in the combat phase: the Snowbourn Scout (not unique) or Théodwyn (unique). The Lurker takes the damage.
const WORTHY = "300019";
const THEODWYN = "300015";
const SCOUT = "01016";
const LURKER = "lurker";
// Mendor: a unique objective ally ("If Mendor leaves play, remove him from the game", 01135:A:4).
const MENDOR = "01135";

let base: Awaited<ReturnType<typeof starterBase>>;

const table = playerTableFor(() => base);

beforeAll(async () => {
  const starter = await starterBase();
  const cards = new Map([...starter.cards, ...(await loadPrinted([STEED, THENGEL, HERUBRAND, INGOLD, BOWMAN, WORTHY, THEODWYN, SCOUT, MENDOR]))]);
  cards.set(LURKER, definePrinted({ code: LURKER, name: "Lurker", type: "enemy", threat: 1, engagementCost: 50, attack: 1, defense: 0, health: 9 }));
  base = { ...starter, cards };
});

describe("Light-footed Steed (300016:A:1)", () => {
  // "Attach to a Rohan hero. Restricted.": Thengel and Herubrand are offered; Ingold (Gondor) and the Rohan ally are not. It has the restricted keyword.
  lineSpec("300016:A:1", "Light-footed Steed: Attach to a Rohan hero", (effects) => {
    const tab = table(effects, { heroes: [{ code: THENGEL, seat: 0 }, { code: HERUBRAND, seat: 0 }, { code: INGOLD, seat: 0 }], allies: [{ code: BOWMAN, seat: 0 }], hand: [{ code: STEED, seat: 0 }] });
    const steed = idsOf(tab, STEED);
    expect(hosts(tab, steed)).toEqual([idsOf(tab, THENGEL), idsOf(tab, HERUBRAND)].sort());
    const run = play(begin(tab.state), tab, steed, idsOf(tab, HERUBRAND));
    expect(run.state.cards[steed]?.host).toBe(idsOf(tab, HERUBRAND));
    expect(hasKeyword(run.state, steed, "restricted", tab.ctx.cards)).toBe(true);
  });
});

describe("Light-footed Steed (300016:A:2)", () => {
  // Herubrand (Attack 2), exhausted unless `ready`, with the Steed; the Scout and Théodwyn in play, Worthy of Remembrance in hand, the combat phase begun.
  const steed = (effects: readonly Effect[], ready = false): { tab: Table; run: Run } => {
    const tab = table(effects, { heroes: [{ code: HERUBRAND, seat: 0 }], attached: [{ code: STEED, host: HERUBRAND }], allies: [{ code: SCOUT, seat: 0 }, { code: THEODWYN, seat: 0 }], staging: [LURKER], hand: [{ code: WORTHY, seat: 0 }] });
    const state = ready ? tab.state : updateCard(tab.state, idsOf(tab, HERUBRAND), { exhausted: true });
    return { tab, run: combat(state, tab) };
  };
  // Worthy of Remembrance discards the ally `code` and deals its damage to the Lurker.
  const discard = (tab: Table, run: Run, code: string): Run => {
    let next = play(run, tab, idsOf(tab, WORTHY));
    for (const option of [idsOf(tab, code), idsOf(tab, LURKER)]) if (next.state.window?.kind === "choose") next = send(next, { type: "Choose", optionId: option }, tab.ctx);
    expect(next.state.cards[idsOf(tab, code)]?.zone).toBe("discard");
    return next;
  };
  const trigger = (tab: Table, run: Run): Run => send(run, { type: "Trigger", cardId: idsOf(tab, STEED), effectId: "300016:response:1" }, tab.ctx);

  // "Response: After a character you control leaves play, exhaust Light-footed Steed to ready attached hero. Then, if the character that left
  // play was unique, attached hero gets +1 Attack until the end of the round.": Théodwyn (unique) leaves play; the Steed exhausts, Herubrand
  // readies and has Attack 2 + 1.
  lineSpec("300016:A:2", "Light-footed Steed: after a character leaves play, ready attached hero, +1 Attack if it was unique", (effects) => {
    const { tab, run: begun } = steed(effects);
    const herubrand = idsOf(tab, HERUBRAND);
    const left = discard(tab, begun, THEODWYN);
    expect(triggers(left.state, tab)).toContain("300016:response:1");
    const run = trigger(tab, left);
    expect(run.state.cards[idsOf(tab, STEED)]?.exhausted).toBe(true);
    expect(run.state.cards[herubrand]?.exhausted).toBe(false);
    expect(stat(run.state, tab, herubrand, "attack")).toBe(2 + 1);
  });

  // "until the end of the round": the +1 Attack is gone once the round ends.
  it("300016:A:2 Light-footed Steed: the +1 Attack ends at the end of the round", () => {
    const { tab, run: begun } = steed(EFFECTS);
    const herubrand = idsOf(tab, HERUBRAND);
    const run = trigger(tab, discard(tab, begun, THEODWYN));
    expect(stat(run.state, tab, herubrand, "attack")).toBe(2 + 1);
    expect(stat(endRound(run.state, tab).state, tab, herubrand, "attack")).toBe(2);
  });

  // The Scout is not unique: Herubrand readies with no bonus.
  it("300016:A:2 Light-footed Steed: no Attack bonus when the character was not unique", () => {
    const { tab, run: begun } = steed(EFFECTS);
    const herubrand = idsOf(tab, HERUBRAND);
    const run = trigger(tab, discard(tab, begun, SCOUT));
    expect(run.state.cards[herubrand]?.exhausted).toBe(false);
    expect(stat(run.state, tab, herubrand, "attack")).toBe(2);
  });

  // An objective ally is both an objective and an ally (rm.grima-objective-ally): Mendor, unique, is a character that left play for the
  // Response and for its Then, though he is removed from the game when it resolves.
  it("300016:A:2 Light-footed Steed: an objective ally that leaves play is a unique character", () => {
    const tab = table(EFFECTS, { heroes: [{ code: HERUBRAND, seat: 0 }], attached: [{ code: STEED, host: HERUBRAND }], allies: [{ code: MENDOR, seat: 0 }], staging: [LURKER] });
    const herubrand = idsOf(tab, HERUBRAND);
    const left = destroyed(updateCard(tab.state, herubrand, { exhausted: true }), tab, idsOf(tab, MENDOR));
    expect(triggers(left.state, tab)).toContain("300016:response:1");
    const run = trigger(tab, left);
    expect(run.state.cards[herubrand]?.exhausted).toBe(false);
    expect(stat(run.state, tab, herubrand, "attack")).toBe(2 + 1);
  });

  // Herubrand is ready: there is nothing to ready, so the Response is not offered.
  it("300016:A:2 Light-footed Steed: not offered while attached hero is ready", () => {
    const { tab, run: begun } = steed(EFFECTS, true);
    expect(triggers(discard(tab, begun, THEODWYN).state, tab)).not.toContain("300016:response:1");
  });
});
