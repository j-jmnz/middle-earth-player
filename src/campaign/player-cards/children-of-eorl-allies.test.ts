// Rules: rr.response, rr.action, rr.then, rr.discard-pile-and-victory-display, rr.cancel, rr.quest-phase (data/rules/entries.json).
// The Children of Eorl allies not in children-of-eorl.test.ts (A Long-extended Party, fan-made: docs/brief.md, Fan-made content), written from their
// printed lines (data/printed/player-cards.json, read against the publisher's pictures): Morwen Steelsheen 300010:A:1 and A:2, Squire of the Mark
// 300013:A:1, Rammas Lookout 300014:A:2, Théodwyn 300015:A:1, Rammas Sentry 300017:A:2.
import { beforeAll, describe, expect, it } from "vitest";

import type { Effect } from "../../catalog/boundary.ts";
import { EFFECTS } from "../../effects/index.ts";
import { definePrinted } from "../../rules/core/printed.ts";
import { updateCard } from "../../rules/core/state.ts";
import { syncConstants } from "../../rules/interpret/constants.ts";
import { starterBase } from "../../../test/scenarios/a-shadow-of-the-past/starter-scene.ts";
import { loadPrinted } from "../../../test/harness/catalog.ts";
import { lineSpec } from "../../../test/harness/line-spec.ts";
import { type Run, type Table, begin, idsOf, send } from "../../../test/harness/scene.ts";
import { atDefense, choices, combat, fillers, passAll, play, playerTableFor, printed, questing, stat, triggers } from "../../../test/harness/player-table.ts";

const INGOLD = "300001";
const CELADOR = "300002";
const THENGEL = "300003";
const HERUBRAND = "300004";
const BOWMAN = "300005";
const MORWEN = "300010";
const SQUIRE = "300013";
const LOOKOUT = "300014";
const THEODWYN = "300015";
const SENTRY = "300017";
// Core: Snowbourn Scout (Rohan Scout), Silverlode Archer (Archer Silvan), Guard of the Citadel (Gondor Warrior).
const SCOUT = "01016";
const SILVERLODE = "01017";
const GUARD = "01013";
const PAL = "pal";
const CARD = "card";
// Stand-in enemies: Frail (Threat 2, 2 hit points, engages nobody), the enemy a Deeping Bowman's Action chooses; Lurker (Attack 1), engaged.
const FRAIL = "frail";
const LURKER = "lurker";

let base: Awaited<ReturnType<typeof starterBase>>;

const table = playerTableFor(() => base);

beforeAll(async () => {
  const starter = await starterBase();
  const cards = new Map([...starter.cards, ...(await loadPrinted([INGOLD, CELADOR, THENGEL, HERUBRAND, BOWMAN, MORWEN, SQUIRE, LOOKOUT, THEODWYN, SENTRY, SCOUT, SILVERLODE, GUARD]))]);
  cards.set(FRAIL, definePrinted({ code: FRAIL, name: "Frail", type: "enemy", threat: 2, engagementCost: 50, attack: 1, defense: 2, health: 2 }));
  cards.set(LURKER, definePrinted({ code: LURKER, name: "Lurker", type: "enemy", threat: 1, engagementCost: 50, attack: 1, defense: 1, health: 9 }));
  base = { ...starter, cards };
});

const trigger = (run: Run, tab: Table, cardId: string, effectId: string): Run => send(run, { type: "Trigger", cardId, effectId }, tab.ctx);
// A Deeping Bowman discards itself from play with its own Action (its cost), choosing the Frail.
const discardBowman = (run: Run, tab: Table, index = 0): Run => {
  const bowman = tab.ids[BOWMAN]?.[index] ?? "";
  const next = trigger(run, tab, bowman, "300005:action:1");
  expect(next.state.cards[bowman]?.zone).toBe("discard");
  return next;
};

describe("Morwen Steelsheen (300010:A:1, A:2)", () => {
  // "Action: Put Morwen Steelsheen into play from your hand. Then, discard a Rohan or Gondor ally you control.": Morwen goes from the hand into
  // play with no cost paid; the Snowbourn Scout (Rohan), the Guard (Gondor) and Morwen herself may be discarded, the Silverlode Archer (Silvan) not.
  lineSpec("300010:A:1", "Morwen Steelsheen: put her into play from your hand, then discard a Rohan or Gondor ally you control", (effects) => {
    const tab = table(effects, { heroes: [{ code: CELADOR, seat: 0 }], allies: [{ code: SCOUT, seat: 0 }, { code: GUARD, seat: 0 }, { code: SILVERLODE, seat: 0 }], hand: [{ code: MORWEN, seat: 0 }] });
    const morwen = idsOf(tab, MORWEN);
    expect(triggers(tab.state, tab)).toContain("300010:action:1");
    let run = trigger(begin(tab.state), tab, morwen, "300010:action:1");
    expect(run.state.cards[morwen]?.zone).toBe("play");
    expect(run.state.cards[idsOf(tab, CELADOR)]?.resources).toBe(6);
    expect(choices(run.state, tab).sort()).toEqual([idsOf(tab, SCOUT), idsOf(tab, GUARD), morwen].sort());
    run = send(run, { type: "Choose", optionId: idsOf(tab, SCOUT) }, tab.ctx);
    expect(run.state.cards[idsOf(tab, SCOUT)]?.zone).toBe("discard");
    expect(run.state.cards[morwen]?.zone).toBe("play");
  });

  // Morwen in play has no such Action.
  it("300010:A:1 Morwen Steelsheen: not offered once she is in play", () => {
    const tab = table(EFFECTS, { heroes: [{ code: CELADOR, seat: 0 }], allies: [{ code: MORWEN, seat: 0 }, { code: SCOUT, seat: 0 }] });
    expect(triggers(tab.state, tab)).not.toContain("300010:action:1");
  });

  // Morwen and a Deeping Bowman (Rohan) in play; Ingold has 3 damage. The Frail in the staging area is the Bowman's target.
  const morwen = (effects: readonly Effect[]): Table => {
    const tab = table(effects, { heroes: [{ code: INGOLD, seat: 0 }], allies: [{ code: MORWEN, seat: 0 }, { code: BOWMAN, seat: 0 }], staging: [FRAIL] });
    return { ...tab, state: updateCard(tab.state, idsOf(tab, INGOLD), { damage: 3 }) };
  };

  // "Response: After a Rohan or Gondor ally leaves play, exhaust Morwen Steelsheen to either heal 2 damage from a character or reduce your
  // threat by 1.": the Bowman is discarded; Morwen exhausts and 2 of Ingold's 3 damage are healed.
  lineSpec("300010:A:2", "Morwen Steelsheen: after a Rohan ally leaves play, exhaust her to heal 2 damage from a character", (effects) => {
    const tab = morwen(effects);
    let run = discardBowman(begin(tab.state), tab);
    expect(triggers(run.state, tab)).toContain("300010:response:1");
    run = trigger(run, tab, idsOf(tab, MORWEN), "300010:response:1");
    expect(run.state.cards[idsOf(tab, MORWEN)]?.exhausted).toBe(true);
    expect(choices(run.state, tab).sort()).toEqual(["heal", "threat"]);
    run = send(run, { type: "Choose", optionId: "heal" }, tab.ctx);
    if (run.state.window?.kind === "choose") run = send(run, { type: "Choose", optionId: idsOf(tab, INGOLD) }, tab.ctx);
    expect(run.state.cards[idsOf(tab, INGOLD)]?.damage).toBe(3 - 2);
  });

  // The other option lowers the threat by 1.
  it("300010:A:2 Morwen Steelsheen: reduce the threat by 1 instead", () => {
    const tab = morwen(EFFECTS);
    let run = trigger(discardBowman(begin(tab.state), tab), tab, idsOf(tab, MORWEN), "300010:response:1");
    run = send(run, { type: "Choose", optionId: "threat" }, tab.ctx);
    expect(run.state.seats[0]?.threat).toBe(8 - 1);
    expect(run.state.cards[idsOf(tab, INGOLD)]?.damage).toBe(3);
  });
});

describe("Squire of the Mark (300013:A:1)", () => {
  // Squire of the Mark with Deeping Bowmen (Rohan); with two players the second player has a Bowman too. The Frail is the Bowman's target.
  const squire = (effects: readonly Effect[], bowmanSeat: 0 | 1 = 0): Table =>
    table(effects, {
      seats: bowmanSeat === 1 ? 2 : 1,
      heroes: [{ code: THENGEL, seat: 0 }, ...(bowmanSeat === 1 ? [{ code: PAL, seat: 1 }] : [])],
      allies: [{ code: SQUIRE, seat: 0 }, { code: BOWMAN, seat: bowmanSeat }],
      staging: [FRAIL],
    });

  // "Response: After a Rohan ally you control is discarded from play, add Squire of the Mark to the victory display to put that ally into play
  // exhausted.": the Bowman discards itself; the Squire goes to the victory display and the Bowman comes back into play exhausted.
  lineSpec("300013:A:1", "Squire of the Mark: add it to the victory display to put the discarded Rohan ally into play exhausted", (effects) => {
    const tab = squire(effects);
    let run = discardBowman(begin(tab.state), tab);
    expect(triggers(run.state, tab)).toContain("300013:response:1");
    run = trigger(run, tab, idsOf(tab, SQUIRE), "300013:response:1");
    expect(run.state.cards[idsOf(tab, SQUIRE)]?.zone).toBe("victory");
    expect(run.state.cards[idsOf(tab, BOWMAN)]).toMatchObject({ zone: "play", exhausted: true, controller: 0 });
  });

  // "you control": the second player's Bowman discarded from play is not answered.
  it("300013:A:1 Squire of the Mark: another player's Rohan ally does not answer", () => {
    const tab = squire(EFFECTS, 1);
    const run = discardBowman(begin({ ...tab.state, activeSeat: 1 }), tab);
    expect(triggers(run.state, tab)).not.toContain("300013:response:1");
  });
});

describe("Rammas Lookout (300014:A:2)", () => {
  // Ingold and Celador hold 6 resources each, Rammas Lookout is in play; `empty` empties Celador's pool.
  const lookout = (effects: readonly Effect[], empty = false): Table => {
    const tab = table(effects, { start: "quest", heroes: [{ code: INGOLD, seat: 0 }, { code: CELADOR, seat: 0 }], allies: [{ code: LOOKOUT, seat: 0 }], deck: ["f0", "f0"] });
    const state = empty ? updateCard(tab.state, idsOf(tab, CELADOR), { resources: 0 }) : tab.state;
    return { ...tab, state: syncConstants(state, tab.ctx) };
  };

  // "While each hero you control has at least 1 resource in its resource pool, Rammas Lookout gets +1 Willpower and does not exhaust to quest.":
  // Willpower 1 + 1, and it commits without exhausting.
  lineSpec("300014:A:2", "Rammas Lookout: +1 Willpower and does not exhaust to quest while each hero you control has a resource", (effects) => {
    const tab = lookout(effects);
    const card = idsOf(tab, LOOKOUT);
    expect(stat(tab.state, tab, card, "willpower")).toBe(printed(tab, LOOKOUT, "willpower") + 1);
    const run = send(begin(questing(tab.state)), { type: "Commit", cardIds: [card] }, tab.ctx);
    expect(run.state.cards[card]).toMatchObject({ committed: true, exhausted: false });
  });

  // Celador's pool is empty: no bonus, and the Lookout exhausts to quest.
  it("300014:A:2 Rammas Lookout: a hero with an empty pool turns it off", () => {
    const tab = lookout(EFFECTS, true);
    const card = idsOf(tab, LOOKOUT);
    expect(stat(tab.state, tab, card, "willpower")).toBe(printed(tab, LOOKOUT, "willpower"));
    const run = send(begin(questing(tab.state)), { type: "Commit", cardIds: [card] }, tab.ctx);
    expect(run.state.cards[card]?.exhausted).toBe(true);
  });
});

describe("Théodwyn (300015:A:1)", () => {
  // Thengel (Spirit, Noble) pays for Théodwyn (3); two cards in the deck.
  const theodwyn = (effects: readonly Effect[]): Table => table(effects, { heroes: [{ code: THENGEL, seat: 0 }, { code: HERUBRAND, seat: 0 }], hand: [{ code: THEODWYN, seat: 0 }], playerDeck: fillers(CARD, 2) });

  // "Response: After Théodwyn enters play, either draw 1 card or add 1 resource to a Noble hero's resource pool.": Thengel, the Noble hero, gets
  // the resource (6 - 3 paid + 1); Herubrand (not Noble) is not offered.
  lineSpec("300015:A:1", "Théodwyn: after she enters play, add 1 resource to a Noble hero's pool", (effects) => {
    const tab = theodwyn(effects);
    let run = play(begin(tab.state), tab, idsOf(tab, THEODWYN));
    expect(triggers(run.state, tab)).toContain("300015:response:1");
    run = trigger(run, tab, idsOf(tab, THEODWYN), "300015:response:1");
    expect(choices(run.state, tab).sort()).toEqual(["draw", "resource"]);
    run = send(run, { type: "Choose", optionId: "resource" }, tab.ctx);
    if (run.state.window?.kind === "choose") {
      expect(choices(run.state, tab)).toEqual([idsOf(tab, THENGEL)]);
      run = send(run, { type: "Choose", optionId: idsOf(tab, THENGEL) }, tab.ctx);
    }
    expect(run.state.cards[idsOf(tab, THENGEL)]?.resources).toBe(6 - 3 + 1);
    expect(run.state.cards[idsOf(tab, HERUBRAND)]?.resources).toBe(6);
  });

  // The other option draws 1 card.
  it("300015:A:1 Théodwyn: draw 1 card instead", () => {
    const tab = theodwyn(EFFECTS);
    let run = trigger(play(begin(tab.state), tab, idsOf(tab, THEODWYN)), tab, idsOf(tab, THEODWYN), "300015:response:1");
    run = send(run, { type: "Choose", optionId: "draw" }, tab.ctx);
    expect(run.state.seats[0]?.hand).toHaveLength(1);
    expect(run.state.cards[idsOf(tab, THENGEL)]?.resources).toBe(6 - 3);
  });
});

describe("Rammas Sentry (300017:A:2)", () => {
  // Ingold (Gondor) and Herubrand hold 6 resources each, Rammas Sentry is in play; the Lurker (Attack 1) attacks, undefended, and Ingold takes
  // the damage. `empty` empties Herubrand's pool.
  const sentry = (effects: readonly Effect[], empty = false): Run => {
    const tab = table(effects, { heroes: [{ code: INGOLD, seat: 0 }, { code: HERUBRAND, seat: 0 }], allies: [{ code: SENTRY, seat: 0 }], engaged: [{ code: LURKER, seat: 0 }], playerDeck: fillers(CARD, 2) });
    const state = empty ? syncConstants(updateCard(tab.state, idsOf(tab, HERUBRAND), { resources: 0 }), tab.ctx) : tab.state;
    return send(atDefense(tab, state), { type: "Undefended", heroId: idsOf(tab, INGOLD) }, tab.ctx);
  };

  // "While each hero you control has at least 1 resource in its resource pool, Rammas Sentry gains: "Response: Cancel 1 point of damage just
  // dealt to a Gondor character. (Limit once per phase.)"": the 1 damage dealt to Ingold is cancelled.
  lineSpec("300017:A:2", "Rammas Sentry: cancel 1 damage just dealt to a Gondor character while each hero you control has a resource", (effects) => {
    const tab = table(effects, { heroes: [{ code: INGOLD, seat: 0 }, { code: HERUBRAND, seat: 0 }], allies: [{ code: SENTRY, seat: 0 }], engaged: [{ code: LURKER, seat: 0 }] });
    let run = sentry(effects);
    expect(run.state.cards[idsOf(tab, INGOLD)]?.damage).toBe(1);
    expect(triggers(run.state, tab)).toContain("300017:response:1");
    run = passAll(trigger(run, tab, idsOf(tab, SENTRY), "300017:response:1"), tab.ctx, { responses: true });
    expect(run.state.cards[idsOf(tab, INGOLD)]?.damage).toBe(0);
  });

  // "(Limit once per phase.)": a second Lurker attacks Ingold in the same combat phase; the second damage is not answered.
  it("300017:A:2 Rammas Sentry: the second damage this phase is not answered (once per phase)", () => {
    const tab = table(EFFECTS, { heroes: [{ code: INGOLD, seat: 0 }, { code: HERUBRAND, seat: 0 }], allies: [{ code: SENTRY, seat: 0 }], engaged: [{ code: LURKER, seat: 0 }, { code: LURKER, seat: 0 }] });
    // The player chooses which Lurker attacks next; each attacks in turn.
    const toDefense = (from: Run): Run => {
      let next = from;
      for (let guard = 0; guard < 6 && next.state.window?.kind !== "defense"; guard += 1) {
        const window = next.state.window;
        next = window?.kind === "chooseEnemy" ? send(next, { type: "ChooseEnemy", enemyId: window.options[0] ?? "" }, tab.ctx) : passAll(next, tab.ctx, { responses: true });
      }
      expect(next.state.window?.kind).toBe("defense");
      return next;
    };
    let run = send(toDefense(combat(tab.state, tab)), { type: "Undefended", heroId: idsOf(tab, INGOLD) }, tab.ctx);
    run = passAll(trigger(run, tab, idsOf(tab, SENTRY), "300017:response:1"), tab.ctx, { responses: true });
    expect(run.state.cards[idsOf(tab, INGOLD)]?.damage).toBe(0);
    run = send(toDefense(run), { type: "Undefended", heroId: idsOf(tab, INGOLD) }, tab.ctx);
    expect(run.state.cards[idsOf(tab, INGOLD)]?.damage).toBe(1);
    expect(triggers(run.state, tab)).not.toContain("300017:response:1");
  });

  // Herubrand's pool is empty: the Sentry has no Response.
  it("300017:A:2 Rammas Sentry: a hero with an empty pool turns it off", () => {
    const tab = table(EFFECTS, { heroes: [{ code: INGOLD, seat: 0 }, { code: HERUBRAND, seat: 0 }], allies: [{ code: SENTRY, seat: 0 }], engaged: [{ code: LURKER, seat: 0 }] });
    const run = sentry(EFFECTS, true);
    expect(run.state.cards[idsOf(tab, INGOLD)]?.damage).toBe(1);
    expect(triggers(run.state, tab)).not.toContain("300017:response:1");
  });
});
