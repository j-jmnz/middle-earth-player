// Rules: rr.action, rr.response, rr.attachment-cards, rr.restricted, rr.step-3-4, rr.exhausted, rr.search (data/rules/entries.json).
// The attachments and the contract of Strange News in Bree (308007, 308008, 308011; A Long-extended Party, fan-made: docs/brief.md, Fan-made content), each printed line tested from the words on the card (data/printed/player-cards.json).
// The table kit is test/player-cards/snib-kit.ts.
import { describe, expect, it } from "vitest";

import type { Effect } from "../../catalog/boundary.ts";
import { EFFECTS } from "../../effects/index.ts";

import { lineSpec } from "../../../test/harness/line-spec.ts";
import { choices, fillers, hosts, play, questUntil, triggers } from "../../../test/harness/player-table.ts";
import { begin, idsOf, send, type Run, type Table } from "../../../test/harness/scene.ts";
import type { ScenarioState } from "../../rules/core/state.ts";
import { payFor } from "../../../test/scenarios/a-shadow-of-the-past/starter-scene.ts";
import { ALATAR, CARD, EAST_HELPER, EASTERLING, EMISSARY, FOE, PALLANDO, SIDE, STAFF, WARRIOR, table, trigger } from "../../../test/player-cards/snib-kit.ts";

const threatOf = (state: ScenarioState): number => state.seats[0]?.threat ?? 0;
// The quest of a game where the Warrior (Willpower 1) commits against 3 Foes of Threat 2 in the staging area: the failed quest raises the threat by 5.
const failedQuest = (tab: Table, run: Run): number => threatOf(questUntil({ ...tab, state: run.state }, [idsOf(tab, WARRIOR)]).state);

describe("Blue Staff (308007:A:1, A:2)", () => {
  // "Attach to Alatar or Pallando. Restricted.": the Staff attaches to either and to no other hero.
  lineSpec("308007:A:1", "Blue Staff: attaches to Alatar or Pallando only", (effects) => {
    const tab = table(effects, { heroes: [{ code: ALATAR, seat: 0 }, { code: PALLANDO, seat: 0 }, { code: WARRIOR, seat: 0 }], hand: [{ code: STAFF, seat: 0 }] });
    expect(hosts(tab, idsOf(tab, STAFF))).toEqual([idsOf(tab, ALATAR), idsOf(tab, PALLANDO)].sort());
  });

  // "Limit 1 per character.": a second Staff does not attach to a hero that holds one.
  it("308007:A:1 Blue Staff: a second Staff does not attach to a hero that holds one", () => {
    const held = table(EFFECTS, { heroes: [{ code: ALATAR, seat: 0 }, { code: PALLANDO, seat: 0 }], hand: [{ code: STAFF, seat: 0 }], attached: [{ code: STAFF, host: ALATAR }] });
    expect(hosts(held, held.ids[STAFF]!.find((id) => held.state.cards[id]?.zone === "hand")!)).toEqual([idsOf(held, PALLANDO)]);
  });

  const staffed = (effects: Parameters<typeof table>[0], deck: readonly string[] = []) => {
    const tab = table(effects, { start: "quest", heroes: [{ code: ALATAR, seat: 0 }, { code: WARRIOR, seat: 0 }], attached: [{ code: STAFF, host: ALATAR }], staging: [FOE, FOE, FOE], playerDeck: deck.map((code) => ({ code, seat: 0 })) });
    return { tab, staff: idsOf(tab, STAFF), alatar: idsOf(tab, ALATAR) };
  };

  // "Action: Exhaust Blue Staff to (choose 1): search the top 10 cards of your deck for a side quest or Spell card and add it to your hand (shuffle your deck), ...": the Spell of the top 10 is added; the side quest in the 11th place is out of reach.
  lineSpec("308007:A:2", "Blue Staff: searches the top 10 cards for a side quest or Spell card", (effects) => {
    const { tab, staff } = staffed(effects, [...fillers(CARD, 4).map((entry) => entry.code), EAST_HELPER, ...fillers(CARD, 5).map((entry) => entry.code), SIDE]);
    let run = send(trigger(begin(tab.state), tab, staff, "308007:action:1"), { type: "Choose", optionId: "search" }, tab.ctx);
    expect(choices(run.state, tab)).toEqual(["spell", "none"]);
    run = send(run, { type: "Choose", optionId: "spell" }, tab.ctx);
    expect(run.state.cards[staff]?.exhausted).toBe(true);
    expect(run.state.seats[0]?.hand.map((id) => run.state.cards[id]?.code)).toContain(EAST_HELPER);
    expect(run.state.seats[0]?.deck.map((id) => run.state.cards[id]?.code)).toContain(SIDE);
  });

  // "... reduce each player's threat increase for questing unsuccessfully this round by 3, ...": a failed quest with no commit raises threat by 2 and by nothing with the Staff's cut; the cut ends with the round.
  lineSpec("308007:A:2", "Blue Staff: the threat a failed quest raises is 3 less this round", (effects) => {
    const { tab, staff } = staffed(effects);
    expect(failedQuest(tab, begin(tab.state))).toBe(threatOf(tab.state) + 5);
    const cut = send(trigger(begin(tab.state), tab, staff, "308007:action:1"), { type: "Choose", optionId: "threat" }, tab.ctx);
    expect(failedQuest(tab, cut)).toBe(threatOf(tab.state) + 2);
  });

  // "... or add 1 resource to attached hero's pool.": Alatar's pool grows by 1.
  lineSpec("308007:A:2", "Blue Staff: adds 1 resource to the attached hero's pool", (effects) => {
    const { tab, staff, alatar } = staffed(effects);
    const before = tab.state.cards[alatar]?.resources ?? 0;
    const run = send(trigger(begin(tab.state), tab, staff, "308007:action:1"), { type: "Choose", optionId: "resource" }, tab.ctx);
    expect(run.state.cards[alatar]?.resources).toBe(before + 1);
  });
});

describe("Emissary of the East's response (308008:A:2, any player's character)", () => {
  // "After an Easterling or Harad character exhausts as part of a player card effect": Alatar of the other player exhausts for East-helper, and the Emissary of the first player answers.
  it("308008:A:2 Emissary of the East: an Easterling character another player controls exhausting for a player card effect is answered", () => {
    const tab = table(EFFECTS, { seats: 2, start: "planning", heroes: [{ code: WARRIOR, seat: 0 }, { code: ALATAR, seat: 1 }], hand: [{ code: EAST_HELPER, seat: 1 }], attached: [{ code: EMISSARY, host: WARRIOR }] });
    const seen = { ...tab, state: { ...tab.state, activeSeat: 1 } };
    const card = idsOf(seen, EAST_HELPER);
    const run = send(begin(seen.state), { type: "PlayCard", cardId: card, payments: payFor(seen.state, seen.ctx, card, 1) }, seen.ctx);
    expect(triggers(run.state, seen)).toContain("308008:response:1");
  });
});

describe("Emissary of the East's response to a named exhaust cost", () => {
  // "As part of a player card effect": a player card whose cost exhausts a named character is a player card effect as an exhaust of itself is (usage.ts payUsage).
  it("308008:A:2 Emissary of the East: a player card's cost that exhausts a named Easterling character is answered", () => {
    const probe: Effect = { id: `${EASTERLING}:action:1`, cardCode: EASTERLING, lines: [], timing: "action", cost: { kind: "exhaustNamed", name: "Alatar" }, instructions: [{ verb: "RaiseThreat", amount: 1 }] };
    const tab = table([...EFFECTS, probe], { start: "planning", heroes: [{ code: ALATAR, seat: 0 }, { code: WARRIOR, seat: 0 }], allies: [{ code: EASTERLING, seat: 0 }], attached: [{ code: EMISSARY, host: WARRIOR }] });
    const run = trigger(begin(tab.state), tab, idsOf(tab, EASTERLING), probe.id);
    expect(run.state.cards[idsOf(tab, ALATAR)]?.exhausted).toBe(true);
    expect(triggers(run.state, tab)).toContain("308008:response:1");
  });
});

describe("Emissary of the East (308008:A:1, A:2)", () => {
  const scene = { start: "quest", heroes: [{ code: ALATAR, seat: 0 }, { code: WARRIOR, seat: 0 }], allies: [{ code: EASTERLING, seat: 0 }, { code: EASTERLING, seat: 0 }], attached: [{ code: EMISSARY, host: WARRIOR }], staging: [FOE, FOE, FOE, FOE] } as const;

  // "Reduce each player's threat increase for questing unsuccessfully by 1 for each Easterling or Harad character you control that is not committed to the quest.": Alatar (Easterling) and 2 Easterling allies are uncommitted: 3 less;
  // an Easterling ally that commits counts no more.
  lineSpec("308008:A:1", "Emissary of the East: the failed-quest threat is cut by each uncommitted Easterling or Harad character", (effects) => {
    const tab = table(effects, scene);
    const [first] = tab.ids[EASTERLING]!;
    const warrior = idsOf(tab, WARRIOR);
    const raised = (commit: readonly string[]) => threatOf(questUntil(tab, commit).state) - threatOf(tab.state);
    expect(raised([warrior])).toBe(4);
    expect(raised([warrior, first!])).toBe(5);
  });

  // "Response: After an Easterling or Harad character exhausts as part of a player card effect, place 1 progress on the current quest.": Alatar (Easterling) exhausted as the cost of East-helper is answered with 1 progress;
  // Alatar exhausted to quest is not answered (alep.faq-308008).
  lineSpec("308008:A:2", "Emissary of the East: 1 progress after an Easterling character exhausts as part of a player card effect, not to quest", (effects) => {
    const tab = table(effects, { start: "planning", heroes: [{ code: ALATAR, seat: 0 }, { code: WARRIOR, seat: 0 }], hand: [{ code: EAST_HELPER, seat: 0 }], allies: [{ code: EASTERLING, seat: 0 }], attached: [{ code: EMISSARY, host: WARRIOR }] });
    let run = play(begin(tab.state), tab, idsOf(tab, EAST_HELPER));
    // Alatar is the only Istari hero, and only the cost option can be chosen: the effect resolves unasked.
    expect(triggers(run.state, tab)).toContain("308008:response:1");
    run = trigger(run, tab, idsOf(tab, EMISSARY), "308008:response:1");
    expect(run.state.cards[tab.state.questStage!]?.progress).toBe(1);
    const questing = table(effects, { ...scene, staging: [] });
    const quested = questUntil(questing, [idsOf(questing, ALATAR)], (state) => triggers(state.state, questing).includes("308008:response:1"));
    expect(triggers(quested.state, questing)).not.toContain("308008:response:1");
  });
});
