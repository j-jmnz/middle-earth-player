// Rules: rr.immune, rr.resources, rr.cost, faq.resource-pool-of-an-immune-hero, faq.immune-expanded (data/rules/entries.json); rulings 2.86 and 3.059 (data/rulings/index.json).
// A hero's resource pool is a separate game element from the hero, so the immunity of Beorn (131005:A:2) does not cover his resources: he pays for the
// player cards that ask for a payment (Winged Guardian 02004:A:3, Tides of Fate 12007:A:1), and a card that names a pool and does not choose the hero
// (the `poolReach` pick field: Errand-rider 05003:A:1, Parting Gifts 02052:A:1) reaches it. A card that says "choose a hero" (Knowledge of the Enemy 22139:A:1) does not. A hero that gained the icon
// pays as well (Song of Battle, Song of Wisdom). An option to pay is never free (issue 733).
import { beforeAll, describe, expect, it } from "vitest";

import { EFFECTS } from "../../effects/index.ts";
import { definePrinted } from "../../rules/core/printed.ts";
import { updateCard, type ScenarioState } from "../../rules/core/state.ts";
import { starterBase } from "../../../test/scenarios/a-shadow-of-the-past/starter-scene.ts";
import { loadPrinted } from "../../../test/harness/catalog.ts";
import { begin, idsOf, type Run, type Scene, type Table } from "../../../test/harness/scene.ts";
import { atDefense, attacking, choices, combat, passAll, playCode, playerTable, sendUnledgered, triggers } from "../../../test/harness/player-table.ts";

const BEORN = "131005";
const GIMLI = "01004";
const THALIN = "01006";
const THEODRED = "01002";
const EOWYN = "01007";
const GUARDIAN = "02004";
const TIDES = "12007";
const RIDER = "05003";
const GIFTS = "02052";
const KNOWLEDGE = "22139";
const RUMOUR = "02124";
const SONG_OF_BATTLE = "02104";
const SONG_OF_WISDOM = "02034";
const HOLD = "12140";
const LEGACY = "07011";
const HUNTERS = "17032";
const BERAVOR = "01012";
const WEAK = "weak";
// An enemy that Beorn destroys alone, printed threat 3.
const FRAIL = "frail";
// A card whose shadow effect gives the attacking enemy +1 Attack, for Tides of Fate.
const BOOST = "01089";

let base: Awaited<ReturnType<typeof starterBase>>;

beforeAll(async () => {
  const starter = await starterBase();
  const cards = new Map([...starter.cards, ...(await loadPrinted([BEORN, GIMLI, THALIN, THEODRED, EOWYN, GUARDIAN, TIDES, RIDER, GIFTS, KNOWLEDGE, RUMOUR, SONG_OF_BATTLE, SONG_OF_WISDOM, BOOST, HOLD, LEGACY, HUNTERS, BERAVOR]))]);
  cards.set(WEAK, definePrinted({ code: WEAK, name: "Weak", type: "enemy", threat: 1, engagementCost: 40, attack: 1, defense: 0, health: 9 }));
  cards.set(FRAIL, definePrinted({ code: FRAIL, name: "Frail", type: "enemy", threat: 3, engagementCost: 40, attack: 1, defense: 0, health: 1 }));
  base = { ...starter, cards };
});

// The table with each hero's pool set: a hero that is not named holds none.
function pools(scene: Scene, held: Readonly<Record<string, number>>): Table {
  const tab = playerTable(base, EFFECTS, scene, 0);
  const codes = (scene.heroes ?? []).map((entry) => entry.code);
  return { ...tab, state: codes.reduce((state, code) => updateCard(state, idsOf(tab, code), { resources: held[code] ?? 0 }), tab.state) };
}

const pool = (run: Run, tab: Table, code: string): number => run.state.cards[idsOf(tab, code)]?.resources ?? 0;
const choose = (run: Run, tab: Table, optionId: string): Run => sendUnledgered(run, { type: "Choose", optionId }, tab.ctx);
const own = (...codes: string[]) => codes.map((code) => ({ code, seat: 0 }));

describe("Winged Guardian (02004:A:3) and the hero that pays", () => {
  const defended = (heroes: readonly string[], held: Readonly<Record<string, number>>, attached: Scene["attached"] = []): { tab: Table; run: Run } => {
    const tab = pools({ heroes: own(...heroes), allies: own(GUARDIAN), engaged: own(WEAK), attached }, held);
    return { tab, run: sendUnledgered(atDefense(tab), { type: "DeclareDefender", defenderId: idsOf(tab, GUARDIAN) }, tab.ctx) };
  };

  it("spends Beorn's resource when he is the only one with a Tactics resource", () => {
    const { tab, run } = defended([BEORN, GIMLI, THALIN], { [BEORN]: 1 });
    expect(choices(run.state, tab)).toEqual(["pay", "discard"]);
    const paid = choose(run, tab, "pay");
    expect(pool(paid, tab, BEORN)).toBe(0);
    expect(paid.state.cards[idsOf(tab, GUARDIAN)]?.zone).toBe("play");
  });

  it("offers Beorn beside Gimli when both can pay", () => {
    const { tab, run } = defended([BEORN, GIMLI], { [BEORN]: 1, [GIMLI]: 1 });
    const asked = choose(run, tab, "pay");
    expect([...choices(asked.state, tab)].sort()).toEqual([idsOf(tab, BEORN), idsOf(tab, GIMLI)].sort());
    const paid = choose(asked, tab, idsOf(tab, BEORN));
    expect([pool(paid, tab, BEORN), pool(paid, tab, GIMLI)]).toEqual([0, 1]);
  });

  it("offers no payment when no hero holds a Tactics resource", () => {
    const { tab, run } = defended([BEORN, EOWYN], { [EOWYN]: 3 });
    expect(choices(run.state, tab)).not.toContain("pay");
  });

  it("spends the resource of a hero that gained the Tactics icon", () => {
    const { tab, run } = defended([EOWYN], { [EOWYN]: 1 }, [{ code: SONG_OF_BATTLE, host: EOWYN }]);
    expect(pool(choose(run, tab, "pay"), tab, EOWYN)).toBe(0);
  });
});

describe("cards that name a resource pool", () => {
  // Ruling 3.059: "Beorn's immunity to player card effects does not extend to his resource pool."
  it("Errand-rider (05003:A:1) moves a resource from Beorn's pool, and to it (ruling 3.059)", () => {
    const from = pools({ heroes: own(BEORN, EOWYN), allies: own(RIDER) }, { [BEORN]: 1 });
    expect(triggers(from.state, from)).toContain("05003:action:1");
    const rode = (tab: Table): Run => {
      let run = sendUnledgered(begin(tab.state), { type: "Trigger", cardId: idsOf(tab, RIDER), effectId: "05003:action:1" }, tab.ctx);
      for (let guard = 0; guard < 2 && run.state.window?.kind === "choose"; guard += 1) run = choose(run, tab, choices(run.state, tab)[0] ?? "");
      return run;
    };
    const moved = rode(from);
    expect([pool(moved, from, BEORN), pool(moved, from, EOWYN)]).toEqual([0, 1]);
    const to = pools({ heroes: own(BEORN, EOWYN), allies: own(RIDER) }, { [EOWYN]: 1 });
    const given = rode(to);
    expect([pool(given, to, BEORN), pool(given, to, EOWYN)]).toEqual([1, 0]);
  });

  it("Parting Gifts (02052:A:1) moves resources from a Leadership hero to Beorn", () => {
    const tab = pools({ heroes: own(BEORN, THEODRED), hand: own(GIFTS) }, { [THEODRED]: 3 });
    let run = playCode(tab, GIFTS);
    for (let guard = 0; guard < 3 && run.state.window?.kind === "choose"; guard += 1) run = choose(run, tab, choices(run.state, tab)[0] ?? "");
    expect(pool(run, tab, BEORN)).toBeGreaterThan(0);
    expect(pool(run, tab, THEODRED)).toBe(0);
  });

  it("Legacy of Númenor (07011:A:2) adds a resource to each hero's pool, Beorn's too", () => {
    const tab = pools({ seats: 2, heroes: [...own(BEORN, THEODRED), { code: EOWYN, seat: 1 }], hand: own(LEGACY) }, {});
    const run = playCode(tab, LEGACY);
    expect([BEORN, EOWYN, THEODRED].map((code) => pool(run, tab, code))).toEqual([1, 1, 1]);
  });

  // Ruling 2.86: "Can I use Proud Hunters to add resources to Beorn's resource pool even though he is immune to player card effects? Yes."
  it("Proud Hunters (17032:A:2) adds the enemy's printed threat to Beorn's pool (ruling 2.86)", () => {
    const tab = pools({ heroes: own(BEORN, GIMLI, BERAVOR), hand: own(HUNTERS), engaged: own(FRAIL) }, {});
    const killed = sendUnledgered(begin(attacking(tab.state)), { type: "DeclareAttackers", enemyId: idsOf(tab, FRAIL), attackerIds: [idsOf(tab, BEORN)] }, tab.ctx);
    const run = sendUnledgered(killed, { type: "Trigger", cardId: idsOf(tab, HUNTERS), effectId: "17032:response:1", payments: [] }, tab.ctx);
    expect(pool(run, tab, BEORN)).toBe(3);
  });

  it("Knowledge of the Enemy (22139:A:1) says \"choose a hero\", so Beorn is not offered", () => {
    const tab = pools({ heroes: own(BEORN, THEODRED), hand: own(KNOWLEDGE), engaged: own(WEAK) }, { [THEODRED]: 3 });
    const run = playCode(tab, KNOWLEDGE);
    // Théodred is the only hero it can choose, so nobody is asked.
    expect(run.state.window?.kind).not.toBe("choose");
    expect(pool(run, tab, BEORN)).toBe(0);
  });
});

describe("the other payments a gained icon makes", () => {
  it("Rumour from the Earth (02124:A:1) offers the return to a hero with Song of Wisdom", () => {
    const tab = pools({ heroes: own(EOWYN), hand: own(RUMOUR), attached: [{ code: SONG_OF_WISDOM, host: EOWYN }] }, { [EOWYN]: 1 });
    const run = playCode(tab, RUMOUR);
    expect(choices(run.state, tab)).toContain("return");
    const kept = choose(run, tab, "return");
    expect(pool(kept, tab, EOWYN)).toBe(0);
    expect(kept.state.cards[idsOf(tab, RUMOUR)]?.zone).toBe("hand");
  });
});

describe("Tides of Fate (12007:A:1)", () => {
  it("is paid from the pools of Beorn and Gimli together, 1 each", () => {
    const tab = pools({ heroes: own(BEORN, GIMLI, EOWYN), hand: own(TIDES), engaged: own(WEAK), deck: [BOOST, BOOST] }, { [BEORN]: 1, [GIMLI]: 1, [EOWYN]: 1 });
    const hit = passAll(sendUnledgered(atDefense(tab), { type: "DeclareDefender", defenderId: idsOf(tab, EOWYN) }, tab.ctx), tab.ctx);
    expect(triggers(hit.state, tab)).toContain("12007:response:1");
    const played = sendUnledgered(hit, { type: "Trigger", cardId: idsOf(tab, TIDES), effectId: "12007:response:1", payments: [] }, tab.ctx);
    const readied = choose(played, tab, "ready");
    expect([pool(readied, tab, BEORN), pool(readied, tab, GIMLI)]).toEqual([0, 0]);
    expect(readied.state.cards[idsOf(tab, EOWYN)]?.exhausted).toBe(false);
    // "+3 Attack for its next attack this phase": Éowyn's first attack has the bonus, a second one in the phase has not.
    const strikes = (state: ScenarioState) => sendUnledgered(begin(attacking(state)), { type: "DeclareAttackers", enemyId: idsOf(tab, WEAK), attackerIds: [idsOf(tab, EOWYN)] }, tab.ctx).state;
    const once = strikes(readied.state);
    const first = (once.cards[idsOf(tab, WEAK)]?.damage ?? 0) - (readied.state.cards[idsOf(tab, WEAK)]?.damage ?? 0);
    const again = strikes(updateCard({ ...once, declaredAttacks: [] }, idsOf(tab, EOWYN), { exhausted: false }));
    const second = (again.cards[idsOf(tab, WEAK)]?.damage ?? 0) - (once.cards[idsOf(tab, WEAK)]?.damage ?? 0);
    expect([first, second]).toEqual([4, 1]);
  });
});

describe("Hold the Line (12140:A:1)", () => {
  // Hold the Line is a Leadership event, so Théodred is in play for it. Éowyn defends alone against the Weak and takes no damage. `apart` gives each player a staging area of their own before the attack ends.
  function held(heroes: Scene["heroes"], resources: Readonly<Record<string, number>>, options: { attached?: Scene["attached"]; apart?: boolean } = {}): { tab: Table; run: Run } {
    const tab = pools({ seats: heroes?.some((entry) => entry.seat === 1) ? 2 : 1, heroes: heroes ?? [], hand: own(HOLD), engaged: own(WEAK), attached: options.attached ?? [] }, resources);
    const attacked = passAll(combat(tab.state, tab), tab.ctx);
    expect(triggers(attacked.state, tab)).toContain("12140:response:1");
    const played = sendUnledgered(attacked, { type: "Trigger", cardId: idsOf(tab, HOLD), effectId: "12140:response:1", payments: [] }, tab.ctx);
    const defended = choose(played, tab, idsOf(tab, EOWYN));
    const ready = options.apart ? { ...defended, state: { ...defended.state, separate: true as const } } : defended;
    return { tab, run: passAll(choose(ready, tab, "done"), tab.ctx) };
  }

  it("readies the defender for 2 of Beorn's resources", () => {
    const { tab, run } = held(own(EOWYN, THEODRED, BEORN), { [BEORN]: 2 });
    expect(choices(run.state, tab)).toEqual(["ready", "decline"]);
    const paid = choose(run, tab, "ready");
    expect(pool(paid, tab, BEORN)).toBe(0);
    expect(paid.state.cards[idsOf(tab, EOWYN)]?.exhausted).toBe(false);
  });

  it("takes the resources of a hero that gained the Tactics icon", () => {
    const { tab, run } = held(own(EOWYN, THEODRED), { [THEODRED]: 2 }, { attached: [{ code: SONG_OF_BATTLE, host: THEODRED }] });
    const paid = choose(run, tab, "ready");
    expect(pool(paid, tab, THEODRED)).toBe(0);
    expect(paid.state.cards[idsOf(tab, EOWYN)]?.exhausted).toBe(false);
  });

  it("counts the other player's resources only while the players share a staging area", () => {
    const heroes = [...own(EOWYN, THEODRED), { code: GIMLI, seat: 1 }];
    const together = held(heroes, { [GIMLI]: 2 });
    expect(pool(choose(together.run, together.tab, "ready"), together.tab, GIMLI)).toBe(0);
    const apart = held(heroes, { [GIMLI]: 2 }, { apart: true });
    expect(choices(apart.run.state, apart.tab)).not.toContain("ready");
    expect(apart.run.state.cards[idsOf(apart.tab, EOWYN)]?.exhausted).toBe(true);
    expect(pool(apart.run, apart.tab, GIMLI)).toBe(2);
  });
});
