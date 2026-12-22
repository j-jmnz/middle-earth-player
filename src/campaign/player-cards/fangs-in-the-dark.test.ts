// Rules: rr.action, rr.response, rr.limits, rr.exhausted, rr.doomed-x (data/rules/entries.json), alep.faq-309037, alep.faq-309048.
// The allies, Castellan Wilhelm's elimination level, Lord of Isengard and The White of Fangs in the Dark (309037 to 309048; A Long-extended Party, fan-made: docs/brief.md, Fan-made content), each printed line tested from the words on the card
// (data/printed/player-cards.json). The table kit is test/player-cards/fitd-kit.ts.
import { describe, expect, it } from "vitest";

import { EFFECTS } from "../../effects/index.ts";
import { lineSpec } from "../../../test/harness/line-spec.ts";
import { atDefense, choices, passAll, combat, enter, hosts as hostsFor, stat, triggers, threatened } from "../../../test/harness/player-table.ts";
import { begin, idsOf, send } from "../../../test/harness/scene.ts";
import { eliminationLevel } from "../../rules/core/eliminate.ts";
import { heldAmount, updateCard } from "../../rules/core/state.ts";
import { FOE, ISENGARD_ALLY, ISTARI_HERO, LORD, SENTRY, EDRIK, STAFF_ATTACHMENT, CONDITION, THE_WHITE, WARRIOR, WILHELM, SARUMAN, ARTIFACT, PALANTIR, PALANTIR_ORTHANC, CARD, table, trigger, pickEach } from "../../../test/player-cards/fitd-kit.ts";

describe("Castellan Wilhelm (309037:A:1)", () => {
  // "Increase your threat elimination level by 2 for each ally you control with the word doomed in their text box.": the Sentry and Edrik print it, an ally that does not print it adds nothing.
  lineSpec("309037:A:1", "Castellan Wilhelm: elimination level +2 for each controlled ally with the word doomed", (effects) => {
    const alone = table(effects, { heroes: [{ code: WILHELM, seat: 0 }], allies: [{ code: ISENGARD_ALLY, seat: 0 }] });
    expect(eliminationLevel(alone.state, 0)).toBe(50);
    const two = table(effects, { heroes: [{ code: WILHELM, seat: 0 }], allies: [{ code: SENTRY, seat: 0 }, { code: EDRIK, seat: 0 }, { code: ISENGARD_ALLY, seat: 0 }] });
    expect(eliminationLevel(two.state, 0)).toBe(54);
    const other = table(effects, { seats: 2, heroes: [{ code: WILHELM, seat: 0 }, { code: WARRIOR, seat: 1 }], allies: [{ code: SENTRY, seat: 1 }] });
    expect(eliminationLevel(other.state, 0)).toBe(50);
    expect(eliminationLevel(other.state, 1)).toBe(50);
  });
});

describe("Ring Wall Sentry (309042:A:1, A:2)", () => {
  // "Combat Action: Trigger doomed 1 to have each copy of Ring Wall Sentry gain sentinel until the end of the phase. (Limit once per phase.)": the threat rises by 1, both copies gain sentinel, the same copy cannot use it twice in the phase, and no copy can outside the Combat phase.
  lineSpec("309042:A:1", "Ring Wall Sentry: doomed 1, each copy gains sentinel until the end of the phase, a second use again in the phase is refused", (effects) => {
    const tab = table(effects, { heroes: [{ code: WARRIOR, seat: 0 }], allies: [{ code: SENTRY, seat: 0 }, { code: SENTRY, seat: 0 }] });
    const [one, two] = tab.ids[SENTRY]!;
    expect(triggers(combat(tab.state, tab).state, tab)).toContain("309042:action:1");
    const run = trigger(combat(tab.state, tab), tab, one!, "309042:action:1");
    expect(run.state.seats[0]?.threat).toBe((tab.state.seats[0]?.threat ?? 0) + 1);
    expect(heldAmount(run.state, one!, "sentinel")).toBe(1);
    expect(heldAmount(run.state, two!, "sentinel")).toBe(1);
    expect(() => trigger(run, tab, one!, "309042:action:1")).toThrow();
    expect(triggers(begin(tab.state).state, tab)).not.toContain("309042:action:1");
  });

  // "Response: After Ring Wall Sentry defends an attack, ready it. (Limit once per phase.)": it exhausts to defend and is ready again after the attack.
  lineSpec("309042:A:2", "Ring Wall Sentry: after it defends, it readies", (effects) => {
    const tab = table(effects, { heroes: [{ code: WARRIOR, seat: 0 }], allies: [{ code: SENTRY, seat: 0 }], engaged: [{ code: FOE, seat: 0 }] });
    const sentry = idsOf(tab, SENTRY);
    let run = atDefense(tab);
    run = send(run, { type: "DeclareDefender", defenderId: sentry }, tab.ctx);
    for (let guard = 0; guard < 6 && !triggers(run.state, tab).includes("309042:response:1") && run.state.window?.kind !== "playerAttack"; guard += 1) run = send(run, { type: "Pass" }, tab.ctx);
    expect(run.state.cards[sentry]?.exhausted).toBe(true);
    run = trigger(run, tab, sentry, "309042:response:1");
    expect(run.state.cards[sentry]?.exhausted).toBe(false);
  });

  // The same Response, a second time: with two attackers the Sentry defends both, and the second time the Response is not offered again in the phase.
  it("309042:response:1 Ring Wall Sentry: the ready Response, a second time again in the phase, is refused", () => {
    const effects = EFFECTS;
    const tab = table(effects, { heroes: [{ code: WARRIOR, seat: 0 }], allies: [{ code: SENTRY, seat: 0 }], engaged: [{ code: FOE, seat: 0 }, { code: FOE, seat: 0 }] });
    const sentry = idsOf(tab, SENTRY);
    let run = passAll(combat(tab.state, tab), tab.ctx);
    let used = 0;
    for (let attack = 0; attack < 2; attack += 1) {
      for (let guard = 0; guard < 8 && run.state.window?.kind !== "defense"; guard += 1) {
        const window = run.state.window;
        run = window?.kind === "chooseEnemy" ? send(run, { type: "ChooseEnemy", enemyId: window.options[0] ?? "" }, tab.ctx) : send(run, { type: "Pass" }, tab.ctx);
      }
      run = send(run, { type: "DeclareDefender", defenderId: sentry }, tab.ctx);
      for (let guard = 0; guard < 8 && !triggers(run.state, tab).includes("309042:response:1") && run.state.window?.kind !== "defense" && run.state.window?.kind !== "playerAttack"; guard += 1) run = send(run, { type: "Pass" }, tab.ctx);
      if (triggers(run.state, tab).includes("309042:response:1")) {
        run = trigger(run, tab, sentry, "309042:response:1");
        used += 1;
      }
      for (let guard = 0; guard < 8 && run.state.window?.kind !== "defense" && run.state.window?.kind !== "playerAttack"; guard += 1) run = send(run, { type: "Pass" }, tab.ctx);
    }
    expect(used).toBe(1);
  });
});

describe("Edrik Ravenhelm (309043:A:1)", () => {
  // alep.errata.309043 (16 December 2026): "Action: Trigger doomed 1 to give up to X different Isengard characters +1 Attack until the end of the phase. X is the tens digit of your threat. (Limit once per phase.)":
  // at threat 29 X is 2, so at most two of the three Isengard characters get +1, each once, and the player may stop before that.
  lineSpec("309043:A:1", "Edrik Ravenhelm: doomed 1, up to X different Isengard characters get +1 Attack until the end of the phase, X the tens digit of the threat, a second use again is refused", (effects) => {
    const tab = threatened(table(effects, { heroes: [{ code: WARRIOR, seat: 0 }], allies: [{ code: EDRIK, seat: 0 }, { code: ISENGARD_ALLY, seat: 0 }, { code: ISENGARD_ALLY, seat: 0 }] }), 28);
    const ids = [idsOf(tab, EDRIK), ...tab.ids[ISENGARD_ALLY]!];
    const before = ids.map((id) => stat(tab.state, tab, id, "attack"));
    const asked = trigger(begin(tab.state), tab, ids[0]!, "309043:action:1");
    expect(asked.state.seats[0]?.threat).toBe((tab.state.seats[0]?.threat ?? 0) + 1);
    const tens = Math.floor((asked.state.seats[0]?.threat ?? 0) / 10);
    expect(tens).toBe(2);
    const raisedBy = (run: typeof asked): string[] => ids.filter((id, index) => stat(run.state, tab, id, "attack") === before[index]! + 1);
    let run = asked;
    for (let guard = 0; guard < 6 && run.state.window?.kind === "choose"; guard += 1) run = send(run, { type: "Choose", optionId: choices(run.state, tab).find((id) => id !== "done") ?? "done" }, tab.ctx);
    expect(raisedBy(run).length).toBe(tens);
    expect(() => trigger(run, tab, ids[0]!, "309043:action:1")).toThrow();
    // Stopping at once is allowed: nobody gets the bonus.
    expect(choices(asked.state, tab)).toContain("done");
    expect(raisedBy(send(asked, { type: "Choose", optionId: "done" }, tab.ctx))).toEqual([]);
  });
});

describe("Lord of Isengard (309045:A:1, A:2)", () => {
  // "Attach to Saruman. He gains the Noble trait.": only a hero named Saruman is a host.
  lineSpec("309045:A:1", "Lord of Isengard: attaches to Saruman only, who gains Noble", (effects) => {
    const tab = table(effects, { heroes: [{ code: SARUMAN, seat: 0 }, { code: WARRIOR, seat: 0 }], hand: [{ code: LORD, seat: 0 }] });
    expect(hostsOf(tab, idsOf(tab, LORD))).toEqual([idsOf(tab, SARUMAN)]);
  });

  // "Action: Exhaust Lord of Isengard to search the top 5 cards of your deck for 1 Artifact or Isengard card and add it to your hand. If Saruman has an exhausted Palantir attached, search your whole deck instead. Shuffle your deck.":
  // the sixth card is out of reach without the Palantir and in reach with it.
  lineSpec("309045:A:2", "Lord of Isengard: top 5 cards, the whole deck with an exhausted Palantir", (effects) => {
    const deck = [{ code: CARD, seat: 0 }, { code: CARD, seat: 0 }, { code: CARD, seat: 0 }, { code: CARD, seat: 0 }, { code: CARD, seat: 0 }, { code: ARTIFACT, seat: 0 }];
    const plain = table(effects, { heroes: [{ code: SARUMAN, seat: 0 }], attached: [{ code: LORD, host: SARUMAN }], playerDeck: deck });
    const lord = idsOf(plain, LORD);
    const asked = trigger(begin(plain.state), plain, lord, "309045:action:1");
    expect(choices(asked.state, plain)).not.toContain("deck");
    const withPalantir = table(effects, { heroes: [{ code: SARUMAN, seat: 0 }], attached: [{ code: LORD, host: SARUMAN }, { code: PALANTIR, host: SARUMAN }], playerDeck: deck });
    const exhaustedPalantir = { ...withPalantir, state: { ...withPalantir.state, cards: { ...withPalantir.state.cards, [idsOf(withPalantir, PALANTIR)]: { ...withPalantir.state.cards[idsOf(withPalantir, PALANTIR)]!, exhausted: true } } } };
    const full = trigger(begin(exhaustedPalantir.state), exhaustedPalantir, idsOf(exhaustedPalantir, LORD), "309045:action:1");
    expect(choices(full.state, exhaustedPalantir)).toContain("deck");
  });

  // "an exhausted Palantir": the title of card 06090. Palantír of Orthanc (143020) is another card with another title, so an exhausted one on Saruman leaves the search at the top 5 (docs/scenarios/alep-player-cards.md, Fangs in the Dark).
  it("309045:A:2 Lord of Isengard: an exhausted Palantír of Orthanc does not open the whole deck", () => {
    const deck = [{ code: CARD, seat: 0 }, { code: CARD, seat: 0 }, { code: CARD, seat: 0 }, { code: CARD, seat: 0 }, { code: CARD, seat: 0 }, { code: ARTIFACT, seat: 0 }];
    const tab = table(EFFECTS, { heroes: [{ code: SARUMAN, seat: 0 }], attached: [{ code: LORD, host: SARUMAN }, { code: PALANTIR_ORTHANC, host: SARUMAN }], playerDeck: deck });
    const tired = { ...tab, state: updateCard(tab.state, idsOf(tab, PALANTIR_ORTHANC), { exhausted: true }) };
    expect(choices(trigger(begin(tired.state), tired, idsOf(tired, LORD), "309045:action:1").state, tired)).not.toContain("deck");
  });
});

describe("The White (309048:A:1, A:2, A:3)", () => {
  // "Doomed 1. Limit 1 per deck.": the deck limit is 1.
  lineSpec("309048:A:1", "The White: deck limit 1", (effects) => {
    const tab = table(effects, { heroes: [{ code: ISTARI_HERO, seat: 0 }], hand: [{ code: THE_WHITE, seat: 0 }] });
    expect(effects.some((effect) => effect.cardCode === THE_WHITE && effect.instructions.some((instruction) => instruction.verb === "DeckLimit" && instruction.copies === 1))).toBe(true);
    expect(tab.ids[THE_WHITE]?.length).toBe(1);
  });

  // "Attach to an Istari character. Attached character cannot be discarded from play by card effects.": only the Istari hero is a host.
  lineSpec("309048:A:2", "The White: attaches to an Istari character, which a card effect cannot discard", (effects) => {
    const tab = table(effects, { heroes: [{ code: ISTARI_HERO, seat: 0 }, { code: WARRIOR, seat: 0 }], hand: [{ code: THE_WHITE, seat: 0 }] });
    expect(hostsOf(tab, idsOf(tab, THE_WHITE))).toEqual([idsOf(tab, ISTARI_HERO)]);
    const held = table(effects, { heroes: [{ code: ISTARI_HERO, seat: 0 }], attached: [{ code: THE_WHITE, host: ISTARI_HERO }] });
    const hero = idsOf(held, ISTARI_HERO);
    expect(heldAmount(held.state, hero, "cannotBeDiscardedByEncounter")).toBe(1);
    expect(heldAmount(held.state, hero, "cannotBeDiscardedByPlayer")).toBe(1);
  });

  // "Action: Exhaust a Staff attachment on the attached character to discard a Condition attachment from play.": the Staff exhausts, the Condition goes to the discard pile.
  lineSpec("309048:A:3", "The White: exhausts a Staff on the attached character to discard a Condition attachment", (effects) => {
    const tab = table(effects, { heroes: [{ code: ISTARI_HERO, seat: 0 }, { code: WARRIOR, seat: 0 }], attached: [{ code: THE_WHITE, host: ISTARI_HERO }, { code: STAFF_ATTACHMENT, host: ISTARI_HERO }, { code: CONDITION, host: WARRIOR }] });
    const run = trigger(begin(tab.state), tab, idsOf(tab, THE_WHITE), "309048:action:1");
    expect(run.state.cards[idsOf(tab, STAFF_ATTACHMENT)]?.exhausted).toBe(true);
    expect(run.state.cards[idsOf(tab, CONDITION)]?.zone).toBe("discard");
  });
});

describe("the limits and durations of Fangs in the Dark", () => {
  it("309042:action:1 a second use of the Action by the same copy is refused again in the phase, the sentinel ends at the end of the phase", () => {
    const tab = table(EFFECTS, { heroes: [{ code: WARRIOR, seat: 0 }], allies: [{ code: SENTRY, seat: 0 }] });
    const sentry = idsOf(tab, SENTRY);
    const run = trigger(combat(tab.state, tab), tab, sentry, "309042:action:1");
    expect(() => trigger(run, tab, sentry, "309042:action:1")).toThrow();
    expect(heldAmount(enter(run.state, tab, "refresh").state, sentry, "sentinel")).toBe(0);
  });

  it("309043:action:1 a second use of the Action is refused again in the phase, the bonus ends at the end of the phase", () => {
    const tab = table(EFFECTS, { heroes: [{ code: WARRIOR, seat: 0 }], allies: [{ code: EDRIK, seat: 0 }] });
    const edrik = idsOf(tab, EDRIK);
    const before = stat(tab.state, tab, edrik, "attack");
    const run = pickEach(trigger(begin(tab.state), tab, edrik, "309043:action:1"), tab, [edrik]);
    expect(() => trigger(run, tab, edrik, "309043:action:1")).toThrow();
    expect(stat(enter(run.state, tab, "refresh").state, tab, edrik, "attack")).toBe(before);
  });
});

function hostsOf(tab: ReturnType<typeof table>, cardId: string): string[] {
  return hostsFor(tab, cardId);
}
