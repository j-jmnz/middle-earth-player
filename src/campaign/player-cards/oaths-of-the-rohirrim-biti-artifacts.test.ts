// Rules: rr.action, rr.limits, rr.attachment-cards, rr.restricted, rr.search, rr.unique-cards, rr.then, wor.guarded-x (data/rules/entries.json).
// Elendilmir (306187), Andúril (306191) and A Fair Exchange (306184) of Blood in the Isen (A Long-extended Party, fan-made: docs/brief.md, Blood in the Isen player card readings), written from their printed lines
// (data/printed/player-cards.json). The table kit is test/player-cards/biti-kit.ts.
import { describe, expect, it } from "vitest";

import type { Effect } from "../../catalog/boundary.ts";
import { EFFECTS } from "../../effects/index.ts";
import { lineSpec } from "../../../test/harness/line-spec.ts";
import { begin, idsOf, type Run } from "../../../test/harness/scene.ts";
import { ANDURIL, ARAGORN, BRUTE, CARD, GILRAEN, CHIEFTAIN, DUNEDAIN, ELENDILMIR, ELESSAR, ESTEL, EXCHANGE, EVENT, LOCATION, MANY, NOBLE, OTHER_UNIQ, PLAIN, RENEWER, SHADE, TITLE, TITLE_B, UNIQ, UNIQ_THREE, UNIQ_TWIN, table, used } from "../../../test/player-cards/biti-kit.ts";
import { combat, endRound, enter, exhausted, hosts, play, playRefusal, questUntil, questing, sendUnledgered, stat, triggers } from "../../../test/harness/player-table.ts";
import { hasTrait } from "../../rules/interpret/conditions.ts";
import { spheresOf } from "../../rules/families/costs/pay.ts";
import { syncConstants } from "../../rules/interpret/constants.ts";
import type { ScenarioState } from "../../rules/core/state.ts";

const options = (state: ScenarioState): string[] => (state.window?.kind === "choose" ? [...state.window.options] : []);
const choose = (run: Run, optionId: string, tab: { ctx: Parameters<typeof sendUnledgered>[2] }): Run => sendUnledgered(run, { type: "Choose", optionId }, tab.ctx);
const codesOf = (state: ScenarioState, ids: readonly string[]): string[] => ids.map((id) => state.cards[id]?.code ?? "").sort();

describe("Elendilmir (306187:A:1, A:4)", () => {
  // The player plays Elendilmir (cost 1, Spirit) from the hand: the encounter deck is discarded from the top until a location is discarded; that location joins the staging area and guards the attachment, out of play.
  const scene = (extra: object = {}) => ({ heroes: [{ code: ARAGORN, seat: 0 }, { code: DUNEDAIN, seat: 0 }], hand: [{ code: ELENDILMIR, seat: 0 }], deck: [SHADE, LOCATION, SHADE], ...extra });
  const guarded = (effects: typeof EFFECTS = EFFECTS) => {
    const tab = table(effects, scene());
    const run = play(begin(tab.state), tab, idsOf(tab, ELENDILMIR), "staging");
    return { tab, run, elendilmir: idsOf(tab, ELENDILMIR), place: idsOf(tab, LOCATION) };
  };

  // "Guarded (location).": the Shade is discarded, the Place is added to the staging area and Elendilmir is attached to it, not in play on a hero.
  lineSpec("306187:A:1", "Elendilmir: Guarded (location) discards to a location that guards it", (effects) => {
    const { run, elendilmir, place } = guarded(effects);
    expect(run.state.cards[place]?.zone).toBe("staging");
    expect(run.state.cards[elendilmir]?.zone).toBe("setAside");
    expect(run.state.cards[elendilmir]?.host).toBe(place);
    expect(run.state.cards[place]?.attachments).toContain(elendilmir);
    const shade = Object.values(run.state.cards).filter((card) => card.code === SHADE && card.zone === "encounterDiscard");
    expect(shade).toHaveLength(1);
  });

  // "Action: Exhaust Aragorn to discard the location guarding Elendilmir. Then, attach Elendilmir to Aragorn.": Aragorn exhausts, the Place is discarded and Elendilmir goes on him, not on the Dúnedain hero.
  lineSpec("306187:A:4", "Elendilmir: exhaust Aragorn to discard its guard and attach it to him", (effects) => {
    const { tab, run, elendilmir, place } = guarded(effects);
    const aragorn = idsOf(tab, ARAGORN);
    expect(triggers(run.state, tab)).toContain("306187:action:1");
    const done = used(run, tab, elendilmir, "306187:action:1");
    expect(done.state.cards[aragorn]?.exhausted).toBe(true);
    expect(done.state.cards[place]?.zone).toBe("encounterDiscard");
    expect(done.state.cards[elendilmir]?.zone).toBe("play");
    expect(done.state.cards[elendilmir]?.host).toBe(aragorn);
    expect(done.state.cards[aragorn]?.attachments).toContain(elendilmir);
    expect(triggers(done.state, tab)).not.toContain("306187:action:1");
    // The discard raised no `unguarded` question: Elendilmir goes on Aragorn at once, not on a hero its owner chooses.
    expect(done.state.window?.kind).not.toBe("choose");
  });

  // Two copies guarded at once (a guarded unique attachment does not block a second copy): the Action of one copy discards its own guard only; the other copy stays on its guard.
  it("306187:A:4 Elendilmir: discards the guard of the copy that is used, not the guard of another copy", () => {
    const tab = table(EFFECTS, scene({ hand: [{ code: ELENDILMIR, seat: 0 }, { code: ELENDILMIR, seat: 0 }], deck: [SHADE, LOCATION, LOCATION, SHADE] }));
    const [one, two] = tab.ids[ELENDILMIR] ?? [];
    let run = play(begin(tab.state), tab, one ?? "", "staging");
    run = play(run, tab, two ?? "", "staging");
    const [guardOne, guardTwo] = [run.state.cards[one ?? ""]?.host ?? "", run.state.cards[two ?? ""]?.host ?? ""];
    expect(guardOne).not.toBe(guardTwo);
    expect(run.state.cards[guardOne]?.zone).toBe("staging");
    expect(run.state.cards[guardTwo]?.zone).toBe("staging");
    const done = used(run, tab, one ?? "", "306187:action:1");
    expect(done.state.cards[guardOne]?.zone).toBe("encounterDiscard");
    expect(done.state.cards[one ?? ""]).toMatchObject({ zone: "play", host: idsOf(tab, ARAGORN) });
    // The other copy still waits on its own location.
    expect(done.state.cards[guardTwo]?.zone).toBe("staging");
    expect(done.state.cards[two ?? ""]).toMatchObject({ zone: "setAside", host: guardTwo });
    expect(done.state.cards[guardTwo]?.attachments).toContain(two);
  });

  // wor.guarded-x: when the guard leaves play some other way (here it is explored, as the active location), no Action is used: its owner puts Elendilmir into play on a hero of their choice, any player's, which takes control of it.
  it("306187:A:1 Elendilmir: a guard that is explored lets its owner attach it to the hero of their choice", () => {
    const tab = table(EFFECTS, { seats: 2, heroes: [{ code: ARAGORN, seat: 0 }, { code: DUNEDAIN, seat: 0 }, { code: NOBLE, seat: 1 }], hand: [{ code: ELENDILMIR, seat: 0 }], deck: [SHADE, LOCATION, SHADE] });
    const [place, elendilmir, noble] = [idsOf(tab, LOCATION), idsOf(tab, ELENDILMIR), idsOf(tab, NOBLE)];
    const travelled = sendUnledgered(enter(play(begin(tab.state), tab, elendilmir, "staging").state, tab, "travel"), { type: "Travel", locationId: place }, tab.ctx);
    const quested = questUntil({ ...tab, state: questing(travelled.state) }, [idsOf(tab, ARAGORN), idsOf(tab, DUNEDAIN)]);
    expect(quested.state.cards[place]?.zone).toBe("encounterDiscard");
    expect(quested.state.window).toMatchObject({ kind: "choose" });
    expect(options(quested.state)).toEqual(expect.arrayContaining([noble, idsOf(tab, ARAGORN)]));
    const done = choose(quested, noble, tab);
    expect(done.state.cards[elendilmir]).toMatchObject({ zone: "play", host: noble, controller: 1 });
  });

  // "Any player": Elendilmir was played by the first player and guarded, Aragorn is under the second player; the second player's Aragorn pays, and Elendilmir goes on him and passes to his controller (rr.attachment-cards).
  it("306187:A:4 Elendilmir: attaches to an Aragorn another player controls", () => {
    const tab = table(EFFECTS, { seats: 2, heroes: [{ code: DUNEDAIN, seat: 0 }, { code: ARAGORN, seat: 1 }], hand: [{ code: ELENDILMIR, seat: 0 }], deck: [SHADE, LOCATION, SHADE] });
    const [elendilmir, aragorn, place] = [idsOf(tab, ELENDILMIR), idsOf(tab, ARAGORN), idsOf(tab, LOCATION)];
    const first = play(begin(tab.state), tab, elendilmir, "staging");
    // The first player has no Aragorn to exhaust; the Action is offered where the second player holds the window.
    expect(triggers(first.state, tab)).not.toContain("306187:action:1");
    const run = sendUnledgered(first, { type: "Pass" }, tab.ctx);
    expect(run.state.activeSeat).toBe(1);
    expect(triggers(run.state, tab)).toContain("306187:action:1");
    const done = used(run, tab, elendilmir, "306187:action:1");
    expect(done.state.cards[aragorn]?.exhausted).toBe(true);
    expect(done.state.cards[place]?.zone).toBe("encounterDiscard");
    expect(done.state.cards[elendilmir]).toMatchObject({ zone: "play", host: aragorn, controller: 1 });
  });

  // The cost is Aragorn: an exhausted Aragorn, or none in the game, leaves the Action out.
  it("306187:A:4 Elendilmir: not offered with Aragorn exhausted or no Aragorn", () => {
    const { tab, run } = guarded();
    // Aragorn exhausts by committing to the quest (the Commit intent), not by an edit of the state; another hero committing leaves him ready and the Action offered.
    const quested = (commit: string) => sendUnledgered(begin(questing(run.state)), { type: "Commit", cardIds: [commit] }, tab.ctx);
    expect(triggers(quested(idsOf(tab, DUNEDAIN)).state, tab)).toContain("306187:action:1");
    const tired = quested(idsOf(tab, ARAGORN)).state;
    expect(tired.cards[idsOf(tab, ARAGORN)]?.exhausted).toBe(true);
    expect(triggers(tired, tab)).not.toContain("306187:action:1");
    const without = table(EFFECTS, scene({ heroes: [{ code: DUNEDAIN, seat: 0 }, { code: NOBLE, seat: 0 }] }));
    const played = play(begin(without.state), without, idsOf(without, ELENDILMIR), "staging");
    expect(triggers(played.state, without)).not.toContain("306187:action:1");
  });
});

describe("Elendilmir (306187:A:3)", () => {
  const scene = (attached: readonly { code: string; host: string }[]) => ({ heroes: [{ code: ARAGORN, seat: 0 }, { code: DUNEDAIN, seat: 0 }], attached });
  const titles = [{ code: TITLE, host: ARAGORN }, { code: TITLE_B, host: ARAGORN }, { code: ESTEL, host: ARAGORN }];
  const readyOne = (run: Run, tab: ReturnType<typeof table>): Run => {
    const used1 = used(run, tab, idsOf(tab, ARAGORN), "306183:action:1");
    return used1.state.window?.kind === "choose" ? choose(used1, options(used1.state)[0] ?? "", tab) : used1;
  };

  // "Replace each instance of 'once per phase' or 'once per round' in the attached character's text box with 'twice per ...'": Aragorn's Action (Limit once per round) is used twice a round, a third time is refused;
  // without Elendilmir the second use is refused.
  lineSpec("306187:A:3", "Elendilmir: the attached hero's once per round limit becomes twice per round", (effects) => {
    const tab = table(effects, scene([...titles, { code: ELENDILMIR, host: ARAGORN }]));
    const tired = exhausted(tab, idsOf(tab, TITLE), idsOf(tab, TITLE_B), idsOf(tab, ESTEL));
    let run = readyOne(begin(tired.state), tired);
    expect(triggers(run.state, tired)).toContain("306183:action:1");
    run = readyOne(run, tired);
    expect(triggers(run.state, tired)).not.toContain("306183:action:1");
    // After the round ends (a real reset) both uses are back.
    const next = endRound(run.state, tired);
    const again = exhausted({ ...tired, state: next.state }, idsOf(tab, TITLE), idsOf(tab, TITLE_B), idsOf(tab, ESTEL));
    expect(triggers(again.state, again)).toContain("306183:action:1");
    const plain = table(effects, scene(titles));
    const plainTired = exhausted(plain, idsOf(plain, TITLE), idsOf(plain, TITLE_B), idsOf(plain, ESTEL));
    const once = readyOne(begin(plainTired.state), plainTired);
    expect(triggers(once.state, plainTired)).not.toContain("306183:action:1");
  });
});

describe("Elendilmir (306187:A:3), uses before it is attached", () => {
  const titles = [{ code: TITLE, host: ARAGORN }, { code: TITLE_B, host: ARAGORN }, { code: ESTEL, host: ARAGORN }];
  const readyOne = (run: Run, tab: ReturnType<typeof table>): Run => {
    const used1 = used(run, tab, idsOf(tab, ARAGORN), "306183:action:1");
    return used1.state.window?.kind === "choose" ? choose(used1, options(used1.state)[0] ?? "", tab) : used1;
  };

  // rr.limits: a use made before Elendilmir joined counts toward the new 2: Aragorn's Action is used once, Elendilmir is played and attached by its own Action, one more use is offered and a third is refused.
  it("306187:A:3 Elendilmir: an earlier use counts toward the doubled limit", () => {
    const tab = table(EFFECTS, { heroes: [{ code: ARAGORN, seat: 0 }, { code: DUNEDAIN, seat: 0 }], attached: titles, hand: [{ code: ELENDILMIR, seat: 0 }], deck: [SHADE, LOCATION, SHADE] });
    const tired = exhausted(tab, idsOf(tab, TITLE), idsOf(tab, TITLE_B), idsOf(tab, ESTEL));
    let run = readyOne(begin(tired.state), tired);
    expect(triggers(run.state, tired)).not.toContain("306183:action:1");
    run = play(run, tired, idsOf(tired, ELENDILMIR), "staging");
    run = used(run, tired, idsOf(tired, ELENDILMIR), "306187:action:1");
    expect(run.state.cards[idsOf(tired, ELENDILMIR)]).toMatchObject({ zone: "play", host: idsOf(tired, ARAGORN) });
    expect(triggers(run.state, tired)).toContain("306183:action:1");
    run = readyOne(run, tired);
    expect(triggers(run.state, tired)).not.toContain("306183:action:1");
  });

  // The phase branch: Gilraen's "Limit once per phase" reads "twice per phase" with Elendilmir on her, so two enemies are worked in one combat phase and a third use is refused.
  it("306182:A:2 Elendilmir: a once per phase limit becomes twice per phase", () => {
    const tab = table(EFFECTS, { heroes: [{ code: GILRAEN, seat: 0 }, { code: DUNEDAIN, seat: 0 }], attached: [{ code: ELENDILMIR, host: GILRAEN }], engaged: [{ code: BRUTE, seat: 0 }, { code: BRUTE, seat: 0 }], deck: [SHADE, SHADE, SHADE, SHADE], playerDeck: Array.from({ length: 3 }, () => ({ code: CARD, seat: 0 })) });
    const [first, second] = tab.ids[BRUTE] ?? [];
    let run = combat(tab.state, tab);
    for (const brute of [first ?? "", second ?? ""]) {
      expect(triggers(run.state, tab)).toContain("306182:action:1");
      run = used(run, tab, idsOf(tab, GILRAEN), "306182:action:1");
      // The enemy is asked for while two hold a facedown card; the last one is taken without asking.
      if (options(run.state).includes(brute)) run = choose(run, brute, tab);
      run = choose(run, "stop", tab);
    }
    expect(triggers(run.state, tab)).not.toContain("306182:action:1");
  });
});

describe("Andúril (306191:A:1, A:2, A:3)", () => {
  const scene = (extra: object = {}) => ({ heroes: [{ code: ARAGORN, seat: 0 }, { code: MANY, seat: 0 }, { code: DUNEDAIN, seat: 0 }, { code: NOBLE, seat: 0 }], attached: [{ code: ELESSAR, host: ARAGORN }], hand: [{ code: ANDURIL, seat: 0 }], ...extra });

  // "Attach to a hero with 4 or more Traits.": Aragorn with Elessar (Dúnedain, Ranger, Gondor, Noble) and the hero with four printed Traits are hosts; Aragorn without Elessar (2), the Dúnedain hero (1) and the Noble hero (1) are not.
  lineSpec("306191:A:1", "Andúril: attaches to a hero with 4 or more Traits, the gained ones counting", (effects) => {
    const tab = table(effects, scene());
    expect(hosts(tab, idsOf(tab, ANDURIL))).toEqual([idsOf(tab, ARAGORN), idsOf(tab, MANY)].sort());
    const bare = table(effects, scene({ attached: [] }));
    expect(hosts(bare, idsOf(bare, ANDURIL))).toEqual([idsOf(bare, MANY)]);
  });

  // "Restricted. If attached hero is Aragorn, he gains a Leadership resource icon.": Aragorn (neutral) gains Leadership with Andúril; the other host does not.
  lineSpec("306191:A:2", "Andúril: Aragorn gains a Leadership resource icon", (effects) => {
    // Aragorn holds three Titles (Healer, Noldor, Warrior give him five Traits) of lore, spirit and tactics, and none of Leadership.
    const tab = table(effects, scene({ attached: [{ code: RENEWER, host: ARAGORN }, { code: ESTEL, host: ARAGORN }, { code: CHIEFTAIN, host: ARAGORN }] }));
    const [aragorn, many] = [idsOf(tab, ARAGORN), idsOf(tab, MANY)];
    const before = spheresOf(syncConstants(tab.state, tab.ctx), aragorn, null, tab.ctx);
    expect(before).not.toContain("leadership");
    const onAragorn = syncConstants(play(begin(tab.state), tab, idsOf(tab, ANDURIL), aragorn).state, tab.ctx);
    expect(spheresOf(onAragorn, aragorn, null, tab.ctx)).toContain("leadership");
    const onMany = syncConstants(play(begin(tab.state), tab, idsOf(tab, ANDURIL), many).state, tab.ctx);
    expect(spheresOf(onMany, aragorn, null, tab.ctx)).not.toContain("leadership");
    expect(spheresOf(onMany, many, "spirit", tab.ctx)).toEqual(["spirit"]);
  });

  // "Attached hero gets +1 Willpower, +1 Attack, and +1 Defense.": Aragorn's printed 2 each become 3.
  lineSpec("306191:A:3", "Andúril: the attached hero gets +1 Willpower, +1 Attack and +1 Defense", (effects) => {
    const tab = table(effects, scene());
    const many = idsOf(tab, MANY);
    const before = (["willpower", "attack", "defense"] as const).map((which) => stat(tab.state, tab, many, which));
    const run = play(begin(tab.state), tab, idsOf(tab, ANDURIL), many);
    const synced = syncConstants(run.state, tab.ctx);
    expect((["willpower", "attack", "defense"] as const).map((which) => stat(synced, tab, many, which))).toEqual(before.map((value) => value + 1));
    expect(stat(synced, tab, idsOf(tab, DUNEDAIN), "attack")).toBe(before[1]);
  });

  // The Traits are checked as it enters play only: when Elessar leaves, Andúril stays on Aragorn (rr.attachment-cards). A test-local event discards Elessar through the engine (the Discard verb), so the host loses Gondor and Noble for real.
  it("306191:A:1 Andúril: a Trait lost later does not discard it", () => {
    const discardElessar: Effect = {
      id: "ev:action:1",
      cardCode: EVENT,
      lines: ["fixture:A:3"],
      timing: "action",
      cost: { kind: "playEvent" },
      instructions: [{ verb: "Pick", pick: { type: "attachment", control: "any", names: ["Elessar"] } }, { verb: "Discard", target: { kind: "picked" } }],
    };
    const tab = table([...EFFECTS, discardElessar], scene({ heroes: [...scene().heroes, { code: PLAIN, seat: 0 }], hand: [{ code: ANDURIL, seat: 0 }, { code: EVENT, seat: 0 }] }));
    const [aragorn, elessar, anduril] = [idsOf(tab, ARAGORN), idsOf(tab, ELESSAR), idsOf(tab, ANDURIL)];
    let run = play(begin(tab.state), tab, anduril, aragorn);
    expect(hasTrait(run.state, aragorn, "Gondor", tab.ctx)).toBe(true);
    run = play(run, tab, idsOf(tab, EVENT));
    expect(run.state.cards[elessar]?.zone).toBe("discard");
    expect(run.state.cards[aragorn]?.attachments).not.toContain(elessar);
    expect(hasTrait(run.state, aragorn, "Gondor", tab.ctx)).toBe(false);
    // Aragorn has 2 Traits again, fewer than 4, and Andúril is still on him.
    expect(run.state.cards[anduril]).toMatchObject({ zone: "play", host: aragorn });
    expect(run.state.cards[aragorn]?.attachments).toContain(anduril);
  });
});

describe("A Fair Exchange (306184:A:1)", () => {
  // A unique ally of the hand whose title a card in play has, and a deck with unique cards of other titles (and a copy of the discarded one and a card that is not unique).
  const scene = (extra: object = {}) => ({
    heroes: [{ code: NOBLE, seat: 0 }],
    allies: [{ code: UNIQ_TWIN, seat: 0 }],
    hand: [{ code: EXCHANGE, seat: 0 }, { code: UNIQ, seat: 0 }],
    playerDeck: [CARD, OTHER_UNIQ, UNIQ_THREE, UNIQ, CARD].map((code) => ({ code, seat: 0 })),
    ...extra,
  });

  // "Action: Discard a unique card from your hand that shares a title with a card in play to search your deck for a different unique card and add it to your hand. Shuffle your deck.":
  // the unique ally of the hand is discarded; the deck offers the unique cards of other titles (not the copy of the discarded one, not the card that is not unique); the chosen one joins the hand and the deck is shuffled.
  lineSpec("306184:A:1", "A Fair Exchange: discards a unique card that shares a title with a card in play to search for a different unique card", (effects) => {
    const tab = table(effects, scene());
    const [exchange, discarded] = [idsOf(tab, EXCHANGE), idsOf(tab, UNIQ)];
    let run = play(begin(tab.state), tab, exchange);
    expect(run.state.cards[discarded]?.zone).toBe("discard");
    expect(codesOf(run.state, options(run.state))).toEqual([OTHER_UNIQ, UNIQ_THREE].sort());
    const pick = options(run.state).find((id) => run.state.cards[id]?.code === UNIQ_THREE) ?? "";
    run = choose(run, pick, tab);
    expect(run.state.cards[pick]?.zone).toBe("hand");
    expect(run.state.seats[0]?.deck).toHaveLength(4);
    expect(run.state.cards[exchange]?.zone).toBe("discard");
  });

  // Not playable without a unique card in the hand that shares a title with a card in play (here the twin is gone), or without a unique card to find in the deck.
  it("306184:A:1 A Fair Exchange: not playable without a card to discard or a card to find", () => {
    const tab = table(EFFECTS, scene());
    expect(playRefusal(tab.state, tab, EXCHANGE)).toBeNull();
    const noTwin = table(EFFECTS, scene({ allies: [] }));
    expect(playRefusal(noTwin.state, noTwin, EXCHANGE)).not.toBeNull();
    const noUnique = table(EFFECTS, scene({ playerDeck: [CARD, CARD].map((code) => ({ code, seat: 0 })) }));
    expect(playRefusal(noUnique.state, noUnique, EXCHANGE)).not.toBeNull();
    const notUnique = table(EFFECTS, scene({ hand: [{ code: EXCHANGE, seat: 0 }, { code: CARD, seat: 0 }], allies: [{ code: CARD, seat: 0 }] }));
    expect(playRefusal(notUnique.state, notUnique, EXCHANGE)).not.toBeNull();
  });

  // rr.triggered-ability: no play that cannot change the game. A deck whose only unique cards share the title of the one to discard has nothing to find, so the event is not played and its cost is not paid.
  it("306184:A:1 A Fair Exchange: not playable when the deck holds only unique cards of the discarded title", () => {
    const only = table(EFFECTS, scene({ playerDeck: [CARD, UNIQ, CARD].map((code) => ({ code, seat: 0 })) }));
    expect(playRefusal(only.state, only, EXCHANGE)).not.toBeNull();
    // A second discardable card of another title makes the pair: the deck's one unique card then differs from it.
    const pair = table(EFFECTS, scene({ playerDeck: [CARD, UNIQ, CARD].map((code) => ({ code, seat: 0 })), hand: [{ code: EXCHANGE, seat: 0 }, { code: UNIQ, seat: 0 }, { code: OTHER_UNIQ, seat: 0 }], allies: [{ code: UNIQ_TWIN, seat: 0 }, { code: OTHER_UNIQ, seat: 0 }] }));
    expect(playRefusal(pair.state, pair, EXCHANGE)).toBeNull();
  });
});
