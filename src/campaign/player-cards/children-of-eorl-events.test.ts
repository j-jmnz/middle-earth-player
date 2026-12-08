// Rules: rr.action, rr.response, rr.search, rr.then, rr.play-and-put-into-play, rr.attachment-cards, rr.setup (data/rules/entries.json).
// The Children of Eorl events and contract (A Long-extended Party, fan-made: docs/brief.md, Fan-made content), written from their printed lines
// (data/printed/player-cards.json, read against the publisher's pictures): Open the Gates 300006:A:1, Wealth of Adventure 300007:A:1, Feast of
// Plenty 300008:A:1 and A:2, It Should Be Spared 300011:A:1, Spring the Trap 300012:A:1, Live Bait 300018:A:1 and A:2, Worthy of Remembrance
// 300019:A:1, Need Brooks No Delay 300020:A:1 and A:2, The Last Alliance 300085:A:2.
import { beforeAll, describe, expect, it } from "vitest";

import type { Effect } from "../../catalog/boundary.ts";
import { EFFECTS } from "../../effects/index.ts";
import { definePrinted } from "../../rules/core/printed.ts";
import { shuffleIds } from "../../rules/core/seed.ts";
import { updateCard } from "../../rules/core/state.ts";
import { fixtureDefinition } from "../../rules/core/test-fixture.ts";
import { reduce, startScenario } from "../../rules/engine/reduce.ts";
import { textBlank } from "../../rules/families/attachments/hold.ts";
import { SIDE_CARDS } from "../../rules/families/sidequests/fixture.ts";
import { starterBase, refusal } from "../../../test/scenarios/a-shadow-of-the-past/starter-scene.ts";
import { loadPrinted } from "../../../test/harness/catalog.ts";
import { lineSpec } from "../../../test/harness/line-spec.ts";
import { type Run, type Table, begin, idsOf, send } from "../../../test/harness/scene.ts";
import { canPlay, choices, combat, endRound, fillers, passAll, passWhile, play, playerTableFor, playRefusal, sendUnledgered, triggers } from "../../../test/harness/player-table.ts";

const INGOLD = "300001";
const CELADOR = "300002";
const THENGEL = "300003";
const HERUBRAND = "300004";
const BOWMAN = "300005";
const GATES = "300006";
const WEALTH = "300007";
const FEAST = "300008";
const SPARED = "300011";
const SPRING = "300012";
const THEODWYN = "300015";
const BAIT = "300018";
const WORTHY = "300019";
const BROOKS = "300020";
const ALLIANCE = "300085";
// Core: Guard of the Citadel (Gondor Warrior, cost 2), Snowbourn Scout (Rohan Scout), Silverlode Archer (Archer Silvan), Faramir (unique, cost
// 4), Northern Tracker (Dúnedain Ranger ally); Followed (a Trap attachment, Tactics, cost 1, played into your play area unattached).
const GUARD = "01013";
const SCOUT = "01016";
const SILVERLODE = "01017";
const FARAMIR = "01014";
const TRACKER = "01045";
const FOLLOWED = "17139";
// Campfire Tales (Leadership event, cost 1): "Action: Each player draws 1 card."
const CAMPFIRE = "02003";
const PAL = "pal";
const CARD = "card";
// Stand-in enemies that engage nobody: Frail (2 hit points), Lurker (9 hit points), and a unique Chief.
const FRAIL = "frail";
const LURKER = "lurker";
const CHIEF = "chief";

let base: Awaited<ReturnType<typeof starterBase>>;

const table = playerTableFor(() => base);

beforeAll(async () => {
  const starter = await starterBase();
  const codes = [INGOLD, CELADOR, THENGEL, HERUBRAND, BOWMAN, GATES, WEALTH, FEAST, SPARED, SPRING, THEODWYN, BAIT, WORTHY, BROOKS, ALLIANCE, GUARD, SCOUT, SILVERLODE, FARAMIR, TRACKER, FOLLOWED, CAMPFIRE];
  const cards = new Map([...starter.cards, ...(await loadPrinted(codes))]);
  cards.set(FRAIL, definePrinted({ code: FRAIL, name: "Frail", type: "enemy", threat: 2, engagementCost: 50, attack: 1, defense: 0, health: 2 }));
  cards.set(LURKER, definePrinted({ code: LURKER, name: "Lurker", type: "enemy", threat: 1, engagementCost: 50, attack: 1, defense: 0, health: 9 }));
  cards.set(CHIEF, definePrinted({ code: CHIEF, name: "Chief", type: "enemy", isUnique: true, threat: 1, engagementCost: 50, attack: 1, defense: 0, health: 9 }));
  base = { ...starter, cards };
});

const pick = (run: Run, tab: Table, optionId: string): Run => (run.state.window?.kind === "choose" ? send(run, { type: "Choose", optionId }, tab.ctx) : run);

describe("Open the Gates (300006:A:1)", () => {
  // Ingold (Gondor Warrior) and Herubrand (Rohan Warrior). The deck, top first: Silverlode Archer, Snowbourn Scout (Rohan only), Deeping
  // Bowman (Rohan Warrior), Guard of the Citadel (Gondor Warrior), a card, and a second Guard sixth.
  const gates = (effects: readonly Effect[]): Table =>
    table(effects, { heroes: [{ code: INGOLD, seat: 0 }, { code: HERUBRAND, seat: 0 }], hand: [{ code: GATES, seat: 0 }], playerDeck: [SILVERLODE, SCOUT, BOWMAN, GUARD, CARD, GUARD].map((code) => ({ code, seat: 0 })) });

  // "Action: Search the top 5 cards of your deck for an ally that shares a Trait with each of your heroes and put it into play. Shuffle your
  // deck. At the end of the phase, if that ally did not leave play, add it to your hand.": the Bowman and the first Guard share Warrior with
  // both heroes; the Scout shares a Trait with Herubrand only. The Bowman comes into play, and at the end of the planning phase it is in hand.
  lineSpec("300006:A:1", "Open the Gates: an ally from the top 5 that shares a Trait with each hero comes into play until the end of the phase", (effects) => {
    const tab = gates(effects);
    const bowman = idsOf(tab, BOWMAN);
    const cursor = tab.state.seedCursor;
    let run = play(begin(tab.state), tab, idsOf(tab, GATES));
    expect(choices(run.state, tab).sort()).toEqual([bowman, tab.ids[GUARD]?.[0] ?? ""].sort());
    run = send(run, { type: "Choose", optionId: bowman }, tab.ctx);
    expect(run.state.cards[bowman]?.zone).toBe("play");
    expect(run.state.seats[0]?.deck).toHaveLength(5);
    run = passAll(run, tab.ctx, { responses: true });
    expect(run.state.seedCursor).not.toBe(cursor);
    run = passWhile(run, tab, (now) => now.state.phase === "Planning", 20);
    expect(run.state.cards[bowman]?.zone).toBe("hand");
  });
});

describe("Wealth of Adventure (300007:A:1)", () => {
  // "Action: Search your deck for a card with the Skill trait and add it to your hand. Shuffle your deck.": Spring the Trap (Skill) is the
  // sixth card of the deck; it goes to the hand.
  lineSpec("300007:A:1", "Wealth of Adventure: a Skill card from the deck goes to the hand", (effects) => {
    const tab = table(effects, { heroes: [{ code: INGOLD, seat: 0 }], hand: [{ code: WEALTH, seat: 0 }], playerDeck: [...fillers(CARD, 5), { code: SPRING, seat: 0 }, ...fillers(CARD, 2)] });
    const spring = idsOf(tab, SPRING);
    const run = pick(play(begin(tab.state), tab, idsOf(tab, WEALTH)), tab, spring);
    expect(run.state.cards[spring]?.zone).toBe("hand");
    expect(run.state.seats[0]?.deck).toHaveLength(7);
  });
});

describe("Feast of Plenty (300008:A:1, A:2)", () => {
  // "Feast of Plenty's resource cost must be paid from a single hero's resource pool.": Ingold and the Pal (Leadership) with 2 each cannot pay
  // its 4 together; Ingold with 4 pays it alone.
  lineSpec("300008:A:1", "Feast of Plenty: its cost is paid from a single hero's pool", (effects) => {
    const tab = table(effects, { heroes: [{ code: INGOLD, seat: 0 }, { code: PAL, seat: 0 }], hand: [{ code: FEAST, seat: 0 }] }, 2);
    const [ingold, pal, feast] = [idsOf(tab, INGOLD), idsOf(tab, PAL), idsOf(tab, FEAST)];
    expect(refusal(tab.state, { type: "PlayCard", cardId: feast, payments: [{ heroId: ingold, amount: 2 }, { heroId: pal, amount: 2 }] }, tab.ctx)).not.toBeNull();
    const run = send(begin(updateCard(tab.state, ingold, { resources: 4 })), { type: "PlayCard", cardId: feast, payments: [{ heroId: ingold, amount: 4 }] }, tab.ctx);
    expect(run.state.window?.kind).toBe("choose");
    expect(run.state.cards[ingold]?.resources).toBe(0);
    expect(run.state.cards[pal]?.resources).toBe(2);
  });

  // Two players: Ingold, Thengel and Herubrand for the first, the Pal for the second; every hero is exhausted. Ingold pays the 4.
  const feast = (effects: readonly Effect[]): Table => {
    const tab = table(effects, { seats: 2, heroes: [{ code: INGOLD, seat: 0 }, { code: THENGEL, seat: 0 }, { code: HERUBRAND, seat: 0 }, { code: PAL, seat: 1 }], hand: [{ code: FEAST, seat: 0 }, { code: FEAST, seat: 0 }] }, 4);
    const heroes = [INGOLD, THENGEL, HERUBRAND, PAL].map((code) => idsOf(tab, code));
    return { ...tab, state: heroes.reduce((state, id) => updateCard(state, id, { exhausted: true }), tab.state) };
  };

  // "Action: Ready up to 3 heroes and add 1 resource to each of their resource pools.": Thengel, Herubrand and the second player's Pal are
  // chosen; each is readied with 1 more resource. Ingold, who paid, stays exhausted.
  lineSpec("300008:A:2", "Feast of Plenty: ready up to 3 heroes and add 1 resource to each", (effects) => {
    const tab = feast(effects);
    const [ingold, thengel, herubrand, pal] = [INGOLD, THENGEL, HERUBRAND, PAL].map((code) => idsOf(tab, code));
    let run = play(begin(tab.state), tab, tab.ids[FEAST]?.[0] ?? "");
    expect(choices(run.state, tab)).toEqual(expect.arrayContaining([thengel, herubrand, pal]));
    for (const hero of [thengel, herubrand, pal]) run = send(run, { type: "Choose", optionId: hero }, tab.ctx);
    for (const hero of [thengel, herubrand, pal]) expect(run.state.cards[hero]).toMatchObject({ exhausted: false, resources: 4 + 1 });
    expect(run.state.cards[ingold]).toMatchObject({ exhausted: true, resources: 0 });
  });

  // "Only 1 copy of Feast of Plenty can be played by the players each round.": the second copy cannot be played (Thengel, readied, has 5).
  it("300008:A:2 Feast of Plenty: only 1 copy each round", () => {
    const tab = feast(EFFECTS);
    let run = play(begin(tab.state), tab, tab.ids[FEAST]?.[0] ?? "");
    for (let guard = 0; guard < 3 && run.state.window?.kind === "choose"; guard += 1) run = send(run, { type: "Choose", optionId: choices(run.state, tab).find((id) => id !== "done") ?? "done" }, tab.ctx);
    expect(canPlay(run.state, tab, tab.ids[FEAST]?.[1] ?? "")).toBe(false);
  });
});

describe("Live Bait (300018:A:1, A:2)", () => {
  // Herubrand (Tactics) and Celador (Lore); Followed waits unattached in the player's play area; the Frail and the unique Chief are in the
  // staging area.
  const bait = (effects: readonly Effect[], trap = true, hand: readonly string[] = []): Table =>
    table(effects, {
      heroes: [{ code: HERUBRAND, seat: 0 }, { code: CELADOR, seat: 0 }],
      allies: trap ? [{ code: FOLLOWED, seat: 0 }] : [],
      staging: [FRAIL, CHIEF],
      hand: [BAIT, ...hand].map((code) => ({ code, seat: 0 })),
    });

  // "Play only if you control an unattached Trap attachment.": with Followed it can be played, without it not.
  lineSpec("300018:A:1", "Live Bait: play only if you control an unattached Trap attachment", (effects) => {
    const tab = bait(effects, false);
    expect(playRefusal(tab.state, tab, BAIT)).not.toBeNull();
    const ready = bait(effects);
    expect(canPlay(ready.state, ready, idsOf(ready, BAIT))).toBe(true);
  });

  // "Action: Choose a non-unique enemy in play. Until the end of the round, treat the chosen enemy's printed text box as if it were blank (except
  // for Traits). Then, attach an unattached Trap attachment you control to that enemy.": the Frail is chosen (the unique Chief is not offered);
  // its text box is blank, and Followed is attached to it.
  lineSpec("300018:A:2", "Live Bait: blank a non-unique enemy's text box, then attach an unattached Trap to it", (effects) => {
    const tab = bait(effects);
    const [frail, followed] = [idsOf(tab, FRAIL), idsOf(tab, FOLLOWED)];
    let run = play(begin(tab.state), tab, idsOf(tab, BAIT));
    if (run.state.window?.kind === "choose") expect(choices(run.state, tab)).toEqual([frail]);
    run = pick(pick(run, tab, frail), tab, followed);
    expect(textBlank(run.state, frail, tab.ctx.cards)).toBe(true);
    expect(run.state.cards[followed]?.host).toBe(frail);
  });

  // "Until the end of the round": the Frail's text box is back once the round ends; Followed stays attached.
  it("300018:A:2 Live Bait: the text box is blank until the end of the round", () => {
    const tab = bait(EFFECTS);
    const [frail, followed] = [idsOf(tab, FRAIL), idsOf(tab, FOLLOWED)];
    const run = pick(pick(play(begin(tab.state), tab, idsOf(tab, BAIT)), tab, frail), tab, followed);
    const ended = passAll(endRound(passAll(run, tab.ctx, { responses: true }).state, tab), tab.ctx, { responses: true });
    expect(ended.state.phase).not.toBe("End of round");
    expect(textBlank(ended.state, frail, tab.ctx.cards)).toBe(false);
    expect(ended.state.cards[followed]?.host).toBe(frail);
  });
});

describe("It Should Be Spared (300011:A:1), Spring the Trap (300012:A:1)", () => {
  // Live Bait attaches Followed to the Frail; Celador (Lore) pays for the Responses. In hand: Live Bait, It Should Be Spared, Spring the Trap,
  // Northern Tracker (Ranger) and Snowbourn Scout (not a Ranger).
  const sprung = (effects: readonly Effect[]): { tab: Table; run: Run } => {
    const tab = table(effects, {
      heroes: [{ code: HERUBRAND, seat: 0 }, { code: CELADOR, seat: 0 }],
      allies: [{ code: FOLLOWED, seat: 0 }],
      staging: [FRAIL],
      hand: [BAIT, SPARED, SPRING, TRACKER, SCOUT].map((code) => ({ code, seat: 0 })),
    });
    const run = pick(pick(play(begin(tab.state), tab, idsOf(tab, BAIT)), tab, idsOf(tab, FRAIL)), tab, idsOf(tab, FOLLOWED));
    expect(run.state.cards[idsOf(tab, FOLLOWED)]?.host).toBe(idsOf(tab, FRAIL));
    return { tab, run };
  };
  const respond = (run: Run, tab: Table, code: string, effectId: string): Run => {
    const card = idsOf(tab, code);
    const payments = code === SPRING ? [{ heroId: idsOf(tab, CELADOR), amount: 2 }] : [];
    return send(run, { type: "Trigger", cardId: card, effectId, payments }, tab.ctx);
  };

  // "Response: After a Trap card you control attaches to an enemy, return it to your hand. Then, play it from your hand for no cost.":
  // Followed goes back to the hand and is played again for no cost, unattached in the play area; Herubrand's 6 resources are untouched.
  lineSpec("300011:A:1", "It Should Be Spared: return the attached Trap to your hand, then play it for no cost", (effects) => {
    const { tab, run: attached } = sprung(effects);
    const followed = idsOf(tab, FOLLOWED);
    expect(triggers(attached.state, tab)).toContain("300011:response:1");
    const run = respond(attached, tab, SPARED, "300011:response:1");
    expect(run.state.cards[followed]).toMatchObject({ zone: "play", host: null });
    expect(run.state.cards[idsOf(tab, HERUBRAND)]?.resources).toBe(6);
  });

  // "Response: After a Trap card you control attaches to an enemy, put a Ranger ally into play from your hand.": Celador pays 2; the Northern
  // Tracker comes into play, the Scout (not a Ranger) is not offered.
  lineSpec("300012:A:1", "Spring the Trap: after a Trap attaches to an enemy, put a Ranger ally into play from your hand", (effects) => {
    const { tab, run: attached } = sprung(effects);
    expect(triggers(attached.state, tab)).toContain("300012:response:1");
    let run = respond(attached, tab, SPRING, "300012:response:1");
    if (run.state.window?.kind === "choose") expect(choices(run.state, tab)).toEqual([idsOf(tab, TRACKER)]);
    run = pick(run, tab, idsOf(tab, TRACKER));
    expect(run.state.cards[idsOf(tab, TRACKER)]?.zone).toBe("play");
    expect(run.state.cards[idsOf(tab, SCOUT)]?.zone).toBe("hand");
    expect(run.state.cards[idsOf(tab, CELADOR)]?.resources).toBe(6 - 2);
  });
});

describe("Worthy of Remembrance (300019:A:1)", () => {
  // Herubrand (Tactics) with the Snowbourn Scout (Rohan, not unique) and Théodwyn (Rohan, unique); the Lurker (9 hit points) is in the staging area.
  const worthy = (effects: readonly Effect[]): Table =>
    table(effects, { heroes: [{ code: HERUBRAND, seat: 0 }], allies: [{ code: SCOUT, seat: 0 }, { code: THEODWYN, seat: 0 }], staging: [LURKER], hand: [WORTHY, WORTHY].map((code) => ({ code, seat: 0 })), playerDeck: fillers(CARD, 2) });
  const discarding = (run: Run, tab: Table, index: number, ally: string): Run => pick(pick(play(run, tab, tab.ids[WORTHY]?.[index] ?? ""), tab, ally), tab, idsOf(tab, LURKER));

  // "Combat Action: Discard a Rohan ally you control to choose an enemy. Deal 2 damage to that enemy (4 damage instead if the ally was unique).":
  // the Scout is discarded for 2 damage, then Théodwyn for 4 more.
  lineSpec("300019:A:1", "Worthy of Remembrance: discard a Rohan ally to deal 2 damage to an enemy, 4 if the ally was unique", (effects) => {
    const tab = worthy(effects);
    let run = discarding(combat(tab.state, tab), tab, 0, idsOf(tab, SCOUT));
    expect(run.state.cards[idsOf(tab, SCOUT)]?.zone).toBe("discard");
    expect(run.state.cards[idsOf(tab, LURKER)]?.damage).toBe(2);
    run = discarding(run, tab, 1, idsOf(tab, THEODWYN));
    expect(run.state.cards[idsOf(tab, THEODWYN)]?.zone).toBe("discard");
    expect(run.state.cards[idsOf(tab, LURKER)]?.damage).toBe(2 + 4);
  });

  // "to choose an enemy": with no enemy in play it cannot be played, so no ally is discarded for nothing.
  it("300019:A:1 Worthy of Remembrance: not played with no enemy to choose", () => {
    const tab = table(EFFECTS, { heroes: [{ code: HERUBRAND, seat: 0 }], allies: [{ code: SCOUT, seat: 0 }], hand: [{ code: WORTHY, seat: 0 }], playerDeck: fillers(CARD, 2) });
    expect(canPlay(combat(tab.state, tab).state, tab, idsOf(tab, WORTHY))).toBe(false);
  });

  // "Combat Action": it cannot be played in the planning phase.
  it("300019:A:1 Worthy of Remembrance: only in the combat phase", () => {
    const tab = worthy(EFFECTS);
    expect(canPlay(tab.state, tab, tab.ids[WORTHY]?.[0] ?? "")).toBe(false);
  });
});

describe("Need Brooks No Delay (300020:A:1, A:2)", () => {
  // Herubrand (Tactics), Thengel (Rohan) and Ingold (Gondor) with 6 resources each. The deck, top first: Guard of the Citadel (cost 2), Faramir
  // (unique, cost 4), Théodwyn (unique, cost 3), seven cards, and a Snowbourn Scout eleventh.
  const brooks = (effects: readonly Effect[]): Table =>
    table(effects, {
      heroes: [{ code: HERUBRAND, seat: 0 }, { code: THENGEL, seat: 0 }, { code: INGOLD, seat: 0 }],
      hand: [{ code: BROOKS, seat: 0 }],
      playerDeck: [GUARD, FARAMIR, THEODWYN, ...Array.from({ length: 7 }, () => CARD), SCOUT].map((code) => ({ code, seat: 0 })),
    });

  // "Reduce the cost to play Need Brooks No Delay by 1 for each Rohan hero you control.": Herubrand and Thengel are Rohan; Herubrand pays 4 - 2.
  lineSpec("300020:A:1", "Need Brooks No Delay: 1 less to play for each Rohan hero you control", (effects) => {
    const tab = brooks(effects);
    const run = pick(play(begin(tab.state), tab, idsOf(tab, BROOKS)), tab, "nonUnique");
    expect(run.state.cards[idsOf(tab, HERUBRAND)]?.resources).toBe(6 - 2);
  });

  // "Planning Action: Search the top 10 cards of your deck for a card with printed cost 2 or less (3 or less if it is unique) and set it aside.
  // Shuffle your deck. Then, play the set aside card for no cost as if it were in your hand.": the unique Théodwyn (3) is played for no cost;
  // Faramir (4) is not offered, nor the Scout (eleventh). With the other option the Guard (2) is played.
  lineSpec("300020:A:2", "Need Brooks No Delay: play a card of cost 2 or less, 3 if unique, from the top 10 for no cost", (effects) => {
    const tab = brooks(effects);
    const cursor = tab.state.seedCursor;
    let run = play(begin(tab.state), tab, idsOf(tab, BROOKS));
    expect(choices(run.state, tab).sort()).toEqual(["nonUnique", "unique"]);
    run = passAll(pick(send(run, { type: "Choose", optionId: "unique" }, tab.ctx), tab, idsOf(tab, THEODWYN)), tab.ctx, { responses: true });
    expect(run.state.cards[idsOf(tab, THEODWYN)]?.zone).toBe("play");
    expect(run.state.cards[idsOf(tab, FARAMIR)]?.zone).toBe("deck");
    expect(run.state.cards[idsOf(tab, THENGEL)]?.resources).toBe(6);
    expect(run.state.seedCursor).not.toBe(cursor);
    const other = pick(send(play(begin(tab.state), tab, idsOf(tab, BROOKS)), { type: "Choose", optionId: "nonUnique" }, tab.ctx), tab, idsOf(tab, GUARD));
    expect(other.state.cards[idsOf(tab, GUARD)]?.zone).toBe("play");
    expect(other.state.cards[idsOf(tab, SCOUT)]?.zone).toBe("deck");
  });

  // "set it aside. Shuffle your deck. Then, play the set aside card": Campfire Tales (each player draws 1 card) is played after the shuffle,
  // so its draw takes the top card of the shuffled deck, not the Guard that was on top before.
  it("300020:A:2 Need Brooks No Delay: the played card's draw comes after the shuffle", () => {
    const made = table(EFFECTS, {
      heroes: [{ code: HERUBRAND, seat: 0 }, { code: THENGEL, seat: 0 }],
      hand: [{ code: BROOKS, seat: 0 }],
      playerDeck: [GUARD, SCOUT, CAMPFIRE, ...Array.from({ length: 8 }, () => CARD)].map((code) => ({ code, seat: 0 })),
    });
    // The seed cursor is moved on to a point where the shuffle changes the top card.
    const tab = { ...made, state: { ...made.state, seedCursor: 5 } };
    const campfire = idsOf(tab, CAMPFIRE);
    const rest = (tab.state.seats[0]?.deck ?? []).filter((id) => id !== campfire);
    const shuffled = shuffleIds(rest, tab.state.seed, tab.state.seedCursor).ids;
    expect(shuffled[0]).not.toBe(rest[0]);
    // Only the non-unique option has a card, so the option is not asked; the card is.
    let run = play(begin(tab.state), tab, idsOf(tab, BROOKS));
    expect(choices(run.state, tab)).toContain(campfire);
    // Campfire Tales has no ledger entry, so its draw goes through sendUnledgered.
    run = passAll(sendUnledgered(run, { type: "Choose", optionId: campfire }, tab.ctx), tab.ctx, { responses: true });
    expect(run.state.cards[campfire]?.zone).toBe("discard");
    expect(run.state.seats[0]?.hand).toEqual([shuffled[0]]);
  });

  // "Planning Action": it cannot be played in the combat phase.
  it("300020:A:2 Need Brooks No Delay: only in the planning phase", () => {
    const tab = brooks(EFFECTS);
    expect(canPlay(combat(tab.state, tab).state, tab, idsOf(tab, BROOKS))).toBe(false);
  });
});

describe("The Last Alliance (300085:A:2)", () => {
  // "Setup: Flip this card over.": a deck with the contract starts the game with it on side B.
  lineSpec("300085:A:2", "The Last Alliance: Setup flips it over", (effects) => {
    const cards = new Map([...SIDE_CARDS, ...base.cards]);
    const gameCtx = { effects, cards };
    const opened = startScenario(
      { seatCount: 1, seed: 4, threatModifier: 0, definition: fixtureDefinition(["stage"]), seats: [{ heroes: [HERUBRAND], deck: [ALLIANCE, ...Array.from({ length: 12 }, () => CARD)] }], encounterDeck: [], questDeck: ["stage"] },
      gameCtx,
    );
    const kept = reduce(opened, { type: "Keep" }, gameCtx);
    const state = kept.ok ? kept.state : opened;
    expect(Object.values(state.cards).find((card) => card.code === ALLIANCE)?.face).toBe("B");
  });
});
