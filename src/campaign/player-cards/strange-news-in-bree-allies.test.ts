// Rules: rr.action, rr.limits, rr.exhausted, rr.cost, rr.active-location, alep.attribute-tokens (data/rules/entries.json).
// The allies and the event East-helper of Strange News in Bree (308003 to 308006; A Long-extended Party, fan-made: docs/brief.md, Fan-made content), each printed line tested from the words on the card (data/printed/player-cards.json).
// The table kit is test/player-cards/snib-kit.ts.
import { describe, expect, it } from "vitest";

import type { Effect } from "../../catalog/boundary.ts";
import { lineSpec } from "../../../test/harness/line-spec.ts";
import { choices, discarded, fillers, play, stat, triggers } from "../../../test/harness/player-table.ts";
import { begin, idsOf, send } from "../../../test/harness/scene.ts";
import { updateCard, type ScenarioState } from "../../rules/core/state.ts";
import { EFFECTS } from "../../effects/index.ts";
import { ALATAR, CANNOT_PASS, CARD, EAST_HELPER, EASTERLING, EASTER_HERO, LUIN, PLACE, RACER, VARIAG, WARRIOR, table, trigger } from "../../../test/player-cards/snib-kit.ts";

const exhaust = (state: ScenarioState, id: string, is = true): ScenarioState => ({ ...state, cards: { ...state.cards, [id]: { ...state.cards[id]!, exhausted: is } } });

describe("Luin Cultist (308003:A:1, A:2)", () => {
  // "Action: Exhaust Luin Cultist to reduce the cost of the next Spell card played from your hand this round by 1.": East-helper (a Spell of cost 1) costs nothing after it, and a card that is no Spell keeps its cost.
  lineSpec("308003:A:1", "Luin Cultist: the next Spell card played costs 1 less this round", (effects) => {
    const tab = table(effects, { heroes: [{ code: ALATAR, seat: 0 }], allies: [{ code: LUIN, seat: 0 }], hand: [{ code: EAST_HELPER, seat: 0 }] });
    const luin = idsOf(tab, LUIN);
    const alatar = idsOf(tab, ALATAR);
    const run = play(trigger(begin(tab.state), tab, luin, "308003:action:1"), tab, idsOf(tab, EAST_HELPER));
    expect(run.state.cards[luin]?.exhausted).toBe(true);
    expect(run.state.cards[alatar]?.resources).toBe(6);
    const full = play(begin(tab.state), tab, idsOf(tab, EAST_HELPER));
    expect(full.state.cards[alatar]?.resources).toBe(5);
  });

  // "Action: Exhaust Luin Cultist to shuffle a Spell card from your discard pile into your deck.": the Spell moves to the deck and a card that is no Spell stays.
  lineSpec("308003:A:2", "Luin Cultist: shuffles a Spell card from the discard pile into the deck", (effects) => {
    const { tab, ids } = discarded(table(effects, { heroes: [{ code: ALATAR, seat: 0 }], allies: [{ code: LUIN, seat: 0 }], playerDeck: fillers(CARD, 3) }), [[CANNOT_PASS, 0], [CARD, 0]]);
    const [spell, plain] = ids;
    const run = trigger(begin(tab.state), tab, idsOf(tab, LUIN), "308003:action:2");
    expect(run.state.seats[0]?.discard).not.toContain(spell);
    expect(run.state.seats[0]?.deck).toContain(spell);
    expect(run.state.seats[0]?.discard).toContain(plain);
  });
});

describe("Luin Cultist's discount (308003:A:1, played from your hand)", () => {
  // "the next Spell card played from your hand": a Spell played from the discard pile does not take the discount and does not spend it; the Spell then played from the hand does.
  it("308003:A:1 Luin Cultist: a Spell played from the discard pile keeps its cost", () => {
    const fromDiscard: Effect = { id: "test:discard", cardCode: EAST_HELPER, lines: ["test:A:1"], timing: "constant", instructions: [{ verb: "PlayFromDiscard" }] };
    const base = table([...EFFECTS, fromDiscard], { heroes: [{ code: ALATAR, seat: 0 }], allies: [{ code: LUIN, seat: 0 }], hand: [{ code: EAST_HELPER, seat: 0 }] });
    const { tab, ids } = discarded(base, [[EAST_HELPER, 0]]);
    const [luin, alatar] = [idsOf(tab, LUIN), idsOf(tab, ALATAR)];
    const armed = trigger(begin(tab.state), tab, luin, "308003:action:1");
    const before = armed.state.cards[alatar]?.resources ?? 0;
    const replayed = play(armed, tab, ids[0] ?? "");
    expect(replayed.state.cards[alatar]?.resources).toBe(before - 1);
    // The discount is still waiting for a Spell played from the hand.
    expect(replayed.state.discounts).toHaveLength(1);
  });
});

describe("Variag Recluse (308004:A:1)", () => {
  // "Action: Exhaust Variag Recluse to place 1 progress on the main quest (you may bypass any active location). You cannot trigger this ability if the main quest has only 1 quest point remaining.":
  // with an active location the player chooses the main quest (bypassing it) or the location; with 1 quest point left the ability is not offered.
  lineSpec("308004:A:1", "Variag Recluse: 1 progress on the main quest, bypassing the active location, unless 1 point remains", (effects) => {
    const tab = table(effects, { start: "quest", heroes: [{ code: WARRIOR, seat: 0 }], allies: [{ code: VARIAG, seat: 0 }], active: PLACE, progress: 1 });
    const variag = idsOf(tab, VARIAG);
    expect(triggers(tab.state, tab)).toContain("308004:action:1");
    const asked = trigger(begin(tab.state), tab, variag, "308004:action:1");
    expect(choices(asked.state, tab)).toEqual(["bypass", "current"]);
    const bypass = send(asked, { type: "Choose", optionId: "bypass" }, tab.ctx);
    expect(bypass.state.cards[tab.state.questStage!]?.progress).toBe(2);
    expect(bypass.state.cards[idsOf(tab, PLACE)]?.progress).toBe(0);
    const current = send(asked, { type: "Choose", optionId: "current" }, tab.ctx);
    expect(current.state.cards[idsOf(tab, PLACE)]?.progress).toBe(1);
    const last = table(effects, { start: "quest", heroes: [{ code: WARRIOR, seat: 0 }], allies: [{ code: VARIAG, seat: 0 }], progress: 4 });
    expect(triggers(last.state, last)).not.toContain("308004:action:1");
  });
});

describe("Chariot Racer (308005:A:1, A:2)", () => {
  // "Chariot Racer cannot have more than 2 of the same attribute token.": the third Willpower token is not offered, another attribute is.
  // "Action: Exhaust Chariot Racer to place 1 attribute token on it (Willpower, Attack, or Defense).": each token is +1 of its attribute.
  lineSpec("308005:A:2", "Chariot Racer: places 1 attribute token of the player's choice, +1 of that attribute each", (effects) => {
    const tab = table(effects, { heroes: [{ code: WARRIOR, seat: 0 }], allies: [{ code: RACER, seat: 0 }] });
    const racer = idsOf(tab, RACER);
    const before = stat(tab.state, tab, racer, "willpower");
    let run = send(trigger(begin(tab.state), tab, racer, "308005:action:1"), { type: "Choose", optionId: "willpower" }, tab.ctx);
    expect(stat(run.state, tab, racer, "willpower")).toBe(before + 1);
    expect(stat(run.state, tab, racer, "attack")).toBe(stat(tab.state, tab, racer, "attack"));
    run = { ...run, state: exhaust(run.state, racer, false) };
    run = send(trigger(run, tab, racer, "308005:action:1"), { type: "Choose", optionId: "willpower" }, tab.ctx);
    expect(stat(run.state, tab, racer, "willpower")).toBe(before + 2);
    run = { ...run, state: exhaust(run.state, racer, false) };
    const third = trigger(run, tab, racer, "308005:action:1");
    expect(choices(third.state, tab)).toEqual(["attack", "defense"]);
  });

  lineSpec("308005:A:1", "Chariot Racer: with 2 tokens of every attribute no token action is offered", (effects) => {
    const tab = table(effects, { heroes: [{ code: WARRIOR, seat: 0 }], allies: [{ code: RACER, seat: 0 }] });
    const racer = idsOf(tab, RACER);
    let run = begin(tab.state);
    for (const option of ["willpower", "willpower", "attack", "attack", "defense", "defense"]) {
      run = { ...run, state: exhaust(run.state, racer, false) };
      run = trigger(run, tab, racer, "308005:action:1");
      // With one attribute left the token is placed without asking.
      if (run.state.window?.kind === "choose") run = send(run, { type: "Choose", optionId: option }, tab.ctx);
    }
    run = { ...run, state: exhaust(run.state, racer, false) };
    expect(triggers(run.state, tab)).not.toContain("308005:action:1");
  });
});

describe("East-helper's reach (308006:A:1, any player's characters)", () => {
  const scene = { seats: 2, heroes: [{ code: ALATAR, seat: 0 }, { code: EASTER_HERO, seat: 1 }], allies: [{ code: EASTERLING, seat: 0 }, { code: EASTERLING, seat: 1 }], hand: [{ code: EAST_HELPER, seat: 0 }] } as const;
  const exhaustedAll = (tab: ReturnType<typeof table>) => ({ ...tab, state: (tab.ids[EASTERLING] ?? []).reduce((state, id) => exhaust(state, id), tab.state) });

  // "ready up to 3 Easterling allies": the ally another player controls is readied too.
  it("308006:A:1 East-helper: readies an Easterling ally another player controls", () => {
    const tab = exhaustedAll(table(EFFECTS, scene));
    const [mine, theirs] = tab.ids[EASTERLING] ?? [];
    let run = send(play(begin(tab.state), tab, idsOf(tab, EAST_HELPER)), { type: "Choose", optionId: "ready" }, tab.ctx);
    for (const id of [mine ?? "", theirs ?? ""]) if (choices(run.state, tab).includes(id)) run = send(run, { type: "Choose", optionId: id }, tab.ctx);
    expect([mine, theirs].map((id) => run.state.cards[id ?? ""]?.exhausted)).toEqual([false, false]);
  });

  // "heal 5 damage": the player cannot stop while a character can still be healed, so a card with 1 damage and another with 2 are both healed.
  it("308006:A:1 East-helper: the heal does not stop early while a damaged Easterling character is left", () => {
    const tab = table(EFFECTS, scene);
    const [mine, theirs] = tab.ids[EASTERLING] ?? [];
    const hurt = { ...tab, state: updateCard(updateCard(tab.state, mine ?? "", { damage: 1 }), theirs ?? "", { damage: 2 }) };
    let run = send(play(begin(hurt.state), hurt, idsOf(hurt, EAST_HELPER)), { type: "Choose", optionId: "heal" }, hurt.ctx);
    run = send(run, { type: "Choose", optionId: mine ?? "" }, hurt.ctx);
    expect(choices(run.state, hurt)).not.toContain("done");
    for (let guard = 0; guard < 4 && choices(run.state, hurt).length > 0; guard += 1) run = send(run, { type: "Choose", optionId: choices(run.state, hurt)[0] ?? "" }, hurt.ctx);
    expect([mine, theirs].map((id) => run.state.cards[id ?? ""]?.damage)).toEqual([0, 0]);
  });
});

describe("East-helper (308006:A:1)", () => {
  // "Action: Exhaust an Istari hero to (choose 1): heal 5 damage among Easterling characters in play, ready up to 3 Easterling allies, or reduce the cost of the next Easterling ally you play this phase by 3."
  const scene = { heroes: [{ code: ALATAR, seat: 0 }, { code: EASTER_HERO, seat: 0 }], allies: [{ code: EASTERLING, seat: 0 }, { code: EASTERLING, seat: 0 }], hand: [{ code: EAST_HELPER, seat: 0 }, { code: EASTERLING, seat: 0 }] } as const;
  const played = (effects: Parameters<typeof table>[0], option: string) => {
    const tab = table(effects, scene);
    const [first, second] = tab.ids[EASTERLING]!;
    const hurt = { ...tab.state, cards: { ...tab.state.cards, [first!]: { ...tab.state.cards[first!]!, damage: 2, exhausted: true }, [second!]: { ...tab.state.cards[second!]!, exhausted: true } } };
    let run = play(begin(hurt), { ...tab, state: hurt }, idsOf(tab, EAST_HELPER));
    run = send(run, { type: "Choose", optionId: option }, tab.ctx);
    // Healing and readying ask for each character in turn (up to the amount), then "done".
    for (let guard = 0; guard < 8 && option !== "cost"; guard += 1) {
      const next = [first!, second!].find((id) => choices(run.state, tab).includes(id));
      if (!next) break;
      run = send(run, { type: "Choose", optionId: next }, tab.ctx);
    }
    if (option !== "cost" && choices(run.state, tab).includes("done")) run = send(run, { type: "Choose", optionId: "done" }, tab.ctx);
    return { tab, first: first!, second: second!, run };
  };
  lineSpec("308006:A:1", "East-helper: exhausts an Istari hero, then heals 5 damage among Easterling characters", (effects) => {
    const { tab, first, run } = played(effects, "heal");
    expect(run.state.cards[idsOf(tab, ALATAR)]?.exhausted).toBe(true);
    expect(run.state.cards[first]?.damage).toBe(0);
  });
  lineSpec("308006:A:1", "East-helper: readies up to 3 Easterling allies", (effects) => {
    const { first, second, run } = played(effects, "ready");
    expect(run.state.cards[first]?.exhausted).toBe(false);
    expect(run.state.cards[second]?.exhausted).toBe(false);
  });
  lineSpec("308006:A:1", "East-helper: the next Easterling ally played this phase costs 3 less", (effects) => {
    const { tab, run } = played(effects, "cost");
    const before = run.state.cards[idsOf(tab, EASTER_HERO)]?.resources ?? 0;
    const ally = play(run, tab, run.state.seats[0]!.hand.find((id) => run.state.cards[id]?.code === EASTERLING)!, idsOf(tab, EASTER_HERO));
    expect(ally.state.cards[idsOf(tab, EASTER_HERO)]?.resources).toBe(before);
  });
});
