// Rules: rr.response, rr.action, rr.then, rr.limits, rr.staging-area, rr.ownership-and-control, rr.search (data/rules/entries.json).
// The Children of Eorl heroes and allies (A Long-extended Party, fan-made: docs/brief.md, Fan-made content), written from their printed lines
// (data/printed/player-cards.json, read against the publisher's pictures): Ingold 300001:A:1, Celador 300002:A:2 and A:3, Thengel 300003:A:1,
// Herubrand 300004:A:1 and A:2, Deeping Bowman 300005:A:2, Deeping Defender 300009:A:2. The other allies are in children-of-eorl-allies.test.ts,
// the events in children-of-eorl-events.test.ts and Light-footed Steed in children-of-eorl-attachments.test.ts.
import { beforeAll, describe, expect, it } from "vitest";

import type { Effect } from "../../catalog/boundary.ts";
import { EFFECTS } from "../../effects/index.ts";
import { definePrinted } from "../../rules/core/printed.ts";
import { heldAmount } from "../../rules/core/state.ts";
import { attackDamageAmount } from "../../rules/families/encounter/discard-check.ts";
import { stagingThreat } from "../../rules/quest/quest.ts";
import { starterBase } from "../../../test/scenarios/a-shadow-of-the-past/starter-scene.ts";
import { loadPrinted } from "../../../test/harness/catalog.ts";
import { lineSpec } from "../../../test/harness/line-spec.ts";
import { type Run, type Table, begin, idsOf, send } from "../../../test/harness/scene.ts";
import { atDefense, choices, combat, enter, fillers, passAll, play, playerTableFor, stat, triggers } from "../../../test/harness/player-table.ts";

const INGOLD = "300001";
const CELADOR = "300002";
const THENGEL = "300003";
const HERUBRAND = "300004";
const BOWMAN = "300005";
const DEFENDER = "300009";
const MORWEN = "300010";
const STEED = "300016";
const WORTHY = "300019";
// Core: Guard of the Citadel (Gondor Warrior), Snowbourn Scout (Rohan Scout), Horseback Archer (Rohan Archer), Gléowine (Minstrel Rohan),
// Silverlode Archer (Archer Silvan), Faramir (unique Gondor Noble Ranger); Ranger Spikes (a Trap played into the staging area), Followed (a Trap
// played into your play area), Steward of Gondor (an attachment that is not restricted), Blade of Gondolin and Horn of Gondor (restricted, neither changes Willpower).
const GUARD = "01013";
const SCOUT = "01016";
const ARCHER = "01030";
const GLEOWINE = "01062";
const SILVERLODE = "01017";
const SPIKES = "05017";
const FOLLOWED = "17139";
const STEWARD = "01026";
const BLADE = "01039";
const HORN = "01042";
const PAL = "pal";
const CARD = "card";
// Stand-in enemies: Frail (Threat 2, 2 hit points, Defense 2) and Lurker (Threat 1, engagement cost 2, Attack 1).
const FRAIL = "frail";
const LURKER = "lurker";

let base: Awaited<ReturnType<typeof starterBase>>;

const table = playerTableFor(() => base);

beforeAll(async () => {
  const starter = await starterBase();
  const cards = new Map([...starter.cards, ...(await loadPrinted([INGOLD, CELADOR, THENGEL, HERUBRAND, BOWMAN, DEFENDER, MORWEN, STEED, WORTHY, GUARD, SCOUT, ARCHER, GLEOWINE, SILVERLODE, SPIKES, FOLLOWED, STEWARD, BLADE, HORN]))]);
  cards.set(FRAIL, definePrinted({ code: FRAIL, name: "Frail", type: "enemy", threat: 2, engagementCost: 50, attack: 1, defense: 2, health: 2 }));
  cards.set(LURKER, definePrinted({ code: LURKER, name: "Lurker", type: "enemy", threat: 1, engagementCost: 2, attack: 1, defense: 1, health: 9 }));
  base = { ...starter, cards };
});

const trigger = (run: Run, tab: Table, cardId: string, effectId: string): Run => send(run, { type: "Trigger", cardId, effectId }, tab.ctx);
const handOf = (run: Run, seat = 0): readonly string[] => run.state.seats[seat]?.hand ?? [];

describe("Ingold (300001:A:1)", () => {
  // Ingold with two Guards of the Citadel (Gondor Warrior) and a Snowbourn Scout (Rohan) in hand, two cards in the deck.
  const ingold = (effects: readonly Effect[]): Table => table(effects, { heroes: [{ code: INGOLD, seat: 0 }], hand: [{ code: GUARD, seat: 0 }, { code: GUARD, seat: 0 }, { code: SCOUT, seat: 0 }], playerDeck: fillers(CARD, 2) });
  const played = (tab: Table, cardId: string, run: Run = begin(tab.state)): Run => play(run, tab, cardId);

  // "Response: After a Gondor or Warrior ally enters play under your control, draw 1 card. Then, either spend 1 resource from Ingold's pool or
  // raise your threat by 1.": the Guard (6 - 2 paid) is played; Ingold's controller draws, then spends 1 of Ingold's 4 resources.
  lineSpec("300001:A:1", "Ingold: after a Gondor ally enters play, draw 1 card, then spend 1 resource from Ingold's pool", (effects) => {
    const tab = ingold(effects);
    const ingoldId = idsOf(tab, INGOLD);
    let run = played(tab, tab.ids[GUARD]?.[0] ?? "");
    expect(triggers(run.state, tab)).toContain("300001:response:1");
    run = trigger(run, tab, ingoldId, "300001:response:1");
    expect(handOf(run)).toHaveLength(3);
    expect(choices(run.state, tab).sort()).toEqual(["spend", "threat"]);
    run = send(run, { type: "Choose", optionId: "spend" }, tab.ctx);
    expect(run.state.cards[ingoldId]?.resources).toBe(6 - 2 - 1);
    expect(run.state.seats[0]?.threat).toBe(8);
  });

  // The other option raises the threat by 1 and leaves the pool; the second Guard this phase is not answered (Limit once per phase).
  it("300001:A:1 Ingold: raise the threat instead, and only once per phase", () => {
    const tab = ingold(EFFECTS);
    let run = trigger(played(tab, tab.ids[GUARD]?.[0] ?? ""), tab, idsOf(tab, INGOLD), "300001:response:1");
    run = send(run, { type: "Choose", optionId: "threat" }, tab.ctx);
    expect(run.state.seats[0]?.threat).toBe(9);
    expect(run.state.cards[idsOf(tab, INGOLD)]?.resources).toBe(6 - 2);
    run = played(tab, tab.ids[GUARD]?.[1] ?? "", run);
    expect(triggers(run.state, tab)).not.toContain("300001:response:1");
  });

  // The Snowbourn Scout is neither Gondor nor Warrior: no Response.
  it("300001:A:1 Ingold: a Rohan Scout ally does not answer", () => {
    const tab = ingold(EFFECTS);
    expect(triggers(played(tab, idsOf(tab, SCOUT)).state, tab)).not.toContain("300001:response:1");
  });

  // "Then": with an empty deck the draw cannot resolve, so the payment after it would not be made either (rr.then): the Response can change
  // nothing and is not offered (rr.triggered-ability).
  it("300001:A:1 Ingold: not offered with an empty deck", () => {
    const tab = table(EFFECTS, { heroes: [{ code: INGOLD, seat: 0 }], hand: [{ code: GUARD, seat: 0 }] });
    expect(triggers(played(tab, idsOf(tab, GUARD)).state, tab)).not.toContain("300001:response:1");
  });
});

describe("Celador (300002:A:2, A:3)", () => {
  // Celador (Lore) and Herubrand (Tactics) with Ranger Spikes and Followed in hand; the Frail (Threat 2) waits in the staging area.
  const celador = (effects: readonly Effect[]): Table =>
    table(effects, { heroes: [{ code: CELADOR, seat: 0 }, { code: HERUBRAND, seat: 0 }], staging: [FRAIL], hand: [{ code: SPIKES, seat: 0 }, { code: FOLLOWED, seat: 0 }], playerDeck: fillers(CARD, 2) });

  // "Reduce the total Threat in the staging area by 1 for each unattached Trap you control.": the Spikes wait unattached in the staging area,
  // so its total Threat is 2 - 1; Followed in Celador's play area makes it 2 - 2.
  lineSpec("300002:A:2", "Celador: the staging area's total Threat is reduced by 1 for each unattached Trap", (effects) => {
    const tab = celador(effects);
    expect(stagingThreat(tab.state, tab.ctx.cards)).toBe(2);
    let run = play(begin(tab.state), tab, idsOf(tab, SPIKES), "staging");
    expect(stagingThreat(run.state, tab.ctx.cards)).toBe(2 - 1);
    run = play(run, tab, idsOf(tab, FOLLOWED), "seat:0");
    expect(stagingThreat(run.state, tab.ctx.cards)).toBe(2 - 2);
  });

  // "you control": Followed waiting unattached in the second player's play area does not count; in Celador's player's area it does.
  it("300002:A:2 Celador: another player's unattached Trap does not count", () => {
    const theirs = table(EFFECTS, { seats: 2, heroes: [{ code: CELADOR, seat: 0 }, { code: PAL, seat: 1 }], staging: [FRAIL], allies: [{ code: FOLLOWED, seat: 1 }] });
    expect(stagingThreat(theirs.state, theirs.ctx.cards)).toBe(2);
    const mine = table(EFFECTS, { seats: 2, heroes: [{ code: CELADOR, seat: 0 }, { code: PAL, seat: 1 }], staging: [FRAIL], allies: [{ code: FOLLOWED, seat: 0 }] });
    expect(stagingThreat(mine.state, mine.ctx.cards)).toBe(2 - 1);
  });

  // "Response: After a Trap card you control is attached to an enemy, either ready Celador or reduce your threat by 1.": the Spikes wait in the
  // staging area; the Lurker revealed by the quest's staging step takes them, and the exhausted Celador readies.
  lineSpec("300002:A:3", "Celador: after a Trap attaches to an enemy, ready Celador or reduce your threat by 1", (effects) => {
    const scene = table(effects, { heroes: [{ code: CELADOR, seat: 0 }], deck: [LURKER, LURKER], hand: [{ code: SPIKES, seat: 0 }], playerDeck: fillers(CARD, 2) });
    const celadorId = idsOf(scene, CELADOR);
    const spikes = idsOf(scene, SPIKES);
    const placed = play(begin(scene.state), scene, spikes, "staging");
    let run = send(begin({ ...placed.state, phase: "Quest", boundaryPhase: "Quest", mode: "questCommit", window: { kind: "pass" }, activeSeat: 0 }), { type: "Commit", cardIds: [celadorId] }, scene.ctx);
    run = send(run, { type: "Pass" }, scene.ctx);
    expect(run.state.cards[spikes]?.host).toBeTruthy();
    expect(triggers(run.state, scene)).toContain("300002:response:1");
    run = trigger(run, scene, celadorId, "300002:response:1");
    expect(choices(run.state, scene).sort()).toEqual(["ready", "threat"]);
    run = send(run, { type: "Choose", optionId: "ready" }, scene.ctx);
    expect(run.state.cards[celadorId]?.exhausted).toBe(false);
  });
});

describe("Thengel (300003:A:1)", () => {
  // Thengel's player and, with two players, the second player, whose Deeping Bowmen (Rohan Warrior) are discarded by their own Action (a cost
  // that discards them from play); the Frail in the staging area is the enemy the Action chooses. `deck` is the Bowmen's owner's deck, top first.
  const thengel = (effects: readonly Effect[], deck: readonly string[], owner: 0 | 1 = 0): Table =>
    table(effects, {
      seats: owner === 1 ? 2 : 1,
      heroes: [{ code: THENGEL, seat: 0 }, ...(owner === 1 ? [{ code: PAL, seat: 1 }] : [])],
      allies: [{ code: BOWMAN, seat: owner }, { code: BOWMAN, seat: owner }],
      staging: [FRAIL],
      playerDeck: deck.map((code) => ({ code, seat: owner })),
    });
  const discardBowman = (tab: Table, run: Run, index: number): Run => {
    const bowman = tab.ids[BOWMAN]?.[index] ?? "";
    const next = trigger(run, tab, bowman, "300005:action:1");
    expect(next.state.cards[bowman]?.zone).toBe("discard");
    return next;
  };

  // "Response: After an ally is discarded from play, that ally's owner searches the top 5 cards of their deck for an ally that shares a Trait with
  // the discarded ally, puts it into play exhausted, and shuffles their deck.": a Bowman (Rohan Warrior) is discarded; of the top 5 the Horseback
  // Archer (Rohan) and Gléowine (Rohan) share a Trait, the Silverlode Archer does not, and the Guard (Gondor Warrior) below the fifth card is not read.
  lineSpec("300003:A:1", "Thengel: an ally that shares a Trait with the discarded ally is put into play exhausted from the top 5", (effects) => {
    const tab = thengel(effects, [SILVERLODE, ARCHER, CARD, GLEOWINE, CARD, GUARD]);
    let run = discardBowman(tab, begin(tab.state), 0);
    expect(triggers(run.state, tab)).toContain("300003:response:1");
    const cursor = run.state.seedCursor;
    run = trigger(run, tab, idsOf(tab, THENGEL), "300003:response:1");
    expect(choices(run.state, tab).sort()).toEqual([idsOf(tab, ARCHER), idsOf(tab, GLEOWINE)].sort());
    run = send(run, { type: "Choose", optionId: idsOf(tab, ARCHER) }, tab.ctx);
    expect(run.state.cards[idsOf(tab, ARCHER)]?.zone).toBe("play");
    expect(run.state.cards[idsOf(tab, ARCHER)]?.exhausted).toBe(true);
    expect(run.state.seats[0]?.deck).toHaveLength(5);
    expect(run.state.seedCursor).not.toBe(cursor);
  });

  // "(Limit once per round.)": the second Bowman discarded this round is not answered.
  it("300003:A:1 Thengel: the second ally discarded this round is not answered (once per round)", () => {
    const tab = thengel(EFFECTS, [ARCHER, GLEOWINE, CARD]);
    let run = trigger(discardBowman(tab, begin(tab.state), 0), tab, idsOf(tab, THENGEL), "300003:response:1");
    if (run.state.window?.kind === "choose") run = send(run, { type: "Choose", optionId: idsOf(tab, ARCHER) }, tab.ctx);
    run = passAll(run, tab.ctx, { responses: true });
    run = discardBowman(tab, run, 1);
    expect(triggers(run.state, tab)).not.toContain("300003:response:1");
  });

  // "that ally's owner": the second player's Bowman is discarded; Thengel's player triggers the Response, and the second player's deck gives the
  // ally, which enters play under the second player's control.
  it("300003:A:1 Thengel: the discarded ally's owner searches their own deck", () => {
    const tab = thengel(EFFECTS, [GLEOWINE, CARD], 1);
    let run = discardBowman(tab, begin({ ...tab.state, activeSeat: 1 }), 0);
    expect(triggers(run.state, tab)).toContain("300003:response:1");
    run = trigger(run, tab, idsOf(tab, THENGEL), "300003:response:1");
    expect(run.state.cards[idsOf(tab, GLEOWINE)]?.zone).toBe("play");
    expect(run.state.cards[idsOf(tab, GLEOWINE)]?.controller).toBe(1);
    expect(run.state.seats[1]?.deck).toHaveLength(1);
  });
});

describe("Herubrand (300004:A:1, A:2)", () => {
  // "Herubrand gets +1 Willpower for each hero you control with at least 1 restricted attachment.": the Blade on Herubrand and the Horn on Ingold
  // count, Celador with Steward of Gondor (not restricted) does not: 2 + 2. The second player's hero with a restricted attachment does not count.
  lineSpec("300004:A:1", "Herubrand: +1 Willpower for each hero you control with a restricted attachment", (effects) => {
    const tab = table(effects, {
      seats: 2,
      heroes: [{ code: HERUBRAND, seat: 0 }, { code: INGOLD, seat: 0 }, { code: CELADOR, seat: 0 }, { code: THENGEL, seat: 1 }],
      attached: [{ code: BLADE, host: HERUBRAND }, { code: HORN, host: INGOLD }, { code: STEWARD, host: CELADOR }, { code: BLADE, host: THENGEL }],
    });
    expect(stat(tab.state, tab, idsOf(tab, HERUBRAND), "willpower")).toBe(2 + 2);
  });

  // The Frail in the staging area takes the 2 damage of Worthy of Remembrance (the Snowbourn Scout discarded) in the combat phase and is destroyed.
  const herubrand = (effects: readonly Effect[], engaged: boolean): Table =>
    table(effects, {
      heroes: [{ code: HERUBRAND, seat: 0 }],
      allies: [{ code: SCOUT, seat: 0 }],
      hand: [{ code: WORTHY, seat: 0 }],
      playerDeck: fillers(CARD, 2),
      ...(engaged ? { engaged: [{ code: FRAIL, seat: 0 }] } : { staging: [FRAIL] }),
    });
  const destroy = (tab: Table): Run => {
    let run = combat(tab.state, tab);
    run = play(run, tab, idsOf(tab, WORTHY));
    for (let guard = 0; guard < 3 && run.state.window?.kind === "choose"; guard += 1) run = send(run, { type: "Choose", optionId: choices(run.state, tab)[0] ?? "" }, tab.ctx);
    expect(run.state.cards[idsOf(tab, FRAIL)]?.zone).toBe("encounterDiscard");
    return run;
  };

  // "Response: After an enemy in the staging area is destroyed, draw 1 card."
  lineSpec("300004:A:2", "Herubrand: after an enemy in the staging area is destroyed, draw 1 card", (effects) => {
    const tab = herubrand(effects, false);
    let run = destroy(tab);
    expect(triggers(run.state, tab)).toContain("300004:response:1");
    run = trigger(run, tab, idsOf(tab, HERUBRAND), "300004:response:1");
    expect(run.state.seats[0]?.deck).toHaveLength(2 - 1);
  });

  // An engaged enemy destroyed is not one in the staging area.
  it("300004:A:2 Herubrand: an engaged enemy destroyed does not answer", () => {
    const tab = herubrand(EFFECTS, true);
    expect(triggers(destroy(tab).state, tab)).not.toContain("300004:response:1");
  });
});

describe("Deeping Bowman (300005:A:2)", () => {
  // The Bowman and Herubrand (Attack 2) against the Frail (Defense 2, 2 hit points), engaged.
  const bowman = (effects: readonly Effect[]): Table => table(effects, { heroes: [{ code: HERUBRAND, seat: 0 }], allies: [{ code: BOWMAN, seat: 0 }], engaged: [{ code: FRAIL, seat: 0 }] });

  // "Action: Discard Deeping Bowman to choose an enemy. Until the end of the phase, that enemy does not count its Defense while determining combat
  // damage.": Herubrand's 2 Attack against the Frail's 2 Defense deals 2 instead of 0, and destroys it.
  lineSpec("300005:A:2", "Deeping Bowman: the chosen enemy does not count its Defense against an attack this phase", (effects) => {
    const tab = bowman(effects);
    const frail = idsOf(tab, FRAIL);
    let run = trigger(combat(tab.state, tab), tab, idsOf(tab, BOWMAN), "300005:action:1");
    expect(run.state.cards[idsOf(tab, BOWMAN)]?.zone).toBe("discard");
    // The Frail attacks first, undefended (1 damage on Herubrand); then the players attack.
    for (let guard = 0; guard < 12 && run.state.window?.kind !== "playerAttack"; guard += 1) run = send(run, run.state.window?.kind === "defense" ? { type: "Undefended", heroId: idsOf(tab, HERUBRAND) } : { type: "Pass" }, tab.ctx);
    run = send(run, { type: "DeclareAttackers", enemyId: frail, attackerIds: [idsOf(tab, HERUBRAND)] }, tab.ctx);
    run = passAll(run, tab.ctx, { responses: true });
    expect(run.state.cards[frail]?.zone).toBe("encounterDiscard");
  });

  // The damage an attack would deal (attackDamageAmount, The Watcher in the Water) reads the uncounted Defense as 0. The readout's
  // test is src/play/readouts/defense-uncounted.test.ts.
  it("300005:A:2 Deeping Bowman: the attack damage amount does not count the Defense", () => {
    const tab = bowman(EFFECTS);
    const [frail, herubrand] = [idsOf(tab, FRAIL), idsOf(tab, HERUBRAND)];
    const damage = (run: Run) => attackDamageAmount(run.state, { attackDamage: true }, { actor: 0, sourceId: frail, participants: [herubrand] }, tab.ctx);
    const before = combat(tab.state, tab);
    expect(damage(before)).toBe(0);
    expect(damage(trigger(before, tab, idsOf(tab, BOWMAN), "300005:action:1"))).toBe(2);
  });

  // "Until the end of the phase": the Frail's Defense counts again once the combat phase ends.
  it("300005:A:2 Deeping Bowman: the Defense counts again at the end of the phase", () => {
    const tab = bowman(EFFECTS);
    const frail = idsOf(tab, FRAIL);
    const run = trigger(combat(tab.state, tab), tab, idsOf(tab, BOWMAN), "300005:action:1");
    expect(heldAmount(run.state, frail, "defenseUncounted")).toBe(1);
    expect(heldAmount(enter(run.state, tab, "refresh").state, frail, "defenseUncounted")).toBe(0);
  });
});

describe("Deeping Defender (300009:A:2)", () => {
  // "Response: After Deeping Defender defends an attack, return the attacking enemy to the staging area and deal 1 damage to it.": the Lurker
  // (engagement cost 2) attacks, the Defender defends, and once the attack is over the Lurker goes back to the staging area with 1 damage.
  lineSpec("300009:A:2", "Deeping Defender: after it defends, the attacking enemy returns to the staging area with 1 damage", (effects) => {
    const tab = table(effects, { heroes: [{ code: HERUBRAND, seat: 0 }], allies: [{ code: DEFENDER, seat: 0 }], engaged: [{ code: LURKER, seat: 0 }] });
    const lurker = idsOf(tab, LURKER);
    let run = atDefense(tab);
    run = send(run, { type: "DeclareDefender", defenderId: idsOf(tab, DEFENDER) }, tab.ctx);
    for (let guard = 0; guard < 6 && !triggers(run.state, tab).includes("300009:response:1") && run.state.window?.kind !== "playerAttack"; guard += 1) run = send(run, { type: "Pass" }, tab.ctx);
    run = trigger(run, tab, idsOf(tab, DEFENDER), "300009:response:1");
    expect(run.state.cards[lurker]?.zone).toBe("staging");
    expect(run.state.cards[lurker]?.damage).toBe(1);
  });
});
