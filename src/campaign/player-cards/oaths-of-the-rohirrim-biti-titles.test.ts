// Rules: rr.action, rr.cost, rr.limits, rr.attachment-cards, rr.exhausted, rr.step-6-4-1, rr.step-6-8-2, rr.search, rr.setup (data/rules/entries.json).
// Aragorn's Setup and Action (306183:A:2, A:3) and the Titles of Blood in the Isen (A Long-extended Party, fan-made: docs/brief.md, Blood in the Isen player card readings): Elessar, The Renewer, Estel, Chieftain of the North (306185, 306186, 306188, 306189)
// and Grey Companion (306190), written from their printed lines (data/printed/player-cards.json). The table kit is test/player-cards/biti-kit.ts.
import { describe, expect, it } from "vitest";

import { EFFECTS } from "../../effects/index.ts";
import { lineSpec } from "../../../test/harness/line-spec.ts";
import { begin, idsOf, type Run } from "../../../test/harness/scene.ts";
import { ARAGORN, BRUTE, CARD, CHIEFTAIN, COMPANION, DUNEDAIN, ELESSAR, ESTEL, EVENT, GALLY, GONDORIAN, HALLY, ITEM, LOST_IN_THE_WILD, NOBLE, OTHER_UNIQ, PLAIN, RALLY, RANGER, RENEWER, SHADE, TITLE, TITLE_B, TITLE_HOBBIT, TITLE_TWO, UNIQ, started, table, used } from "../../../test/player-cards/biti-kit.ts";
import { attacking, combat, discarded, endRound, exhausted, fillers, hosts, passAll, passWhile, play, sendUnledgered, triggers } from "../../../test/harness/player-table.ts";
import { exhaustSlack } from "../../rules/families/costs/play.ts";
import { hasTrait } from "../../rules/interpret/conditions.ts";
import { reduce } from "../../rules/engine/reduce.ts";
import type { ScenarioState } from "../../rules/core/state.ts";

const deckOf = (count: number) => Array.from({ length: count }, () => CARD);
const choose = (run: Run, optionId: string, tab: { ctx: Parameters<typeof reduce>[2] }): Run => sendUnledgered(run, { type: "Choose", optionId }, tab.ctx);
const options = (state: ScenarioState): string[] => (state.window?.kind === "choose" ? [...state.window.options] : []);
const codesOf = (state: ScenarioState, ids: readonly string[]): string[] => ids.map((id) => state.cards[id]?.code ?? "").sort();

describe("Aragorn Setup (306183:A:2)", () => {
  const start = (effects: typeof EFFECTS, heroes: readonly string[] = [ARAGORN, DUNEDAIN], deck: readonly string[] = deckOf(12)) => {
    const asked = started(effects, heroes, deck);
    // "Search" is optional (rr.search): the player first says whether to search; the Titles that fit are then offered.
    expect(options(asked.state)).toEqual(["attach", "none"]);
    const done = reduce(asked.state, { type: "Choose", optionId: "attach" }, asked.ctx);
    if (!done.ok) throw new Error(done.reason);
    return { ...asked, state: done.state };
  };

  // "Setup: Search your collection for a Title attachment with a printed cost of 1 and attach it to Aragorn.": the candidates are the Titles of cost 1 he may take; one of cost 2 and one only a Hobbit may take are not offered.
  lineSpec("306183:A:2", "Aragorn: setup attaches a Title with a printed cost of 1 from the collection to him", (effects) => {
    const asked = start(effects);
    const offered = codesOf(asked.state, options(asked.state));
    expect(offered).toEqual(expect.arrayContaining([TITLE, TITLE_B, ELESSAR, RENEWER, ESTEL, CHIEFTAIN]));
    expect(offered).not.toContain(TITLE_TWO);
    expect(offered).not.toContain(TITLE_HOBBIT);
    const pick = options(asked.state).find((id) => asked.state.cards[id]?.code === TITLE) ?? "";
    const done = reduce(asked.state, { type: "Choose", optionId: pick }, asked.ctx);
    if (!done.ok) throw new Error(done.reason);
    const title = done.state.cards[pick];
    const aragorn = Object.values(done.state.cards).find((card) => card.code === ARAGORN)?.id;
    expect(title?.zone).toBe("play");
    expect(title?.host).toBe(aragorn);
    expect(done.state.window?.kind).not.toBe("choose");
    // The candidates not taken never existed: no other Title card is left in the game.
    expect(Object.values(done.state.cards).filter((card) => card.code === TITLE_B)).toHaveLength(0);
  });

  // "Search your collection" is optional (rr.search): "none" attaches nothing, and no candidate is left in the game.
  it("306183:A:2 Aragorn: the player may attach nothing", () => {
    const asked = started(EFFECTS, [ARAGORN, DUNEDAIN], deckOf(12));
    const done = reduce(asked.state, { type: "Choose", optionId: "none" }, asked.ctx);
    if (!done.ok) throw new Error(done.reason);
    const aragorn = Object.values(done.state.cards).find((card) => card.code === ARAGORN);
    expect(aragorn?.attachments).toEqual([]);
    expect(Object.values(done.state.cards).filter((card) => card.zone === "setAside")).toHaveLength(0);
  });

  // "Your collection" is the cards you could include in a deck (ALeP FAQ 3.332), so a Title the deck already holds its only copy of is found too (as Without My Hat's search); a unique Title already in play is not (rr.unique-cards).
  it("306183:A:2 Aragorn: a Title the deck holds copies of is found", () => {
    const asked = start(EFFECTS, [ARAGORN, DUNEDAIN], [TITLE_B, ...deckOf(11)]);
    const offered = codesOf(asked.state, options(asked.state));
    expect(offered).toContain(TITLE);
    expect(offered).toContain(TITLE_B);
  });

  // The Title goes on Aragorn whichever hero is listed first.
  it("306183:A:2 Aragorn: the Title is attached to Aragorn, not to another hero", () => {
    const asked = start(EFFECTS, [DUNEDAIN, ARAGORN]);
    const pick = options(asked.state).find((id) => asked.state.cards[id]?.code === TITLE_B) ?? "";
    const done = reduce(asked.state, { type: "Choose", optionId: pick }, asked.ctx);
    if (!done.ok) throw new Error(done.reason);
    const aragorn = Object.values(done.state.cards).find((card) => card.code === ARAGORN)?.id;
    expect(done.state.cards[pick]?.host).toBe(aragorn);
  });
});

describe("Aragorn Action (306183:A:3)", () => {
  const scene = (attached: readonly { code: string; host: string }[]) => ({ heroes: [{ code: ARAGORN, seat: 0 }, { code: DUNEDAIN, seat: 0 }], attached });

  // "Action: Ready a Title attachment with a printed cost of 1 attached to Aragorn. (Limit once per round.)": the exhausted Title (cost 1) on Aragorn readies; no cost is paid.
  lineSpec("306183:A:3", "Aragorn: readies a Title with a printed cost of 1 attached to him", (effects) => {
    const base = table(effects, scene([{ code: TITLE, host: ARAGORN }, { code: TITLE_B, host: ARAGORN }]));
    const [title, titleB, aragorn] = [idsOf(base, TITLE), idsOf(base, TITLE_B), idsOf(base, ARAGORN)];
    const tab = exhausted(base, title, titleB);
    expect(triggers(tab.state, tab)).toContain("306183:action:1");
    let run = used(begin(tab.state), tab, aragorn, "306183:action:1");
    run = choose(run, title, tab);
    expect(run.state.cards[title]?.exhausted).toBe(false);
    expect(run.state.cards[titleB]?.exhausted).toBe(true);
    expect(run.state.cards[aragorn]?.exhausted).toBe(false);
  });

  // "(Limit once per round.)": a second use in the same round is refused, and after the round ends (a real reset) the Action is offered again.
  it("306183:A:3 Aragorn: a second use in the same round is refused and offered again the next round", () => {
    const base = table(EFFECTS, scene([{ code: TITLE, host: ARAGORN }, { code: TITLE_B, host: ARAGORN }]));
    const [title, titleB, aragorn] = [idsOf(base, TITLE), idsOf(base, TITLE_B), idsOf(base, ARAGORN)];
    const tab = exhausted(base, title, titleB);
    let run = used(begin(tab.state), tab, aragorn, "306183:action:1");
    run = choose(run, title, tab);
    expect(triggers(run.state, tab)).not.toContain("306183:action:1");
    const next = endRound(run.state, tab);
    const tired = exhausted({ ...tab, state: next.state }, titleB);
    expect(triggers(tired.state, tab)).toContain("306183:action:1");
  });

  // Only a Title of cost 1 attached to Aragorn counts: a ready one, a Title of cost 2, an Item and a Title on another hero are no targets.
  it("306183:A:3 Aragorn: not offered without an exhausted Title of cost 1 attached to him", () => {
    const ready = table(EFFECTS, scene([{ code: TITLE, host: ARAGORN }]));
    expect(triggers(ready.state, ready)).not.toContain("306183:action:1");
    const others = table(EFFECTS, scene([{ code: TITLE_TWO, host: ARAGORN }, { code: ITEM, host: ARAGORN }, { code: TITLE_B, host: DUNEDAIN }]));
    const tired = exhausted(others, idsOf(others, TITLE_TWO), idsOf(others, ITEM), idsOf(others, TITLE_B));
    expect(triggers(tired.state, tired)).not.toContain("306183:action:1");
  });
});

describe("Elessar (306185:A:1, A:2)", () => {
  // "Attach to a Noble hero or Aragorn. Attached character gains the Gondor trait. If attached character is Aragorn, he gains the Noble trait.": the hosts are the Noble hero and Aragorn; Aragorn gains both traits, the Noble hero Gondor.
  lineSpec("306185:A:1", "Elessar: attaches to a Noble hero or Aragorn and gives Gondor (and Noble to Aragorn)", (effects) => {
    const tab = table(effects, { heroes: [{ code: NOBLE, seat: 0 }, { code: ARAGORN, seat: 0 }, { code: DUNEDAIN, seat: 0 }], hand: [{ code: ELESSAR, seat: 0 }] });
    const elessar = idsOf(tab, ELESSAR);
    expect(hosts(tab, elessar)).toEqual([idsOf(tab, NOBLE), idsOf(tab, ARAGORN)].sort());
    const onAragorn = play(begin(tab.state), tab, elessar, idsOf(tab, ARAGORN));
    expect(hasTrait(onAragorn.state, idsOf(tab, ARAGORN), "Gondor", tab.ctx)).toBe(true);
    expect(hasTrait(onAragorn.state, idsOf(tab, ARAGORN), "Noble", tab.ctx)).toBe(true);
    const onNoble = play(begin(tab.state), tab, elessar, idsOf(tab, NOBLE));
    expect(hasTrait(onNoble.state, idsOf(tab, NOBLE), "Gondor", tab.ctx)).toBe(true);
    expect(hasTrait(tab.state, idsOf(tab, NOBLE), "Gondor", tab.ctx)).toBe(false);
  });

  const scene = (ally: string) => ({ heroes: [{ code: NOBLE, seat: 0 }], allies: [{ code: ally, seat: 0 }], attached: [{ code: ELESSAR, host: NOBLE }], engaged: [{ code: BRUTE, seat: 0 }], deck: [SHADE, SHADE], playerDeck: fillers(CARD, 3) });
  const defended = (tab: ReturnType<typeof table>, ally: string): Run => sendUnledgered(passAll(combat(tab.state, tab), tab.ctx), { type: "DeclareDefender", defenderId: idsOf(tab, ally) }, tab.ctx);

  // "Action: Exhaust Elessar to choose an ally that is defending an attack and shares a Trait with the attached character. Either ready that ally or give it +1 Defense for that attack.": the Gondor ally defends the Brute (Attack 2, no shadow effect):
  // Defense 1 takes 1 damage; with +1 Defense it takes none; "ready" readies the defender, which exhausted to defend. Elessar exhausts, the Noble hero does not.
  lineSpec("306185:A:2", "Elessar: a defending ally that shares a Trait readies or gets +1 Defense for that attack", (effects) => {
    const tab = table(effects, scene(GALLY));
    const [ally, elessar, noble] = [idsOf(tab, GALLY), idsOf(tab, ELESSAR), idsOf(tab, NOBLE)];
    const run = used(defended(tab, GALLY), tab, elessar, "306185:action:1");
    expect(options(run.state)).toEqual(["ready", "defense"]);
    const chosen = choose(run, "defense", tab);
    expect(chosen.state.modifiers.some((modifier) => modifier.instanceId === ally && modifier.stat === "defense")).toBe(true);
    const boosted = passAll(chosen, tab.ctx, { responses: true });
    expect(boosted.state.cards[ally]?.damage ?? 0).toBe(0);
    expect(boosted.state.cards[elessar]?.exhausted).toBe(true);
    expect(boosted.state.cards[noble]?.exhausted).toBe(false);
    // "for that attack": the bonus is gone once the attack is over.
    expect(boosted.state.modifiers.some((modifier) => modifier.instanceId === ally && modifier.stat === "defense")).toBe(false);
    const readied = choose(run, "ready", tab);
    expect(readied.state.cards[ally]?.exhausted).toBe(false);
    const plain = passAll(defended(tab, GALLY), tab.ctx, { responses: true });
    expect(plain.state.cards[ally]?.damage).toBe(1);
  });

  // A defender that shares no Trait with the host (a Hobbit against Gondor) is no target, and an exhausted Elessar cannot pay.
  it("306185:A:2 Elessar: not offered for an ally that shares no Trait or with Elessar exhausted", () => {
    const tab = table(EFFECTS, scene(HALLY));
    expect(triggers(defended(tab, HALLY).state, tab)).not.toContain("306185:action:1");
    const gondor = table(EFFECTS, scene(GALLY));
    const tired = exhausted(gondor, idsOf(gondor, ELESSAR));
    expect(triggers(defended(tired, GALLY).state, tired)).not.toContain("306185:action:1");
  });
});

describe("The Renewer (306186:A:1, A:2)", () => {
  // "Attach to a Gondor hero or Aragorn. Attached character gains the Healer trait.": a Gondor hero and Aragorn are hosts; the host gains Healer.
  lineSpec("306186:A:1", "The Renewer: attaches to a Gondor hero or Aragorn and gives Healer", (effects) => {
    const tab = table(effects, { heroes: [{ code: GONDORIAN, seat: 0 }, { code: ARAGORN, seat: 0 }, { code: NOBLE, seat: 0 }, { code: PLAIN, seat: 0 }], hand: [{ code: RENEWER, seat: 0 }] });
    const renewer = idsOf(tab, RENEWER);
    expect(hosts(tab, renewer)).toEqual([idsOf(tab, GONDORIAN), idsOf(tab, ARAGORN)].sort());
    const run = play(begin(tab.state), tab, renewer, idsOf(tab, GONDORIAN));
    expect(hasTrait(run.state, idsOf(tab, GONDORIAN), "Healer", tab.ctx)).toBe(true);
  });

  const scene = (extra: object = {}) => ({ start: "quest" as const, heroes: [{ code: GONDORIAN, seat: 0 }], allies: [{ code: GALLY, seat: 0 }, { code: HALLY, seat: 0 }], attached: [{ code: RENEWER, host: GONDORIAN }], ...extra });
  const committed = (tab: ReturnType<typeof table>, ...ids: string[]): Run => sendUnledgered(begin(tab.state), { type: "Commit", cardIds: ids }, tab.ctx);

  // "Action: Exhaust The Renewer to choose a questing ally that shares a Trait with the attached character. Either ready that ally and heal 1 damage from it or give it +1 Willpower until the end of the phase.":
  // the committed Gondor ally gets +1 Willpower; a damaged ally is healed 1 (and, exhausted, readied).
  lineSpec("306186:A:2", "The Renewer: a questing ally that shares a Trait readies and heals 1, or gets +1 Willpower", (effects) => {
    const base = table(effects, scene());
    const [ally, renewer, hobbit] = [idsOf(base, GALLY), idsOf(base, RENEWER), idsOf(base, HALLY)];
    const hurt = { ...base, state: { ...base.state, cards: { ...base.state.cards, [ally]: { ...base.state.cards[ally]!, damage: 2 } } } };
    let run = committed(hurt, ally, hobbit);
    expect(triggers(run.state, hurt)).toContain("306186:action:1");
    run = used(run, hurt, renewer, "306186:action:1");
    expect(options(run.state)).toEqual(["readyHeal", "willpower"]);
    const healed = choose(run, "readyHeal", hurt);
    expect(healed.state.cards[ally]?.damage).toBe(1);
    expect(healed.state.cards[renewer]?.exhausted).toBe(true);
    const stat = (state: ScenarioState) => state.cards[ally]?.code;
    expect(stat(healed.state)).toBe(GALLY);
    const strong = choose(run, "willpower", hurt);
    expect(strong.state.modifiers.some((modifier) => modifier.instanceId === ally && modifier.stat === "willpower" && modifier.amount === 1 && modifier.until === "endOfPhase")).toBe(true);
    // "until the end of the phase": the bonus is gone once the Quest phase is over.
    const later = passWhile(strong, hurt, (run) => run.state.phase === "Quest", 40);
    expect(later.state.phase).not.toBe("Quest");
    expect(later.state.modifiers.some((modifier) => modifier.instanceId === ally && modifier.stat === "willpower" && modifier.until === "endOfPhase")).toBe(false);
  });

  // An ally that is neither damaged nor exhausted (one that is ready after questing) gains nothing from "ready and heal": only the Willpower option is offered; a questing ally that exhausted to quest is offered both.
  it("306186:A:2 The Renewer: ready and heal is offered only when it changes the ally", () => {
    const tab = table(EFFECTS, scene());
    const [ally, renewer, hobbit] = [idsOf(tab, GALLY), idsOf(tab, RENEWER), idsOf(tab, HALLY)];
    const questing = committed(tab, ally, hobbit);
    expect(options(used(questing, tab, renewer, "306186:action:1").state)).toEqual(["readyHeal", "willpower"]);
    const ready = { ...questing.state, cards: { ...questing.state.cards, [ally]: { ...questing.state.cards[ally]!, exhausted: false } } };
    const run = used({ ...questing, state: ready }, tab, renewer, "306186:action:1");
    // The only option left is taken without asking.
    expect(options(run.state)).toEqual([]);
    expect(run.state.modifiers.some((modifier) => modifier.instanceId === ally && modifier.stat === "willpower" && modifier.amount === 1)).toBe(true);
    const notQuesting = begin(tab.state);
    expect(triggers(notQuesting.state, tab)).not.toContain("306186:action:1");
    const hobbitOnly = committed(tab, hobbit);
    expect(triggers(hobbitOnly.state, tab)).not.toContain("306186:action:1");
  });
});

describe("Estel (306188:A:1, A:2)", () => {
  const scene = (extra: object = {}) => ({ heroes: [{ code: DUNEDAIN, seat: 0 }], attached: [{ code: ESTEL, host: DUNEDAIN }], hand: [{ code: EVENT, seat: 0 }], playerDeck: [UNIQ, OTHER_UNIQ, HALLY, GALLY, CARD].map((code) => ({ code, seat: 0 })), ...extra });

  // "Attach to a Dúnedain hero or Aragorn. Attached character gains the Noldor trait.": a Dúnedain hero and Aragorn are hosts; the host gains Noldor.
  lineSpec("306188:A:1", "Estel: attaches to a Dúnedain hero or Aragorn and gives Noldor", (effects) => {
    const tab = table(effects, { heroes: [{ code: DUNEDAIN, seat: 0 }, { code: ARAGORN, seat: 0 }, { code: NOBLE, seat: 0 }], hand: [{ code: ESTEL, seat: 0 }] });
    const estel = idsOf(tab, ESTEL);
    expect(hosts(tab, estel)).toEqual([idsOf(tab, DUNEDAIN), idsOf(tab, ARAGORN)].sort());
    const run = play(begin(tab.state), tab, estel, idsOf(tab, DUNEDAIN));
    expect(hasTrait(run.state, idsOf(tab, DUNEDAIN), "Noldor", tab.ctx)).toBe(true);
  });

  // "Action: Exhaust Estel and discard 1 card from your hand to search the top X cards of your deck for 1 card and add it to your hand. Shuffle your deck. X is the number of Traits on the attached character.":
  // the Dúnedain host has 2 Traits with Noldor, so the top 2 cards are offered; the discarded card goes to the discard pile, the chosen one to the hand.
  lineSpec("306188:A:2", "Estel: discards a card to search the top X cards (X the Traits of the host) for one", (effects) => {
    const tab = table(effects, scene());
    const [estel, event] = [idsOf(tab, ESTEL), idsOf(tab, EVENT)];
    expect(triggers(tab.state, tab)).toContain("306188:action:1");
    let run = used(begin(tab.state), tab, estel, "306188:action:1");
    expect(run.state.cards[estel]?.exhausted).toBe(true);
    expect(run.state.cards[event]?.zone).toBe("discard");
    expect(codesOf(run.state, options(run.state))).toEqual([OTHER_UNIQ, UNIQ].sort());
    const pick = options(run.state).find((id) => run.state.cards[id]?.code === OTHER_UNIQ) ?? "";
    run = choose(run, pick, tab);
    expect(run.state.cards[pick]?.zone).toBe("hand");
    expect(run.state.seats[0]?.deck).toHaveLength(4);
  });

  // X is read as the search resolves, the gained Traits counting: Elessar on the same hero gives Gondor, so the top 3 cards are offered.
  it("306188:A:2 Estel: a gained Trait counts toward X", () => {
    const tab = table(EFFECTS, scene({ attached: [{ code: ESTEL, host: DUNEDAIN }, { code: ELESSAR, host: DUNEDAIN }] }));
    const run = used(begin(tab.state), tab, idsOf(tab, ESTEL), "306188:action:1");
    expect(options(run.state)).toHaveLength(3);
  });

  // The discard is the cost (rr.cost): a hand that holds only a card player card effects cannot discard (Lost in the Wild) cannot pay it, so the Action is not offered and Estel does not exhaust.
  it("306188:A:2 Estel: not offered when the only card of the hand cannot be discarded by a player card effect", () => {
    const tab = table(EFFECTS, scene({ hand: [{ code: LOST_IN_THE_WILD, seat: 0 }] }));
    expect(triggers(tab.state, tab)).not.toContain("306188:action:1");
    const mixed = table(EFFECTS, scene({ hand: [{ code: LOST_IN_THE_WILD, seat: 0 }, { code: EVENT, seat: 0 }] }));
    expect(triggers(mixed.state, mixed)).toContain("306188:action:1");
    const run = used(begin(mixed.state), mixed, idsOf(mixed, ESTEL), "306188:action:1");
    expect(run.state.cards[idsOf(mixed, LOST_IN_THE_WILD)]?.zone).toBe("hand");
    expect(run.state.cards[idsOf(mixed, EVENT)]?.zone).toBe("discard");
  });

  // The cost cannot be paid with an empty hand or an exhausted Estel, and nothing is searched with an empty deck.
  it("306188:A:2 Estel: not offered with an empty hand, an exhausted Estel or an empty deck", () => {
    const noHand = table(EFFECTS, scene({ hand: [] }));
    expect(triggers(noHand.state, noHand)).not.toContain("306188:action:1");
    const full = table(EFFECTS, scene());
    const tired = exhausted(full, idsOf(full, ESTEL));
    expect(triggers(tired.state, tired)).not.toContain("306188:action:1");
    const noDeck = table(EFFECTS, scene({ playerDeck: [] }));
    expect(triggers(noDeck.state, noDeck)).not.toContain("306188:action:1");
  });
});

describe("Chieftain of the North (306189:A:1, A:2)", () => {
  // "Attach to a Ranger hero or Aragorn. Attached character gains the Warrior trait.": a Ranger hero and Aragorn are hosts; the host gains Warrior.
  lineSpec("306189:A:1", "Chieftain of the North: attaches to a Ranger hero or Aragorn and gives Warrior", (effects) => {
    const tab = table(effects, { heroes: [{ code: RANGER, seat: 0 }, { code: ARAGORN, seat: 0 }, { code: NOBLE, seat: 0 }], hand: [{ code: CHIEFTAIN, seat: 0 }] });
    const chieftain = idsOf(tab, CHIEFTAIN);
    expect(hosts(tab, chieftain)).toEqual([idsOf(tab, RANGER), idsOf(tab, ARAGORN)].sort());
    const run = play(begin(tab.state), tab, chieftain, idsOf(tab, RANGER));
    expect(hasTrait(run.state, idsOf(tab, RANGER), "Warrior", tab.ctx)).toBe(true);
  });

  const scene = (ally: string) => ({ heroes: [{ code: RANGER, seat: 0 }], allies: [{ code: ally, seat: 0 }], attached: [{ code: CHIEFTAIN, host: RANGER }], engaged: [{ code: BRUTE, seat: 0 }] });
  const declared = (tab: ReturnType<typeof table>, ally: string): Run => sendUnledgered(begin(attacking(tab.state)), { type: "DeclareAttackers", enemyId: idsOf(tab, BRUTE), attackerIds: [idsOf(tab, ally)] }, tab.ctx);

  // "Action: Exhaust Chieftain of the North to choose an attacking ally that shares a Trait with the attached character. Either ready that ally or give it +1 Attack for that attack.": the Ranger ally (Attack 1) attacks the Brute (Defense 0):
  // 1 damage; with +1 Attack, 2; "ready" readies the attacker, which exhausted to attack.
  lineSpec("306189:A:2", "Chieftain of the North: an attacking ally that shares a Trait readies or gets +1 Attack for that attack", (effects) => {
    const tab = table(effects, scene(RALLY));
    const [ally, chieftain, brute] = [idsOf(tab, RALLY), idsOf(tab, CHIEFTAIN), idsOf(tab, BRUTE)];
    const run = used(declared(tab, RALLY), tab, chieftain, "306189:action:1");
    expect(options(run.state)).toEqual(["ready", "attack"]);
    const chosen = choose(run, "attack", tab);
    expect(chosen.state.modifiers.some((modifier) => modifier.instanceId === ally && modifier.stat === "attack")).toBe(true);
    const boosted = passAll(chosen, tab.ctx, { responses: true });
    expect(boosted.state.cards[brute]?.damage).toBe(2);
    expect(boosted.state.cards[chieftain]?.exhausted).toBe(true);
    // "for that attack": the bonus is gone once the attack is over.
    expect(boosted.state.modifiers.some((modifier) => modifier.instanceId === ally && modifier.stat === "attack")).toBe(false);
    const readied = choose(run, "ready", tab);
    expect(readied.state.cards[ally]?.exhausted).toBe(false);
    const plain = passAll(declared(tab, RALLY), tab.ctx, { responses: true });
    expect(plain.state.cards[brute]?.damage).toBe(1);
  });

  it("306189:A:2 Chieftain of the North: not offered for an attacker that shares no Trait or with Chieftain exhausted", () => {
    const hobbit = table(EFFECTS, scene(HALLY));
    expect(triggers(declared(hobbit, HALLY).state, hobbit)).not.toContain("306189:action:1");
    const ranger = table(EFFECTS, scene(RALLY));
    const tired = exhausted(ranger, idsOf(ranger, CHIEFTAIN));
    expect(triggers(declared(tired, RALLY).state, tired)).not.toContain("306189:action:1");
  });
});

describe("Grey Companion (306190:A:2)", () => {
  const scene = (attached: readonly { code: string; host: string }[]) => ({ heroes: [{ code: GONDORIAN, seat: 0 }, { code: PLAIN, seat: 0 }], hand: [{ code: COMPANION, seat: 0 }], attached });
  const pay = (tab: ReturnType<typeof table>, first: number, second: number): Run =>
    sendUnledgered(begin(tab.state), { type: "PlayCard", cardId: idsOf(tab, COMPANION), payments: [{ heroId: idsOf(tab, GONDORIAN), amount: first }, { heroId: idsOf(tab, PLAIN), amount: second }].filter((payment) => payment.amount > 0) }, tab.ctx);

  // "Response: When you play Grey Companion from your hand, exhaust X Title attachments you control to reduce its cost by X.": with 3 resources in the pools and 2 ready Titles, the cost of 5 is paid by 3 resources and the 2 Titles, which exhaust.
  lineSpec("306190:A:2", "Grey Companion: exhausts X Title attachments to cost X less", (effects) => {
    const tab = table(effects, scene([{ code: TITLE, host: GONDORIAN }, { code: TITLE_B, host: PLAIN }]), 2);
    const run = pay(tab, 2, 1);
    expect(run.state.cards[idsOf(tab, COMPANION)]?.zone).toBe("play");
    expect(run.state.cards[idsOf(tab, TITLE)]?.exhausted).toBe(true);
    expect(run.state.cards[idsOf(tab, TITLE_B)]?.exhausted).toBe(true);
    // Fewer Titles exhaust when fewer are needed: with 4 resources paid one Title is enough, and the player chooses it.
    const fewer = pay(tab, 2, 2);
    expect(options(fewer.state)).toHaveLength(2);
    const chosen = choose(fewer, options(fewer.state)[0] ?? "", tab);
    expect([TITLE, TITLE_B].filter((code) => chosen.state.cards[idsOf(tab, code)]?.exhausted)).toHaveLength(1);
    expect(chosen.state.cards[idsOf(tab, COMPANION)]?.zone).toBe("play");
  });

  // "When you play Grey Companion from your hand": from another zone (here its owner's discard pile) the Titles lower nothing, so no exhaust is counted toward the cost.
  it("306190:A:2 Grey Companion: the Titles reduce the cost of a play from the hand only", () => {
    const tab = table(EFFECTS, scene([{ code: TITLE, host: GONDORIAN }, { code: TITLE_B, host: PLAIN }]), 2);
    const companion = idsOf(tab, COMPANION);
    expect(exhaustSlack(tab.state, 0, companion, tab.ctx)).toBe(2);
    const { tab: later, ids } = discarded(tab, [[COMPANION, 0]]);
    expect(later.state.cards[ids[0] ?? ""]?.zone).toBe("discard");
    expect(exhaustSlack(later.state, 0, ids[0] ?? "", later.ctx)).toBe(0);
  });

  // The cost cannot be met without the Titles: with none ready the card is not playable (the pools hold 4 of 5), and an exhausted Title does not count.
  it("306190:A:2 Grey Companion: a Title that is exhausted pays nothing", () => {
    const tab = table(EFFECTS, scene([{ code: TITLE, host: GONDORIAN }, { code: TITLE_B, host: PLAIN }]), 2);
    const companion = idsOf(tab, COMPANION);
    const tired = exhausted(tab, idsOf(tab, TITLE), idsOf(tab, TITLE_B));
    expect(() => pay(tired, 2, 2)).toThrow();
    expect(tired.state.cards[companion]?.zone).toBe("hand");
  });

  // An Item is no Title: with one Title ready, 4 resources and the Title pay the 5, the Item stays ready, and 3 resources are not enough.
  it("306190:A:2 Grey Companion: an Item is no Title", () => {
    const tab = table(EFFECTS, scene([{ code: ITEM, host: GONDORIAN }, { code: TITLE, host: PLAIN }]), 2);
    const run = pay(tab, 2, 2);
    expect(run.state.cards[idsOf(tab, COMPANION)]?.zone).toBe("play");
    expect(run.state.cards[idsOf(tab, TITLE)]?.exhausted).toBe(true);
    expect(run.state.cards[idsOf(tab, ITEM)]?.exhausted).toBe(false);
    expect(() => pay(tab, 2, 1)).toThrow();
  });
});
