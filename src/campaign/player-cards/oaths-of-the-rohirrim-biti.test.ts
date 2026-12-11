// Rules: rr.action, rr.cost, rr.limits, rr.shadow-effects, rr.step-6-2, rr.step-6-4-2, rr.setup, rr.then, rr.may (data/rules/entries.json).
// Gilraen (306182) and Aragorn (306183) of Blood in the Isen (A Long-extended Party, fan-made: docs/brief.md, Blood in the Isen player card readings), written from their printed lines (data/printed/player-cards.json).
// The table kit is test/player-cards/biti-kit.ts.
import { describe, expect, it } from "vitest";

import { EFFECTS } from "../../effects/index.ts";
import { lineSpec } from "../../../test/harness/line-spec.ts";
import { idsOf, type Run } from "../../../test/harness/scene.ts";
import { ARAGORN, BOOST, BRUTE, CARD, IMMUNE_BRUTE, DUNEDAIN, DUNEDAIN2, GILRAEN, ITEM, PLAIN, SHADE, TITLE, TITLE_B, STAR_BROOCH, started, startedSeats, table, used } from "../../../test/player-cards/biti-kit.ts";
import { combat, endRound, fillers, passAll, sendUnledgered, triggers } from "../../../test/harness/player-table.ts";
import { modifiedStat } from "../../rules/core/keywords.ts";
import { reduce } from "../../rules/engine/reduce.ts";
import { attachTo, shadowCards, spawn } from "../../rules/core/zones.ts";
import { spheresOf } from "../../rules/families/costs/pay.ts";
import { syncConstants } from "../../rules/interpret/constants.ts";
import type { ScenarioState } from "../../rules/core/state.ts";

const deckOf = (count: number) => Array.from({ length: count }, () => CARD);
const choose = (state: ScenarioState, optionId: string, ctx: Parameters<typeof reduce>[2]): ScenarioState => {
  const done = reduce(state, { type: "Choose", optionId }, ctx);
  if (!done.ok) throw new Error(`refused ${optionId}: ${done.reason}`);
  return done.state;
};
const willpowerOf = (state: ScenarioState, code: string, cards: Parameters<typeof modifiedStat>[3]): number => {
  const card = Object.values(state.cards).find((candidate) => candidate.code === code && candidate.zone === "heroes");
  return card ? modifiedStat(state, card, "willpower", cards) : -1;
};

describe("Gilraen (306182:A:1)", () => {
  const start = (effects: typeof EFFECTS, heroes: readonly string[]) => started(effects, heroes, deckOf(12));

  // "Setup: You may choose to give Gilraen -2 Willpower and up to 2 other Dúnedain heroes +2 Willpower until the end of the game.": her printed 2 becomes 0; the two Dúnedain heroes (any seat's, not herself) go from 2 to 4.
  lineSpec("306182:A:1", "Gilraen: setup gives her -2 Willpower and up to 2 other Dúnedain heroes +2", (effects) => {
    const asked = start(effects, [GILRAEN, DUNEDAIN, DUNEDAIN2]);
    expect(asked.state.window).toMatchObject({ kind: "choose", options: ["give", "keep"] });
    let state = choose(asked.state, "give", asked.ctx);
    const [first, second] = [idsOf({ ...asked, ids: idsByCode(state) }, DUNEDAIN), idsOf({ ...asked, ids: idsByCode(state) }, DUNEDAIN2)];
    state = choose(state, first, asked.ctx);
    state = choose(state, second, asked.ctx);
    expect(willpowerOf(state, GILRAEN, asked.ctx.cards)).toBe(0);
    expect(willpowerOf(state, DUNEDAIN, asked.ctx.cards)).toBe(4);
    expect(willpowerOf(state, DUNEDAIN2, asked.ctx.cards)).toBe(4);
  });

  // "up to 2" and "may": "done" after one hero gives +2 to that hero only; "keep" changes nothing.
  it("306182:A:1 Gilraen: up to 2 allows one hero, and keep gives nobody anything", () => {
    const asked = start(EFFECTS, [GILRAEN, DUNEDAIN, DUNEDAIN2]);
    const ids = idsByCode(asked.state);
    let state = choose(choose(asked.state, "give", asked.ctx), ids[DUNEDAIN]?.[0] ?? "", asked.ctx);
    state = choose(state, "done", asked.ctx);
    expect([willpowerOf(state, GILRAEN, asked.ctx.cards), willpowerOf(state, DUNEDAIN, asked.ctx.cards), willpowerOf(state, DUNEDAIN2, asked.ctx.cards)]).toEqual([0, 4, 2]);
    const kept = choose(asked.state, "keep", asked.ctx);
    expect([willpowerOf(kept, GILRAEN, asked.ctx.cards), willpowerOf(kept, DUNEDAIN, asked.ctx.cards)]).toEqual([2, 2]);
  });

  // The Dúnedain heroes may be any player's, and every seat's heroes are placed before a Setup runs: with the other Dúnedain hero under the second player, Gilraen's Setup (the first player's) still offers it and gives it +2.
  it.each([["first", [[GILRAEN, PLAIN], [DUNEDAIN]]], ["second", [[DUNEDAIN], [GILRAEN, PLAIN]]]] as const)("306182:A:1 Gilraen: gives Willpower to another player's Dúnedain hero (Gilraen's player is the %s)", (_order, seats) => {
    const asked = startedSeats(EFFECTS, seats, deckOf(12));
    expect(asked.state.window).toMatchObject({ kind: "choose", options: ["give", "keep"] });
    const other = idsByCode(asked.state)[DUNEDAIN]?.[0] ?? "";
    let state = choose(asked.state, "give", asked.ctx);
    state = choose(state, other, asked.ctx);
    if (state.window?.kind === "choose") state = choose(state, "done", asked.ctx);
    expect(willpowerOf(state, GILRAEN, asked.ctx.cards)).toBe(0);
    expect(willpowerOf(state, DUNEDAIN, asked.ctx.cards)).toBe(4);
  });

  // Star Brooch (09013:A:2, "cannot have its Willpower reduced") put on Gilraen after her Setup: while its hero is engaged with an enemy the -2 does not count (printed 2, +1 from the Brooch); with no enemy engaged the Brooch does nothing and she keeps her 0.
  it("306182:A:1 Gilraen: Star Brooch keeps her Willpower from being reduced while she is engaged", () => {
    const asked = startedSeats(EFFECTS, [[GILRAEN, DUNEDAIN]], deckOf(12));
    const ids = idsByCode(asked.state);
    let state = choose(choose(asked.state, "give", asked.ctx), ids[DUNEDAIN]?.[0] ?? "", asked.ctx);
    if (state.window?.kind === "choose") state = choose(state, "done", asked.ctx);
    const gilraen = ids[GILRAEN]?.[0] ?? "";
    const brooch = spawn(state, STAR_BROOCH, { zone: "play", seat: 0 });
    const attached = syncConstants(attachTo(brooch.state, brooch.id, gilraen), asked.ctx);
    const calm = modifiedStat(attached, attached.cards[gilraen]!, "willpower", asked.ctx.cards);
    const brute = spawn(attached, BRUTE, { zone: "engaged", seat: 0 });
    const engaged = syncConstants(brute.state, asked.ctx);
    expect(calm).toBe(0);
    expect(modifiedStat(engaged, engaged.cards[gilraen]!, "willpower", asked.ctx.cards)).toBe(3);
  });

  // The package is not offered when no other Dúnedain hero is in the game (it would only cost her 2 Willpower).
  it("306182:A:1 Gilraen: not offered without another Dúnedain hero", () => {
    const asked = start(EFFECTS, [GILRAEN, PLAIN]);
    expect(asked.state.window?.kind).not.toBe("choose");
    expect(willpowerOf(asked.state, GILRAEN, asked.ctx.cards)).toBe(2);
  });
});

// The ids of the cards of a state by code, in the shape a table keeps them.
function idsByCode(state: ScenarioState): Record<string, string[]> {
  const ids: Record<string, string[]> = {};
  for (const card of Object.values(state.cards)) (ids[card.code] ??= []).push(card.id);
  return ids;
}

describe("Gilraen (306182:A:2)", () => {
  const scene = (deck: readonly string[], extra: object = {}) => ({ heroes: [{ code: GILRAEN, seat: 0 }, { code: DUNEDAIN, seat: 0 }], engaged: [{ code: BRUTE, seat: 0 }], deck, playerDeck: fillers(CARD, 3), ...extra });
  const facesOf = (run: Run, enemy: string): string[] => shadowCards(run.state.cards[enemy]).map((id) => run.state.cards[id]?.face ?? "");

  // "Action: Turn a shadow card dealt to an enemy faceup. Then, you may deal that enemy 1 additional faceup shadow card to draw 1 card. (Limit once per phase.)": the shadow card the Brute holds turns faceup;
  // the player deals another one, faceup, and draws 1.
  lineSpec("306182:A:2", "Gilraen: turns a shadow card faceup, then may deal one more faceup to draw 1 card", (effects) => {
    const tab = table(effects, scene([BOOST, SHADE, SHADE]));
    const [gilraen, brute] = [idsOf(tab, GILRAEN), idsOf(tab, BRUTE)];
    let run = combat(tab.state, tab);
    expect(facesOf(run, brute)).toEqual(["down"]);
    expect(triggers(run.state, tab)).toContain("306182:action:1");
    const handBefore = run.state.seats[0]?.hand.length ?? 0;
    run = used(run, tab, gilraen, "306182:action:1");
    expect(facesOf(run, brute)).toEqual(["up"]);
    expect(run.state.window).toMatchObject({ kind: "choose", options: ["dealAndDraw", "stop"] });
    run = sendUnledgered(run, { type: "Choose", optionId: "dealAndDraw" }, tab.ctx);
    expect(facesOf(run, brute)).toEqual(["up", "up"]);
    expect(run.state.seats[0]?.hand.length).toBe(handBefore + 1);
  });

  // "you may": stopping after the first sentence turns the card and deals and draws nothing.
  it("306182:A:2 Gilraen: the player may stop after turning the card", () => {
    const tab = table(EFFECTS, scene([BOOST, SHADE, SHADE]));
    const brute = idsOf(tab, BRUTE);
    let run = used(combat(tab.state, tab), tab, idsOf(tab, GILRAEN), "306182:action:1");
    const handBefore = run.state.seats[0]?.hand.length ?? 0;
    run = sendUnledgered(run, { type: "Choose", optionId: "stop" }, tab.ctx);
    expect(facesOf(run, brute)).toEqual(["up"]);
    expect(run.state.seats[0]?.hand.length).toBe(handBefore);
  });

  // "Turning it faceup": nothing resolves then; the faceup Boost still resolves when the Brute attacks (rr.shadow-effects), so an undefended attack of 2 + 3 deals 5.
  it("306182:A:2 Gilraen: a card turned faceup resolves in the attack as it would have", () => {
    const tab = table(EFFECTS, scene([BOOST, SHADE, SHADE]));
    const dunedain = idsOf(tab, DUNEDAIN);
    let run = used(combat(tab.state, tab), tab, idsOf(tab, GILRAEN), "306182:action:1");
    run = sendUnledgered(run, { type: "Choose", optionId: "stop" }, tab.ctx);
    expect(run.state.cards[dunedain]?.damage ?? 0).toBe(0);
    run = passAll(run, tab.ctx);
    run = sendUnledgered(run, { type: "Undefended", heroId: dunedain }, tab.ctx);
    run = passAll(run, tab.ctx, { responses: true });
    expect(run.state.cards[dunedain]?.damage).toBe(5);
  });

  // "(Limit once per phase.)": a second Brute with a facedown shadow card in the same combat phase does not offer a second use; after the round ends, the next combat phase (a real reset) offers it again.
  it("306182:A:2 Gilraen: once per phase, offered again the next phase", () => {
    const tab = table(EFFECTS, scene([BOOST, SHADE, SHADE, SHADE, SHADE], { engaged: [{ code: BRUTE, seat: 0 }, { code: BRUTE, seat: 0 }] }));
    const [first, second] = tab.ids[BRUTE] ?? [];
    let run = used(combat(tab.state, tab), tab, idsOf(tab, GILRAEN), "306182:action:1");
    run = sendUnledgered(sendUnledgered(run, { type: "Choose", optionId: first ?? "" }, tab.ctx), { type: "Choose", optionId: "stop" }, tab.ctx);
    expect(facesOf(run, first ?? "").concat(facesOf(run, second ?? ""))).toContain("up");
    expect(triggers(run.state, tab)).not.toContain("306182:action:1");
    const later = endRound(run.state, tab);
    const again = combat(later.state, tab);
    expect(triggers(again.state, tab)).toContain("306182:action:1");
  });

  // No shadow card is dealt to the Brute (the encounter deck is empty): there is no facedown card, so the Action is not offered. (With one shadow card the Action turns it faceup and no other card is facedown: the once-per-phase test above.)
  it("306182:A:2 Gilraen: not offered without a facedown shadow card", () => {
    const tab = table(EFFECTS, scene([]));
    const run = combat(tab.state, tab);
    expect(shadowCards(run.state.cards[idsOf(tab, BRUTE)])).toEqual([]);
    expect(triggers(run.state, tab)).not.toContain("306182:action:1");
  });

  // The shadow cards are separate from the enemy (mec109.immune-to-player-card-effects): an enemy immune to player card effects is still offered, and its card turns faceup. The same pick without the widening (what any other player card has) leaves the enemy out.
  it("306182:A:2 Gilraen: works on the shadow card of an enemy immune to player card effects", () => {
    const tab = table(EFFECTS, scene([BOOST, SHADE, SHADE], { engaged: [{ code: IMMUNE_BRUTE, seat: 0 }] }));
    const immune = idsOf(tab, IMMUNE_BRUTE);
    let run = combat(tab.state, tab);
    expect(facesOf(run, immune)).toEqual(["down"]);
    expect(triggers(run.state, tab)).toContain("306182:action:1");
    run = used(run, tab, idsOf(tab, GILRAEN), "306182:action:1");
    expect(facesOf(run, immune)).toEqual(["up"]);
    run = sendUnledgered(run, { type: "Choose", optionId: "dealAndDraw" }, tab.ctx);
    expect(facesOf(run, immune)).toEqual(["up", "up"]);
    const plain = EFFECTS.map((effect) =>
      effect.id === "306182:action:1" && effect.condition?.kind === "canPick" && effect.condition.pick.type === "enemy" ? { ...effect, condition: { ...effect.condition, pick: { ...effect.condition.pick, shadowReach: undefined } } } : effect,
    );
    const narrow = table(plain, scene([BOOST, SHADE, SHADE], { engaged: [{ code: IMMUNE_BRUTE, seat: 0 }] }));
    expect(triggers(combat(narrow.state, narrow).state, narrow)).not.toContain("306182:action:1");
  });

  // The deal is the cost of the second step: with an empty encounter deck it is not offered, so the choice has only "stop".
  it("306182:A:2 Gilraen: the deal is not offered with an empty encounter deck", () => {
    const tab = table(EFFECTS, scene([BOOST]));
    const run = used(combat(tab.state, tab), tab, idsOf(tab, GILRAEN), "306182:action:1");
    expect(run.state.window?.kind === "choose" ? run.state.window.options : []).not.toContain("dealAndDraw");
  });
});

describe("Aragorn (306183:A:1)", () => {
  const scene = (attached: readonly { code: string; host: string }[]) => ({ heroes: [{ code: ARAGORN, seat: 0 }, { code: DUNEDAIN, seat: 0 }], attached });
  const iconsOf = (tab: ReturnType<typeof table>, state: ScenarioState): string[] => {
    const synced = syncConstants(state, tab.ctx);
    return [...spheresOf(synced, idsOf(tab, ARAGORN), null, tab.ctx)].sort();
  };

  // "Aragorn gains a resource icon matching each Title attachment attached to him.": a lore Title gives lore, a tactics Title tactics; a Title on another hero and an Item give none; a neutral Title gives none.
  lineSpec("306183:A:1", "Aragorn: gains the resource icon of each Title attached to him", (effects) => {
    const bare = table(effects, scene([]));
    const base = iconsOf(bare, bare.state);
    const lore = table(effects, scene([{ code: TITLE, host: ARAGORN }]));
    expect(iconsOf(lore, lore.state)).toEqual([...base, "lore"].sort());
    const both = table(effects, scene([{ code: TITLE, host: ARAGORN }, { code: TITLE_B, host: ARAGORN }]));
    expect(iconsOf(both, both.state)).toEqual(expect.arrayContaining(["tactics", "lore"]));
    const elsewhere = table(effects, scene([{ code: TITLE, host: DUNEDAIN }, { code: ITEM, host: ARAGORN }]));
    expect(iconsOf(elsewhere, elsewhere.state)).toEqual(base);
  });
});
