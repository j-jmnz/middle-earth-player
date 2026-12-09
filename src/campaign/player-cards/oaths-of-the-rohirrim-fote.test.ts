// Rules: rr.response, rr.limits, rr.ownership-and-control, rr.restricted, rr.cannot, rr.then, rr.cost, rr.resource-match, rr.lasting-effects (data/rules/entries.json).
// The heroes and allies of Fire on the Eastemnet (302038 to 302042; A Long-extended Party, fan-made: docs/brief.md, Fire on the Eastemnet player card readings), written from their printed lines
// (data/printed/player-cards.json). The table kit is test/player-cards/fote-kit.ts; the attachments and events are in oaths-of-the-rohirrim-fote-cards.test.ts, the dogs in oaths-of-the-rohirrim-fote-dogs.test.ts.
import { describe, expect, it } from "vitest";

import type { Effect } from "../../catalog/boundary.ts";
import { EFFECTS } from "../../effects/index.ts";

import { legalTargets } from "../../rules/engine/reduce.ts";
import { lineSpec } from "../../../test/harness/line-spec.ts";
import { type Run, begin, idsOf } from "../../../test/harness/scene.ts";
import { CHARACTERS_CLASS } from "../../rules/core/holder-classes.ts";
import { updateCard } from "../../rules/core/state.ts";
import { ALAGOS, CHIEFTAIN, EAGLE, EAGLEHERO, FAUNITH, CRITTER, LURKER, MESSENGER, NOBLE, PAL, SADDLE, VETERAN, table, used } from "../../../test/player-cards/fote-kit.ts";
import { payFor } from "../../../test/scenarios/a-shadow-of-the-past/starter-scene.ts";
import { atDefense, choices, endRound, hosts, play, sendUnledgered, stat, triggers } from "../../../test/harness/player-table.ts";

// "Cannot have restricted attachments.": a Restricted attachment in hand is offered the heroes and the allies in play, not the card; one that is not Restricted is.
describe("Cannot have restricted attachments (302038:A:1, 302039:A:1, 302040:A:1, 302041:A:1, 302042:A:2)", () => {
  const cases = [["302038:A:1", ALAGOS, "hero"], ["302039:A:1", FAUNITH, "hero"], ["302040:A:1", MESSENGER, "ally"], ["302041:A:1", VETERAN, "ally"], ["302042:A:2", CHIEFTAIN, "ally"]] as const;
  for (const [line, code, kind] of cases) {
    lineSpec(line, `${code}: a Restricted attachment is not offered the card`, (effects) => {
      const tab = table(effects, kind === "hero" ? { heroes: [{ code: PAL, seat: 0 }, { code, seat: 0 }], hand: [{ code: SADDLE, seat: 0 }] } : { heroes: [{ code: PAL, seat: 0 }], allies: [{ code, seat: 0 }], hand: [{ code: SADDLE, seat: 0 }] });
      const offer = hosts(tab, idsOf(tab, SADDLE));
      expect(offer).toContain(idsOf(tab, PAL));
      expect(offer).not.toContain(idsOf(tab, code));
    });
  }
});

describe("Messenger of Manwë (302040:A:1)", () => {
  // "Cannot defend": the defense window offers the Eagle ally of the same table and not Messenger.
  lineSpec("302040:A:1", "Messenger of Manwë: cannot defend", (effects) => {
    const tab = table(effects, { start: "encounter", heroes: [{ code: PAL, seat: 0 }], allies: [{ code: MESSENGER, seat: 0 }, { code: EAGLE, seat: 0 }], engaged: [{ code: LURKER, seat: 0 }] });
    const run = atDefense(tab);
    const defenders = [...legalTargets(run.state, { type: "DeclareDefender" }, tab.ctx)];
    expect(defenders).toContain(idsOf(tab, EAGLE));
    expect(defenders).not.toContain(idsOf(tab, MESSENGER));
  });
});

// Plays the first copy of `code` in hand for seat 0, and answers a question with an option.
const played = (tab: ReturnType<typeof table>, code: string, run: Run = begin(tab.state)): Run => play(run, tab, tab.ids[code]?.find((id) => run.state.cards[id]?.zone === "hand") ?? "");
const answered = (run: Run, tab: ReturnType<typeof table>, optionId: string): Run => sendUnledgered(run, { type: "Choose", optionId }, tab.ctx);

describe("Alagos (302038:A:2: once per round, a second Eagle in the round is not offered it)", () => {
  // "Response: After an Eagle ally enters a player's play area, add 1 resource to the pool of a hero that player controls.": the controller of Alagos picks one of the heroes of the player the Eagle entered for.
  lineSpec("302038:A:2", "Alagos: a resource goes to a hero of the player the Eagle entered for", (effects) => {
    const tab = table(effects, { seats: 2, heroes: [{ code: ALAGOS, seat: 0 }, { code: PAL, seat: 0 }, { code: NOBLE, seat: 1 }], hand: [{ code: EAGLE, seat: 0 }] });
    const [alagos, pal, noble] = [idsOf(tab, ALAGOS), idsOf(tab, PAL), idsOf(tab, NOBLE)];
    const run = played(tab, EAGLE);
    expect(triggers(run.state, tab)).toContain("302038:response:1");
    const asked = used(run, tab, alagos, "302038:response:1");
    // The two heroes of the seat are offered, not the other player's.
    expect(choices(asked.state, tab).sort()).toEqual([alagos, pal].sort());
    const done = answered(asked, tab, pal);
    expect(done.state.cards[pal]?.resources).toBe((run.state.cards[pal]?.resources ?? 0) + 1);
    expect(done.state.cards[noble]?.resources).toBe(run.state.cards[noble]?.resources);
  });

  // The Eagle enters seat 1's play area while seat 0 holds Alagos: seat 0 (the controller of Alagos) picks, and the heroes offered are seat 1's, the player the Eagle entered for.
  lineSpec("302038:A:2", "Alagos: an Eagle that enters another player's play area offers that player's heroes only", (effects) => {
    const made = table(effects, { seats: 2, heroes: [{ code: ALAGOS, seat: 0 }, { code: PAL, seat: 0 }, { code: NOBLE, seat: 1 }, { code: EAGLEHERO, seat: 1 }], hand: [{ code: EAGLE, seat: 1 }] });
    const tab = { ...made, state: { ...made.state, activeSeat: 1, planningSeat: 1 } };
    const [alagos, noble, eagleHero] = [idsOf(tab, ALAGOS), idsOf(tab, NOBLE), idsOf(tab, EAGLEHERO)];
    const eagle = idsOf(tab, EAGLE);
    const run = sendUnledgered(begin(tab.state), { type: "PlayCard", cardId: eagle, payments: payFor(tab.state, tab.ctx, eagle, 1) }, tab.ctx);
    expect(triggers(run.state, tab)).toContain("302038:response:1");
    const asked = used(run, tab, alagos, "302038:response:1");
    expect(choices(asked.state, tab).sort()).toEqual([noble, eagleHero].sort());
    const done = answered(asked, tab, noble);
    expect(done.state.cards[noble]?.resources).toBe((run.state.cards[noble]?.resources ?? 0) + 1);
    expect(done.state.cards[idsOf(tab, PAL)]?.resources).toBe(run.state.cards[idsOf(tab, PAL)]?.resources);
  });

  // "(Limit once per round.)": after one use a second Eagle that enters is not offered it; the next round it is.
  it("302038:A:2 Alagos: a second Eagle in the same round is not offered it", () => {
    const tab = table(EFFECTS, { heroes: [{ code: ALAGOS, seat: 0 }, { code: PAL, seat: 0 }], hand: [{ code: EAGLE, seat: 0 }, { code: EAGLE, seat: 0 }] });
    const alagos = idsOf(tab, ALAGOS);
    let run = used(played(tab, EAGLE), tab, alagos, "302038:response:1");
    run = answered(run, tab, idsOf(tab, PAL));
    run = played(tab, EAGLE, run);
    expect(triggers(run.state, tab)).not.toContain("302038:response:1");
  });

  // "an Eagle ally": an ally that is not an Eagle does not wake it.
  lineSpec("302038:A:2", "Alagos: an ally that is not an Eagle is not heard", (effects) => {
    const tab = table(effects, { heroes: [{ code: ALAGOS, seat: 0 }, { code: PAL, seat: 0 }], hand: [{ code: CRITTER, seat: 0 }, { code: EAGLE, seat: 0 }] });
    expect(triggers(played(tab, CRITTER).state, tab)).not.toContain("302038:response:1");
    expect(triggers(played(tab, EAGLE).state, tab)).toContain("302038:response:1");
  });
});

describe("Faunith (302039:A:2)", () => {
  // The quest phase's commit window with Faunith and a Leadership hero to pay, an Eagle ally in hand, and a far enemy in the staging area.
  const scene = (resources = 6, hand = [{ code: EAGLE, seat: 0 }]) => ({ start: "quest" as const, heroes: [{ code: FAUNITH, seat: 0 }, { code: PAL, seat: 0 }], hand, staging: [LURKER], resources });
  const quest = (effects: readonly Effect[], resources?: number) => {
    const tab = table(effects, scene(resources), resources);
    return { tab, run: begin(tab.state), faunith: idsOf(tab, FAUNITH), eagle: idsOf(tab, EAGLE) };
  };

  // "Quest Action: Play an Eagle ally from your hand.": the ally is paid for and enters ready; "Then, you may exhaust that ally to either commit it to the quest": it is committed and exhausted.
  lineSpec("302039:A:2", "Faunith: plays an Eagle ally, then exhausts it to commit it", (effects) => {
    const { tab, run, faunith, eagle } = quest(effects);
    expect(triggers(run.state, tab)).toContain("302039:action:1");
    const asked = used(run, tab, faunith, "302039:action:1");
    // The ally is paid for: the hero's resources went down by its cost.
    const pool = (state: typeof run.state) => (state.seats[0]?.heroes ?? []).reduce((sum, id) => sum + (state.cards[id]?.resources ?? 0), 0);
    expect(asked.state.cards[eagle]?.zone).toBe("play");
    expect(pool(asked.state)).toBe(pool(run.state) - 2);
    expect(choices(asked.state, tab).sort()).toEqual(["commit", "damage", "decline"]);
    const done = answered(asked, tab, "commit");
    expect(done.state.cards[eagle]?.exhausted).toBe(true);
    expect(done.state.cards[eagle]?.committed).toBe(true);
  });

  // "or deal 1 damage to an enemy in the staging area": the ally exhausts and the enemy takes 1 damage; "you may": declining leaves the ally ready and uncommitted.
  lineSpec("302039:A:2", "Faunith: exhausts the ally to deal 1 damage to a staged enemy, or declines", (effects) => {
    const { tab, run, faunith, eagle } = quest(effects);
    const asked = used(run, tab, faunith, "302039:action:1");
    const hit = answered(asked, tab, "damage");
    expect(hit.state.cards[eagle]?.exhausted).toBe(true);
    expect(hit.state.cards[eagle]?.committed).not.toBe(true);
    expect(hit.state.cards[idsOf(tab, LURKER)]?.damage).toBe(1);
    const declined = answered(used(run, tab, faunith, "302039:action:1"), tab, "decline");
    expect(declined.state.cards[eagle]?.exhausted).toBe(false);
    expect(declined.state.cards[eagle]?.committed).not.toBe(true);
    expect(declined.state.cards[idsOf(tab, LURKER)]?.damage ?? 0).toBe(0);
  });

  // "you may exhaust that ally to either commit it to the quest or deal 1 damage": the damage option asks only that the ally can exhaust. With every character barred from questing, the commit option goes and the damage option stays.
  lineSpec("302039:A:2", "Faunith: an Eagle that cannot quest can still be exhausted to deal damage", (effects) => {
    const { tab, run, faunith, eagle } = quest(effects);
    const barred = { ...run, state: { ...run.state, modifiers: [...run.state.modifiers, { instanceId: CHARACTERS_CLASS, sourceId: faunith, stat: "cannotQuest" as const, amount: 1, until: "endOfRound" as const }] } };
    const asked = used(barred, tab, faunith, "302039:action:1");
    expect(choices(asked.state, tab).sort()).toEqual(["damage", "decline"]);
    const hit = answered(asked, tab, "damage");
    expect(hit.state.cards[eagle]?.exhausted).toBe(true);
    expect(hit.state.cards[idsOf(tab, LURKER)]?.damage).toBe(1);
  });

  // "Play": the cost is paid and the resource match is met, so it is not offered with too few resources, with no Eagle ally in the hand, or outside the quest phase.
  lineSpec("302039:A:2", "Faunith: not offered when the Eagle cannot be played, or in another phase", (effects) => {
    // Only a hero of the ally's sphere pays: the Leadership hero holds 1 resource against the cost of 2; with 2 it is offered.
    const poor = quest(effects, 1);
    expect(triggers(poor.run.state, poor.tab), "1 resource for cost 2").not.toContain("302039:action:1");
    const rich = quest(effects, 2);
    expect(triggers(rich.run.state, rich.tab), "2 resources for cost 2").toContain("302039:action:1");
    const noEagle = table(effects, scene(6, [{ code: CRITTER, seat: 0 }]));
    expect(triggers(begin(noEagle.state).state, noEagle), "no Eagle in hand").not.toContain("302039:action:1");
    const planning = table(effects, { ...scene(), start: "planning" });
    expect(triggers(begin(planning.state).state, planning), "planning phase").not.toContain("302039:action:1");
  });
});

describe("Messenger of Manwë (302040:A:2: the bonus ends with the round; 302040:A:3)", () => {
  // "Response: After Messenger of Manwë enters your play area, give an Eagle or Noble hero you control +1 Willpower until the end of the round.": the Eagle and the Noble hero are offered, the Leadership hero with neither trait is not.
  lineSpec("302040:A:2", "Messenger of Manwë: +1 Willpower on an Eagle or Noble hero until the end of the round", (effects) => {
    const tab = table(effects, { heroes: [{ code: PAL, seat: 0 }, { code: NOBLE, seat: 0 }, { code: EAGLEHERO, seat: 0 }], hand: [{ code: MESSENGER, seat: 0 }] });
    const [messenger, noble, eagleHero] = [idsOf(tab, MESSENGER), idsOf(tab, NOBLE), idsOf(tab, EAGLEHERO)];
    const run = played(tab, MESSENGER);
    expect(triggers(run.state, tab)).toContain("302040:response:1");
    const asked = used(run, tab, messenger, "302040:response:1");
    expect(choices(asked.state, tab).sort()).toEqual([noble, eagleHero].sort());
    const done = answered(asked, tab, noble);
    expect(stat(done.state, tab, noble, "willpower")).toBe(stat(run.state, tab, noble, "willpower") + 1);
    expect(stat(done.state, tab, eagleHero, "willpower")).toBe(stat(run.state, tab, eagleHero, "willpower"));
    // The bonus is the card's own and ends with the round.
    expect(stat(endRound(done.state, tab).state, tab, noble, "willpower")).toBe(stat(run.state, tab, noble, "willpower"));
  });

  // "Response: After Messenger of Manwë commits to the quest, give control of it to another player.": in a game of two it passes to the other player, committed and exhausted as it was; in a game of one the Response is not offered.
  const committed = (effects: readonly Effect[], seats: 1 | 2) => {
    const tab = table(effects, { seats, start: "quest", heroes: [{ code: ALAGOS, seat: 0 }, { code: PAL, seat: 0 }, ...(seats === 2 ? [{ code: NOBLE, seat: 1 }] : [])], allies: [{ code: MESSENGER, seat: 0 }] });
    return { tab, messenger: idsOf(tab, MESSENGER), run: sendUnledgered(begin(tab.state), { type: "Commit", cardIds: [idsOf(tab, MESSENGER)] }, tab.ctx) };
  };
  lineSpec("302040:A:3", "Messenger of Manwë: gives control to another player after it commits, and stays committed", (effects) => {
    const { tab, messenger, run } = committed(effects, 2);
    expect(triggers(run.state, tab)).toContain("302040:response:2");
    const given = used(run, tab, messenger, "302040:response:2");
    expect(given.state.cards[messenger]?.controller).toBe(1);
    expect(given.state.seats[1]?.play).toContain(messenger);
    expect(given.state.cards[messenger]?.committed).toBe(true);
    expect(given.state.cards[messenger]?.exhausted).toBe(true);
    const solo = committed(effects, 1);
    expect(triggers(solo.run.state, solo.tab)).not.toContain("302040:response:2");
  });

  // A change of control is an entry into the new controller's play area ("enters a player's play area"): Alagos and Messenger's own first Response hear it, for a hero of the new controller.
  lineSpec("302040:A:2", "Messenger of Manwë: heard on a change of control, for the new controller's heroes", (effects) => {
    const { tab, messenger, run } = committed(effects, 2);
    const given = used(run, tab, messenger, "302040:response:2");
    // Alagos's controller is asked first; once that player passes, the new controller's Response for the Messenger is offered.
    expect(triggers(given.state, tab)).toEqual(["302038:response:1"]);
    const second = sendUnledgered(given, { type: "Pass" }, tab.ctx);
    expect(triggers(second.state, tab)).toEqual(["302040:response:1"]);
    // The new controller's only Noble hero is taken without asking.
    const noble = idsOf(tab, NOBLE);
    expect(stat(used(second, tab, messenger, "302040:response:1").state, tab, noble, "willpower")).toBe(stat(second.state, tab, noble, "willpower") + 1);
  });
});

describe("Veteran Eagle (302041:A:2: the bonus ends with the round)", () => {
  // "each copy of Veteran Eagle you control gets +1 Willpower, +1 Attack and +1 Defense until the end of the round": the copy in play and the one that entered both get them; a copy that enters later does not, and its own Response gives the bonus again to every copy.
  lineSpec("302041:A:2", "Veteran Eagle: every copy in play gets +1/+1/+1 until the end of the round", (effects) => {
    const tab = table(effects, { heroes: [{ code: PAL, seat: 0 }], allies: [{ code: VETERAN, seat: 0 }], hand: [{ code: VETERAN, seat: 0 }, { code: VETERAN, seat: 0 }] });
    const inPlay = tab.ids[VETERAN]?.find((id) => tab.state.cards[id]?.zone === "play") ?? "";
    const [first, second] = (tab.ids[VETERAN] ?? []).filter((id) => tab.state.cards[id]?.zone === "hand");
    const read = (state: typeof tab.state, id: string) => (["willpower", "attack", "defense"] as const).map((which) => stat(state, tab, id, which));
    const base = read(tab.state, inPlay);
    const entered = played(tab, VETERAN);
    const firstOnly = used(entered, tab, first ?? "", "302041:response:1");
    for (const id of [inPlay, first ?? ""]) expect(read(firstOnly.state, id), id).toEqual(base.map((value) => value + 1));
    // The second copy enters after the bonus was given: it has none, and the response it triggers gives each copy 1 more.
    const next = played(tab, VETERAN, firstOnly);
    expect(read(next.state, second ?? ""), "a copy that entered later").toEqual(base);
    const both = used(next, tab, second ?? "", "302041:response:1");
    expect(read(both.state, inPlay)).toEqual(base.map((value) => value + 2));
    expect(read(both.state, second ?? "")).toEqual(base.map((value) => value + 1));
    // The bonus ends with the round.
    expect(read(endRound(both.state, tab).state, inPlay)).toEqual(base);
  });
});

describe("Chieftain of the Skies (302042:A:3)", () => {
  // "Response: After Chieftain of the Skies enters your play area, ready an ally you control.": an exhausted ally of the player is readied.
  lineSpec("302042:A:3", "Chieftain of the Skies: readies an exhausted ally", (effects) => {
    const tab = table(effects, { heroes: [{ code: PAL, seat: 0 }], allies: [{ code: EAGLE, seat: 0 }], hand: [{ code: CHIEFTAIN, seat: 0 }] });
    const [chieftain, eagle] = [idsOf(tab, CHIEFTAIN), idsOf(tab, EAGLE)];
    const tired = { ...tab, state: updateCard(tab.state, eagle, { exhausted: true }) };
    const run = played(tired, CHIEFTAIN);
    expect(triggers(run.state, tired)).toContain("302042:response:1");
    const done = used(run, tired, chieftain, "302042:response:1");
    expect(done.state.cards[eagle]?.exhausted).toBe(false);
  });

  // "the effect must have the potential to change the game state": with every ally ready (the Chieftain enters ready), the Response is not offered.
  it("302042:A:3 Chieftain of the Skies: not offered when no ally is exhausted", () => {
    const effects = EFFECTS;
    const tab = table(effects, { heroes: [{ code: PAL, seat: 0 }], allies: [{ code: EAGLE, seat: 0 }], hand: [{ code: CHIEFTAIN, seat: 0 }] });
    expect(triggers(played(tab, CHIEFTAIN).state, tab)).not.toContain("302042:response:1");
    // Another player's exhausted ally is not an ally "you control".
    const two = table(effects, { seats: 2, heroes: [{ code: PAL, seat: 0 }, { code: NOBLE, seat: 1 }], allies: [{ code: EAGLE, seat: 1 }], hand: [{ code: CHIEFTAIN, seat: 0 }] });
    const tired = { ...two, state: updateCard(two.state, idsOf(two, EAGLE), { exhausted: true }) };
    expect(triggers(played(tired, CHIEFTAIN).state, tired)).not.toContain("302042:response:1");
  });
});
