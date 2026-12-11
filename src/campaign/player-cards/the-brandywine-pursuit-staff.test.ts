// Rules: rr.action, rr.response, rr.attachment-cards, rr.staging-area, rr.damage, rr.cost (data/rules/entries.json).
// Púkel-man, Chieftain's Staff and Ghân-buri-Ghân of The Brandywine Pursuit (310074, 310082, 310083; A Long-extended Party, fan-made: docs/brief.md, Fan-made content), each printed line tested from the words on the card (data/printed/player-cards.json). The table kit is test/player-cards/tbp-kit.ts.
import { describe, expect, it } from "vitest";

import { EFFECTS } from "../../effects/index.ts";

import { lineSpec } from "../../../test/harness/line-spec.ts";
import { attach, enter, hosts, play, stat, triggers } from "../../../test/harness/player-table.ts";
import { type Run, type Table, begin, idsOf, send } from "../../../test/harness/scene.ts";
import { FOE, TOUGH, GHAN, LEADER, LOC3, LOC4, LORE_ATT, LORE_CARD, PUKEL, STAFF, WOSE, table } from "../../../test/player-cards/tbp-kit.ts";
import { syncConstants } from "../../rules/interpret/constants.ts";
import type { Effect } from "../../catalog/boundary.ts";

describe("Púkel-man (310082:A:1)", () => {
  // "Attach to a location or enemy. Attached card gets +1 Threat.": the hosts are the staged location and enemy, not a hero; the attached card has 1 more Threat.
  lineSpec("310082:A:1", "Púkel-man: attaches to a location or enemy, which gets +1 Threat", (effects) => {
    const tab = table(effects, { heroes: [{ code: WOSE, seat: 0 }], staging: [FOE, LOC3], hand: [{ code: PUKEL, seat: 0 }] });
    expect(hosts(tab, idsOf(tab, PUKEL))).toEqual([idsOf(tab, FOE), idsOf(tab, LOC3)].sort());
    const loc = idsOf(tab, LOC3);
    const run = play(begin(tab.state), tab, idsOf(tab, PUKEL), loc);
    expect(stat(syncConstants(run.state, tab.ctx), tab, loc, "threat")).toBe(3 + 1);
  });
});

describe("Púkel-man (310082:A:2)", () => {
  // "Response: At the end of the round, place 1 progress on attached location or deal 1 damage to attached enemy.":
  const ended = (effects: Parameters<typeof table>[0], host: string) => {
    const tab0 = table(effects, { heroes: [{ code: WOSE, seat: 0 }], staging: [FOE, LOC3], allies: [{ code: PUKEL, seat: 0 }] });
    const target = idsOf(tab0, host);
    const tab = attach(tab0, [[idsOf(tab0, PUKEL), target]]);
    const run = enter(tab.state, tab, "endRound");
    return { tab, run, target };
  };
  lineSpec("310082:A:2", "Púkel-man: at the end of the round places 1 progress on the attached location", (effects) => {
    const { tab, run, target } = ended(effects, LOC3);
    expect(triggers(run.state, tab)).toContain("310082:response:1");
    const used = send(run, { type: "Trigger", cardId: idsOf(tab, PUKEL), effectId: "310082:response:1" }, tab.ctx);
    expect(used.state.cards[target]?.progress).toBe(1);
  });

  lineSpec("310082:A:2", "Púkel-man: at the end of the round deals 1 damage to the attached enemy", (effects) => {
    const { tab, run, target } = ended(effects, FOE);
    const used = send(run, { type: "Trigger", cardId: idsOf(tab, PUKEL), effectId: "310082:response:1" }, tab.ctx);
    expect(used.state.cards[target]?.damage).toBe(1);
  });
});

describe("Chieftain's Staff (310083:A:2)", () => {
  // "While the active location has at least 4 Threat, Wose characters you control get +1 Willpower.": the Wose hero has the bonus under Threat 4 and not under Threat 3; the Leader never has it.
  lineSpec("310083:A:2", "Chieftain's Staff: Wose characters get +1 Willpower while the active location has at least 4 Threat", (effects) => {
    const scene = (active: string): Table => table(effects, { heroes: [{ code: WOSE, seat: 0 }, { code: LEADER, seat: 0 }], attached: [{ code: STAFF, host: WOSE }], active });
    const high = scene(LOC4);
    const low = scene(LOC3);
    expect(stat(high.state, high, idsOf(high, WOSE), "willpower")).toBe(stat(low.state, low, idsOf(low, WOSE), "willpower") + 1);
    expect(stat(high.state, high, idsOf(high, LEADER), "willpower")).toBe(stat(low.state, low, idsOf(low, LEADER), "willpower"));
  });
});

describe("Chieftain's Staff (310083:A:3), the active location", () => {
  // "any 1 location in the staging area": the active location is not one, so with it alone the Action is not offered.
  it("310083:A:3 Chieftain's Staff: the active location is no target", () => {
    const effects = EFFECTS;
    const tab = table(effects, { heroes: [{ code: WOSE, seat: 0 }], attached: [{ code: STAFF, host: WOSE }], active: LOC3 });
    expect(triggers(begin(tab.state).state, tab)).not.toContain("310083:action:1");
  });
});

describe("Chieftain's Staff (310083:A:3)", () => {
  // "Planning Action: Exhaust Chieftain's Staff and place 1 threat token on any 1 location in the staging area to reduce the cost of the next lore card you play this phase by 1.":
  // the Staff exhausts, the staged location has +1 Threat, and the next lore card (cost 2) is paid for with 1 resource.
  lineSpec("310083:A:3", "Chieftain's Staff: exhausts to place a threat token on a staged location and reduce the next lore card by 1", (effects) => {
    const tab = table(effects, { heroes: [{ code: WOSE, seat: 0 }], attached: [{ code: STAFF, host: WOSE }], staging: [LOC3], hand: [{ code: LORE_CARD, seat: 0 }] });
    const staff = idsOf(tab, STAFF);
    expect(triggers(begin(tab.state).state, tab)).toContain("310083:action:1");
    const used = send(begin(tab.state), { type: "Trigger", cardId: staff, effectId: "310083:action:1" }, tab.ctx);
    expect(used.state.cards[staff]?.exhausted).toBe(true);
    expect(stat(syncConstants(used.state, tab.ctx), tab, idsOf(tab, LOC3), "threat")).toBe(3 + 1);
    const pool = (run: Run) => run.state.cards[idsOf(tab, WOSE)]?.resources ?? 0;
    const paid = play(used, tab, idsOf(tab, LORE_CARD));
    expect(pool(used) - pool(paid)).toBe(1);
  });
});

describe("Ghân-buri-Ghân (310074:A:1): a second use in the round is not offered", () => {
  // "Planning Action: Search the top 10 cards of the encounter deck for a location, reveal it, and shuffle the encounter deck. Then, search the top 10 cards of your deck for a lore attachment, play it for no cost, and shuffle your deck. (Limit once per round.)"
  lineSpec("310074:A:1", "Ghân-buri-Ghân: searches the encounter deck for a location, and the player deck for a lore attachment played for no cost", (effects) => {
    const tab = table(effects, { heroes: [{ code: GHAN, seat: 0 }], deck: [FOE, LOC3, FOE], playerDeck: [{ code: LORE_CARD, seat: 0 }, { code: LORE_ATT, seat: 0 }] });
    const ghan = idsOf(tab, GHAN);
    const before = tab.state.cards[ghan]?.resources ?? 0;
    const run = send(begin(tab.state), { type: "Trigger", cardId: ghan, effectId: "310074:action:1" }, tab.ctx);
    // The location from the top 10 is revealed into the staging area; the deck still holds the two enemies.
    expect(run.state.cards[idsOf(tab, LOC3)]?.zone).toBe("staging");
    expect(run.state.encounterDeck).toHaveLength(2);
    // The lore attachment is in play on the hero at no cost; the lore ally stays in the deck.
    expect(run.state.cards[idsOf(tab, LORE_ATT)]?.host).toBe(ghan);
    expect(run.state.cards[idsOf(tab, LORE_CARD)]?.zone).toBe("deck");
    expect(run.state.cards[ghan]?.resources ?? 0).toBe(before);
  });

  // "(Limit once per round.)" and "Planning Action": the Action is offered in the Planning phase once, and not in the Quest phase.
  lineSpec("310074:A:1", "Ghân-buri-Ghân: once per round, in the planning phase", (effects) => {
    const tab = table(effects, { heroes: [{ code: GHAN, seat: 0 }], deck: [LOC3], playerDeck: [{ code: LORE_ATT, seat: 0 }] });
    expect(triggers(begin(tab.state).state, tab)).toContain("310074:action:1");
    const used = send(begin(tab.state), { type: "Trigger", cardId: idsOf(tab, GHAN), effectId: "310074:action:1" }, tab.ctx);
    expect(triggers(used.state, tab)).not.toContain("310074:action:1");
    expect(triggers(enter(tab.state, tab, "questCommit").state, tab)).not.toContain("310074:action:1");
  });

  // "Then" (rr.then): the search of the encounter deck found no location, so it did not resolve in full and the search of the player's deck is not attempted: the lore attachment stays in the deck.
  lineSpec("310074:A:1", "Ghân-buri-Ghân: the second search does not run when the first finds no location", (effects) => {
    const near = table(effects, { heroes: [{ code: GHAN, seat: 0 }], deck: [FOE], playerDeck: [{ code: LORE_ATT, seat: 0 }] });
    const run = send(begin(near.state), { type: "Trigger", cardId: idsOf(near, GHAN), effectId: "310074:action:1" }, near.ctx);
    expect(run.state.cards[idsOf(near, LORE_ATT)]?.zone).toBe("deck");
  });

  // "the top 10 cards of your deck": with a location found, a lore attachment 11th in the deck is out of reach.
  lineSpec("310074:A:1", "Ghân-buri-Ghân: the second search reaches only the top 10 cards", (effects) => {
    const far = table(effects, { heroes: [{ code: GHAN, seat: 0 }], deck: [LOC3], playerDeck: [...Array.from({ length: 10 }, () => ({ code: LORE_CARD, seat: 0 })), { code: LORE_ATT, seat: 0 }] });
    const none = send(begin(far.state), { type: "Trigger", cardId: idsOf(far, GHAN), effectId: "310074:action:1" }, far.ctx);
    expect(none.state.cards[idsOf(far, LOC3)]?.zone).toBe("staging");
    expect(none.state.cards[idsOf(far, LORE_ATT)]?.zone).toBe("deck");
  });
  // A search that finds no card still looks at the encounter deck (901506:A:1, families/encounter/looked.ts): a card that hears `lookedAtEncounterDeck` is queued, as it is when the search finds one.
  lineSpec("310074:A:1", "Ghân-buri-Ghân: a search that finds no location is heard by a card that answers a look at the encounter deck", (effects) => {
    const listener: Effect = { id: "foe:forced:1", cardCode: FOE, lines: ["foe:A:1"], timing: "forced", trigger: "lookedAtEncounterDeck", instructions: [{ verb: "ModifyStat", stat: "threat", amount: 3, until: "endOfRound", target: "self" }] };
    const near = table([...effects, listener], { heroes: [{ code: GHAN, seat: 0 }], staging: [FOE], deck: [TOUGH], playerDeck: [{ code: LORE_ATT, seat: 0 }] });
    const foe = idsOf(near, FOE);
    const before = stat(syncConstants(near.state, near.ctx), near, foe, "threat");
    const run = send(begin(near.state), { type: "Trigger", cardId: idsOf(near, GHAN), effectId: "310074:action:1" }, near.ctx);
    expect(run.state.cards[idsOf(near, LORE_ATT)]?.zone).toBe("deck");
    expect(stat(syncConstants(run.state, near.ctx), near, foe, "threat")).toBe(before + 3);
  });
});
