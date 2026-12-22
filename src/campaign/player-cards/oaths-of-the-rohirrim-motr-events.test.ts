// Rules: rr.response, rr.action, rr.cost, rr.limits, rr.attachment-cards, rr.discard-pile-and-victory-display, rr.search, rr.deckbuilding (data/rules/entries.json).
// Birna (305150), Descendants of Beorn (305151), Beorn's Welcome (305152), Subdued (305153) and Without My Hat (305154) of Mustering of the Rohirrim (A Long-extended Party, fan-made: docs/brief.md,
// Mustering of the Rohirrim player card readings), written from their printed lines (data/printed/player-cards.json). The table kit is test/player-cards/motr-kit.ts.
import { describe, expect, it } from "vitest";

import { EFFECTS } from "../../effects/index.ts";
import { ruleCause } from "../../rules/core/cause.ts";
import { placeDamage } from "../../rules/core/keywords.ts";
import { updateCard } from "../../rules/core/state.ts";
import { moveCard } from "../../rules/core/zones.ts";
import { recordSetupDecks } from "../../rules/families/eorl/muster/collection.ts";
import { syncConstants } from "../../rules/interpret/constants.ts";
import { lineSpec } from "../../../test/harness/line-spec.ts";
import { accepted, begin, idsOf, type Run, type Table } from "../../../test/harness/scene.ts";
import { BEORN, BEORN2, BIRNA, BOON, CUB, DESCENDANTS, ELDERBEAR, FOE, HAT, HEALER, OGRE, PAL, SAGE, SCOUT, SIGNPOST, SPEND, SUBDUED, TRINKET, WARRIOR, WELCOME, offeredLater, table, used } from "../../../test/player-cards/motr-kit.ts";
import { atDefense, attach, chooseIfAsked, choices, destroyed, discarded, enter, hosts, play, playRefusal, sendUnledgered, stat, triggers } from "../../../test/harness/player-table.ts";

// The ally takes 9 damage and is destroyed; the Response to its leaving play is open.
const destroyedAlly = (tab: Table, id: string): Run => destroyed(tab.state, tab, id);

describe("Birna (305150:A:1)", () => {
  const scene = (effects: typeof EFFECTS, extra: object = {}) => {
    const tab = table(effects, { heroes: [{ code: BEORN, seat: 0 }, { code: SAGE, seat: 0 }], allies: [{ code: BIRNA, seat: 0 }], ...extra }, 6);
    return tab;
  };
  const withCub = (effects: typeof EFFECTS) => discarded(scene(effects), [[CUB, 0]]);
  const act = (tab: Table, run: Run = begin(tab.state)): Run => used(run, tab, idsOf(tab, BIRNA), "305150:action:1", [{ heroId: idsOf(tab, BEORN), amount: 1 }]);

  // "Action: Exhaust Birna and spend 1 Tactics resource to put a Beorning ally from your discard pile into play. At the end of the phase, if that ally is still in play or in your discard pile, shuffle it into your deck.":
  // the Cub enters play, Birna is exhausted, 1 resource is spent, and the Cub goes back into the deck when the phase ends.
  lineSpec("305150:A:1", "Birna: exhaust and spend a Tactics resource to put a Beorning ally from the discard pile into play, shuffled back at the end of the phase", (effects) => {
    const { tab, ids } = withCub(effects);
    const [cub = ""] = ids;
    const before = tab.state.cards[idsOf(tab, BEORN)]?.resources ?? 0;
    let run = act(tab);
    expect(run.state.cards[cub]?.zone).toBe("play");
    expect(run.state.cards[idsOf(tab, BIRNA)]?.exhausted).toBe(true);
    expect(run.state.cards[idsOf(tab, BEORN)]?.resources).toBe(before - 1);
    run = enter(run.state, tab, "questCommit");
    expect(run.state.cards[cub]?.zone).toBe("deck");
  });

  // The ally was destroyed meanwhile: it lies in the discard pile and is shuffled in all the same; one that left for the hand is no longer "in play or in the discard pile".
  it("305150:A:1 Birna: an ally that is destroyed first is shuffled in from the discard pile", () => {
    const { tab, ids } = withCub(EFFECTS);
    const [cub = ""] = ids;
    let run = act(tab);
    run = begin(placeDamage(run.state, cub, 9, tab.ctx.cards, [], "framework", ruleCause("rr.damage")));
    expect(run.state.cards[cub]?.zone).toBe("discard");
    run = enter(run.state, tab, "questCommit");
    expect(run.state.cards[cub]?.zone).toBe("deck");
    const away = act(tab);
    const moved = enter(moveCard(away.state, cub, { zone: "hand", seat: 0 }), tab, "questCommit");
    expect(moved.state.cards[cub]?.zone).toBe("hand");
  });

  it("305150:A:1 Birna: not offered without a Beorning ally in the discard pile, a free Tactics resource, or a ready Birna", () => {
    const none = discarded(scene(EFFECTS), [[SCOUT, 0]]).tab;
    expect(triggers(begin(none.state).state, none)).not.toContain("305150:action:1");
    const { tab } = withCub(EFFECTS);
    expect(triggers(begin(tab.state).state, tab)).toContain("305150:action:1");
    const tired = { ...tab, state: updateCard(tab.state, idsOf(tab, BIRNA), { exhausted: true }) };
    expect(triggers(tired.state, tired)).not.toContain("305150:action:1");
    const dry = { ...tab, state: updateCard(tab.state, idsOf(tab, BEORN), { resources: 0 }) };
    expect(triggers(dry.state, dry)).not.toContain("305150:action:1");
  });

  // A unique ally with a copy in play is no legal choice (rr.unique-cards).
  it("305150:A:1 Birna: a unique ally already in play is not chosen", () => {
    const tab = discarded(scene(EFFECTS, { allies: [{ code: BIRNA, seat: 0 }, { code: ELDERBEAR, seat: 0 }] }), [[ELDERBEAR, 0]]).tab;
    expect(triggers(begin(tab.state).state, tab)).not.toContain("305150:action:1");
  });
});

describe("Descendants of Beorn (305151:A:1)", () => {
  const scene = (effects: typeof EFFECTS, extra: object = {}) => table(effects, { heroes: [{ code: BEORN, seat: 0 }, { code: BEORN2, seat: 0 }], allies: [{ code: CUB, seat: 0 }, { code: ELDERBEAR, seat: 0 }, { code: SCOUT, seat: 0 }], hand: [{ code: DESCENDANTS, seat: 0 }], ...extra }, 0);

  // "Response: When a Beorning ally you control leaves play, add 1 resource to a Beorning hero's pool for each damage token that was on that ally (up to that ally's printed hit points).": the Cub (3 hit points) destroyed holds 9 damage and gives 3.
  lineSpec("305151:A:1", "Descendants of Beorn: 1 resource per damage token on the Beorning ally, up to its printed hit points", (effects) => {
    const tab = scene(effects);
    const [cub, beorn, beorn2] = [idsOf(tab, CUB), idsOf(tab, BEORN), idsOf(tab, BEORN2)];
    const run = destroyedAlly(tab, cub);
    expect(triggers(run.state, tab)).toContain("305151:response:1");
    const done = chooseIfAsked(used(run, tab, idsOf(tab, DESCENDANTS), "305151:response:1"), tab, beorn);
    expect(done.state.cards[beorn]?.resources).toBe(3);
    expect(done.state.cards[beorn2]?.resources).toBe(0);
    // The Elder Bear has 4 printed hit points.
    const elder = chooseIfAsked(used(destroyedAlly(tab, idsOf(tab, ELDERBEAR)), tab, idsOf(tab, DESCENDANTS), "305151:response:1"), tab, beorn2);
    expect(elder.state.cards[beorn2]?.resources).toBe(4);
  });

  it("305151:A:1 Descendants of Beorn: not heard for a non-Beorning ally, another player's ally, or with no Beorning hero", () => {
    const tab = scene(EFFECTS);
    expect(triggers(destroyedAlly(tab, idsOf(tab, SCOUT)).state, tab)).not.toContain("305151:response:1");
    const alone = table(EFFECTS, { seats: 2, heroes: [{ code: BEORN, seat: 0 }, { code: PAL, seat: 1 }], allies: [{ code: CUB, seat: 1 }], hand: [{ code: DESCENDANTS, seat: 0 }] }, 0);
    expect(triggers(destroyedAlly(alone, idsOf(alone, CUB)).state, alone)).not.toContain("305151:response:1");
    const noBear = table(EFFECTS, { heroes: [{ code: WARRIOR, seat: 0 }], allies: [{ code: CUB, seat: 0 }], hand: [{ code: DESCENDANTS, seat: 0 }] }, 0);
    expect(triggers(destroyedAlly(noBear, idsOf(noBear, CUB)).state, noBear)).not.toContain("305151:response:1");
  });

  // alep.faq-305151: an ally with 3 damage that takes 1 more and is destroyed gives 4: the total damage on it when it leaves play, not the last damage.
  it("305151:A:1 alep.faq-305151: Descendants of Beorn counts all the damage on the ally, the earlier damage too", () => {
    const tab = scene(EFFECTS);
    const elder = idsOf(tab, ELDERBEAR);
    const hurt = { ...tab, state: updateCard(tab.state, elder, { damage: 3 }) };
    const hit = sendUnledgered(begin(placeDamage(hurt.state, elder, 1, hurt.ctx.cards, [], "framework", ruleCause("rr.damage"))), { type: "Pass" }, hurt.ctx);
    const run = used(hit, hurt, idsOf(hurt, DESCENDANTS), "305151:response:1");
    expect(chooseIfAsked(run, hurt, idsOf(hurt, BEORN)).state.cards[idsOf(hurt, BEORN)]?.resources).toBe(4);
  });

  // "a Beorning hero's pool": any player's Beorning hero is a choice.
  it("305151:A:1 Descendants of Beorn: a Beorning hero of another player may take the resources", () => {
    const tab = table(EFFECTS, { seats: 2, heroes: [{ code: WARRIOR, seat: 0 }, { code: BEORN, seat: 1 }], allies: [{ code: CUB, seat: 0 }], hand: [{ code: DESCENDANTS, seat: 0 }] }, 0);
    const hit = destroyedAlly(tab, idsOf(tab, CUB));
    const done = used(hit, tab, idsOf(tab, DESCENDANTS), "305151:response:1");
    expect(done.state.cards[idsOf(tab, BEORN)]?.resources).toBe(3);
  });
});

describe("Beorn's Welcome (305152:A:1, A:2)", () => {
  const scene = (effects: typeof EFFECTS, extra: object = {}) => table(effects, { heroes: [{ code: BEORN, seat: 0 }, { code: SAGE, seat: 0 }], hand: [{ code: WELCOME, seat: 0 }], ...extra }, 6);

  // "Play only if you control a Beorning hero. Attach to a hero. Limit 1 per hero.": refused with no Beorning hero; with one, any hero is a host, once each.
  lineSpec("305152:A:1", "Beorn's Welcome: played only with a Beorning hero, on a hero, a second one has no host on the same hero", (effects) => {
    const plain = table(effects, { heroes: [{ code: WARRIOR, seat: 0 }], hand: [{ code: WELCOME, seat: 0 }] }, 6);
    expect(playRefusal(plain.state, plain, WELCOME)).not.toBeNull();
    const tab = scene(effects, { hand: [{ code: WELCOME, seat: 0 }, { code: WELCOME, seat: 0 }], allies: [{ code: CUB, seat: 0 }] });
    const [first = "", second = ""] = tab.ids[WELCOME] ?? [];
    expect(hosts(tab, first)).toEqual([idsOf(tab, BEORN), idsOf(tab, SAGE)].sort());
    const run = play(begin(tab.state), tab, first, idsOf(tab, SAGE));
    expect(run.state.cards[first]?.host).toBe(idsOf(tab, SAGE));
    expect(hosts(tab, second, run.state)).toEqual([idsOf(tab, BEORN)]);
  });

  it("305152:A:1 Beorn's Welcome: a second one has no host on a hero that has one", () => {
    const tab = scene(EFFECTS, { hand: [{ code: WELCOME, seat: 0 }, { code: WELCOME, seat: 0 }] });
    const [first = "", second = ""] = tab.ids[WELCOME] ?? [];
    const run = play(begin(tab.state), tab, first, idsOf(tab, BEORN));
    expect(hosts(tab, second, run.state)).toEqual([idsOf(tab, SAGE)]);
  });

  // "Response: After you spend any resources from attached hero's pool for a purpose other than paying to play a card, exhaust Beorn's Welcome to add 1 resource to attached hero's pool.":
  // the Spender's cost is paid from Beorn's pool; the Welcome on Beorn is heard, exhausts and gives Beorn 1 back.
  const spending = (effects: typeof EFFECTS, host: string) => {
    const base = scene(effects, { allies: [{ code: WELCOME, seat: 0 }, { code: SPEND, seat: 0 }], hand: [] });
    return attach({ ...base, state: updateCard(base.state, idsOf(base, SPEND), { exhausted: true }) }, [[idsOf(base, WELCOME), idsOf(base, host)]]);
  };
  const spend = (tab: Table): Run => used(begin(tab.state), tab, idsOf(tab, SPEND), "spend:action:1", [{ heroId: idsOf(tab, BEORN), amount: 1 }]);
  lineSpec("305152:A:2", "Beorn's Welcome: after a spend from the host's pool that is no card play, exhaust it to add 1 resource to the host", (effects) => {
    const tab = spending(effects, BEORN);
    const beorn = idsOf(tab, BEORN);
    let run = spend(tab);
    expect(run.state.cards[beorn]?.resources).toBe(5);
    expect(triggers(run.state, tab)).toContain("305152:response:1");
    run = used(run, tab, idsOf(tab, WELCOME), "305152:response:1");
    expect(run.state.cards[beorn]?.resources).toBe(6);
    expect(run.state.cards[idsOf(tab, WELCOME)]?.exhausted).toBe(true);
  });

  it("305152:A:2 Beorn's Welcome: not heard for a spend from another hero's pool, for the play of a card, or while exhausted", () => {
    const other = spending(EFFECTS, SAGE);
    expect(offeredLater(spend(other), other).offered).not.toContain("305152:response:1");
    const cardPlay = scene(EFFECTS, { hand: [{ code: CUB, seat: 0 }], allies: [{ code: WELCOME, seat: 0 }] });
    const hosted = attach(cardPlay, [[idsOf(cardPlay, WELCOME), idsOf(cardPlay, BEORN)]]);
    expect(offeredLater(play(begin(hosted.state), hosted, idsOf(hosted, CUB)), hosted).offered).not.toContain("305152:response:1");
    const tired = spending(EFFECTS, BEORN);
    const worn = { ...tired, state: updateCard(tired.state, idsOf(tired, WELCOME), { exhausted: true }) };
    expect(triggers(spend(worn).state, worn)).not.toContain("305152:response:1");
  });
});

// Livery of the Tower (145011:A:2) spends resources from its host's pool through an effect (SpendFromPool): that is a spend for a purpose other than paying to play a card, so the Welcome on the host hears it.
describe("Beorn's Welcome (305152:A:2): hears a spend an effect makes", () => {
  it("305152:A:2 Beorn's Welcome: offered after Livery of the Tower spends resources from the host's pool", () => {
    const base = table(EFFECTS, { heroes: [{ code: BEORN, seat: 0 }, { code: SAGE, seat: 0 }], allies: [{ code: WELCOME, seat: 0 }, { code: "145011", seat: 0 }], engaged: [{ code: OGRE, seat: 0 }] }, 6);
    const beorn = idsOf(base, BEORN);
    const tab = attach(base, [[idsOf(base, WELCOME), beorn], [idsOf(base, "145011"), beorn]]);
    let run = sendUnledgered(atDefense(tab), { type: "Undefended", heroId: beorn }, tab.ctx);
    expect(triggers(run.state, tab)).toContain("145011:response:1");
    run = chooseIfAsked(used(run, tab, idsOf(tab, "145011"), "145011:response:1"), tab, "2");
    expect(run.state.cards[beorn]?.resources).toBe(4);
    expect(triggers(run.state, tab)).toContain("305152:response:1");
  });
});

// "After you spend": the player who controls the Welcome is the one who spends. A Welcome on another player's hero is not heard when that player spends from the pool.
describe("Beorn's Welcome (305152:A:2): whose spend it hears", () => {
  it("305152:A:2 Beorn's Welcome: not heard for a spend of the other player from their own hero's pool", () => {
    const base = table(EFFECTS, { seats: 2, heroes: [{ code: BEORN, seat: 0 }, { code: WARRIOR, seat: 1 }], allies: [{ code: WELCOME, seat: 0 }, { code: SPEND, seat: 1 }] }, 6);
    const tab = attach({ ...base, state: updateCard(base.state, idsOf(base, SPEND), { exhausted: true }) }, [[idsOf(base, WELCOME), idsOf(base, WARRIOR)]]);
    const run = used(begin({ ...tab.state, activeSeat: 1 }), tab, idsOf(tab, SPEND), "spend:action:1", [{ heroId: idsOf(tab, WARRIOR), amount: 1 }]);
    expect(run.state.cards[idsOf(tab, WARRIOR)]?.resources).toBe(5);
    expect(offeredLater(run, tab).offered).not.toContain("305152:response:1");
  });
});

describe("Subdued (305153:A:1, A:2)", () => {
  const scene = (effects: typeof EFFECTS, extra: object = {}) => {
    const tab = table(effects, { seats: 2, heroes: [{ code: BEORN, seat: 0 }, { code: PAL, seat: 1 }], hand: [{ code: SUBDUED, seat: 0 }, { code: SUBDUED, seat: 0 }], allies: [{ code: HEALER, seat: 0 }], engaged: [{ code: OGRE, seat: 0 }, { code: FOE, seat: 0 }, { code: OGRE, seat: 1 }], ...extra }, 6);
    const [near = "", , far = ""] = tab.ids[OGRE] ?? [];
    return { tab: { ...tab, state: syncConstants(updateCard(updateCard(tab.state, near, { damage: 1 }), far, { damage: 1 }), tab.ctx) }, near, far };
  };

  // "Attach to a damaged enemy engaged with you. Limit 1 per enemy.": the damaged Ogre engaged with the player; not the undamaged Foe, nor the Ogre engaged with the other player; a second Subdued has no host left.
  lineSpec("305153:A:1", "Subdued: attaches to a damaged enemy engaged with you, a second one has no host on the same enemy", (effects) => {
    const { tab, near } = scene(effects);
    const [first = "", second = ""] = tab.ids[SUBDUED] ?? [];
    expect(hosts(tab, first)).toEqual([near]);
    const run = play(begin(tab.state), tab, first, near);
    expect(run.state.cards[first]?.host).toBe(near);
    expect(hosts(tab, second, run.state)).toEqual([]);
  });

  it("305153:A:1 Subdued: a second one has no host on an enemy that has one", () => {
    const { tab, near } = scene(EFFECTS);
    const [first = "", second = ""] = tab.ids[SUBDUED] ?? [];
    expect(hosts(tab, second, play(begin(tab.state), tab, first, near).state)).toEqual([]);
  });

  // "Attached enemy gets -4 Attack.": the Ogre (Attack 4) shows 0; the -4 stays when the damage is healed.
  lineSpec("305153:A:2", "Subdued: the attached enemy gets -4 Attack", (effects) => {
    const { tab, near } = scene(effects);
    expect(stat(tab.state, tab, near, "attack")).toBe(4);
    const run = play(begin(tab.state), tab, idsOf(tab, SUBDUED), near);
    expect(stat(syncConstants(run.state, tab.ctx), tab, near, "attack")).toBe(0);
    // The damage is healed by an effect: the -4 stays.
    // The healer is a stand-in with no printed line, so its steps have no cause to verify: the intents go to the reducer as they are.
    const asked = accepted(run.state, { type: "Trigger", cardId: idsOf(tab, HEALER), effectId: "healer:action:1" }, tab.ctx).state;
    const healed = { state: asked.window?.kind === "choose" ? accepted(asked, { type: "Choose", optionId: near }, tab.ctx).state : asked, steps: [] };
    expect(healed.state.cards[near]?.damage).toBe(0);
    expect(stat(healed.state, tab, near, "attack")).toBe(0);
  });
});

describe("Without My Hat (305154:A:1, A:2)", () => {
  // The table as Setup leaves it: the decks the search compares against are recorded (`recordSetupDecks`).
  const scene = (effects: typeof EFFECTS, extra: object = {}): Table => {
    const tab = table(effects, { heroes: [{ code: BEORN, seat: 0 }, { code: SAGE, seat: 0 }], hand: [{ code: HAT, seat: 0 }], playerDeck: [{ code: TRINKET, seat: 0 }], ...extra }, 6);
    return { ...tab, state: recordSetupDecks(tab.state, tab.ctx) };
  };
  const codesIn = (run: Run, zone: string) => Object.values(run.state.cards).filter((card) => card.zone === zone).map((card) => card.code);
  // The search asks which attachment of the collection; the player picks the one of `code`.
  const searched = (run: Run, tab: Table, code: string): Run => {
    const pick = choices(run.state, tab).find((id) => run.state.cards[id]?.code === code) ?? "";
    return chooseIfAsked(run, tab, pick);
  };

  // "Limit 1 copy of Without My Hat in the victory display.": a copy already in the display bars the play; with none there the play is legal.
  lineSpec("305154:A:1", "Without My Hat: limit 1 copy in the victory display, a second copy is refused", (effects) => {
    const free = scene(effects);
    expect(playRefusal(free.state, free, HAT)).toBeNull();
    const full = scene(effects, { victory: [HAT] });
    expect(playRefusal(full.state, full, HAT)).not.toBeNull();
  });

  it("305154:A:1 Without My Hat: a second copy is refused once one is in the victory display, and again after the first copy leaves it", () => {
    const full = scene(EFFECTS, { victory: [HAT] });
    expect(playRefusal(full.state, full, HAT)).not.toBeNull();
    const [shown = ""] = full.ids[HAT]?.filter((id) => full.state.cards[id]?.zone === "victory") ?? [];
    const emptied = { ...full, state: moveCard(full.state, shown, { zone: "removed" }) };
    expect(playRefusal(emptied.state, emptied, HAT)).toBeNull();
  });

  // "Action: Add Without My Hat to the victory display to search your collection for an attachment. If no copy of that attachment was in your deck during setup, add it to your hand.": the event stays in the display (no discard pile); a title that was not in the deck goes to the hand.
  lineSpec("305154:A:2", "Without My Hat: goes to the victory display and fetches an attachment whose title was not in the deck", (effects) => {
    const tab = scene(effects);
    const run = searched(play(begin(tab.state), tab, idsOf(tab, HAT)), tab, SIGNPOST);
    expect(run.state.cards[idsOf(tab, HAT)]?.zone).toBe("victory");
    expect(codesIn(run, "hand")).toContain(SIGNPOST);
  });

  // A title that was in the deck at setup is no gain: it leaves the game and nothing is added. The record of the setup decks, not the cards as they lie now, decides.
  it("305154:A:2 Without My Hat: a title that was in the deck during setup is not added to the hand", () => {
    const tab = scene(EFFECTS);
    const run = searched(play(begin(tab.state), tab, idsOf(tab, HAT)), tab, TRINKET);
    expect(codesIn(run, "hand")).not.toContain(TRINKET);
    expect(codesIn(run, "removed")).toContain(TRINKET);
  });

  // "Your collection" holds no boon (ALeP FAQ 3.332), in a campaign game or a standalone one: the search offers the attachments of the card table and no boon.
  it("305154:A:2 Without My Hat: the search offers no boon, and offers a title the deck holds", () => {
    const tab = scene(EFFECTS);
    const run = play(begin(tab.state), tab, idsOf(tab, HAT));
    const offered = choices(run.state, tab).map((id) => run.state.cards[id]?.code);
    expect(offered).toContain(SIGNPOST);
    expect(offered).toContain(TRINKET);
    expect(offered).not.toContain(BOON);
  });

  // An attachment the player began the game with on a hero came from the deck (Setup places it before the opening hand): its title was in the deck during setup.
  it("305154:A:2 Without My Hat: a title the player began the game with in play is not added to the hand", () => {
    const tab = scene(EFFECTS, { attached: [{ code: SIGNPOST, host: BEORN }] });
    const run = searched(play(begin(tab.state), tab, idsOf(tab, HAT)), tab, SIGNPOST);
    expect(codesIn(run, "hand")).not.toContain(SIGNPOST);
  });

  it("305154:A:2 Without My Hat: the setup record outlives the cards that left the deck", () => {
    const tab = scene(EFFECTS);
    const noted = recordSetupDecks(tab.state, tab.ctx);
    expect(noted.setupDecks?.[0]).toContain(TRINKET);
    // The Trinket left the game before the Action: the title is still one the deck held at setup.
    const gone = { ...tab, state: moveCard(noted, idsOf(tab, TRINKET), { zone: "removed" }) };
    const run = searched(play(begin(gone.state), gone, idsOf(tab, HAT)), gone, TRINKET);
    expect(codesIn(run, "hand")).not.toContain(TRINKET);
  });
});
