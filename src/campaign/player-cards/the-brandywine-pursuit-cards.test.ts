// Rules: rr.action, rr.response, rr.attachment-cards, rr.staging-area, rr.damage (data/rules/entries.json).
// The Drúedain allies and attachments of The Brandywine Pursuit (310078 to 310083; A Long-extended Party, fan-made: docs/brief.md, Fan-made content), each printed line tested from the words on the card (data/printed/player-cards.json). The table kit is test/player-cards/tbp-kit.ts.
import { describe, expect, it } from "vitest";

import { EFFECTS } from "../../effects/index.ts";

import { lineSpec } from "../../../test/harness/line-spec.ts";
import { ruleCause } from "../../rules/core/cause.ts";
import { placeDamage } from "../../rules/core/keywords.ts";
import { settle } from "../../rules/engine/machine.ts";
import { updateCard } from "../../rules/core/state.ts";
import { syncConstants } from "../../rules/interpret/constants.ts";
import { legalIntents } from "../../rules/engine/reduce.ts";
import { attach, attacking, enter, hosts, play, sendUnledgered, stat, triggers } from "../../../test/harness/player-table.ts";
import { type Run, type Table, begin, idsOf, send } from "../../../test/harness/scene.ts";
import { BLADE, CELADOR, DARTS, DRU_BURI, IMMUNE, MASTERS, FOE, LOC3, OBJECTIVE, PUKEL, SEER, TOUGH, WOSE, table } from "../../../test/player-cards/tbp-kit.ts";

describe("Drû-buri-Drû (310078:A:1)", () => {
  // "Response: At the end of any phase, exhaust Drû-buri-Drû to move a lore card attached to an encounter card to another eligible encounter card.":
  // Púkel-man (lore, an attachment for a location or an enemy) lies on the first Foe; at the end of the Planning phase the ally exhausts and the Púkel-man moves to the chosen other card.
  const moved = (effects: Parameters<typeof table>[0], where: "enemy" | "location") => {
    const tab0 = table(effects, { heroes: [{ code: WOSE, seat: 0 }], allies: [{ code: DRU_BURI, seat: 0 }, { code: PUKEL, seat: 0 }], staging: [FOE, FOE, LOC3] });
    const [first, second] = tab0.ids[FOE] ?? [];
    const from = where === "enemy" ? first ?? "" : idsOf(tab0, LOC3);
    const tab = attach(tab0, [[idsOf(tab0, PUKEL), from]]);
    const pending = sendUnledgered(begin(tab.state), { type: "Pass" }, tab.ctx);
    return { tab, pending, first: first ?? "", second: second ?? "", loc: idsOf(tab, LOC3), pukel: idsOf(tab, PUKEL), ally: idsOf(tab, DRU_BURI) };
  };
  lineSpec("310078:A:1", "Drû-buri-Drû: at the end of a phase exhausts to move a lore attachment from an enemy to another encounter card", (effects) => {
    const { tab, pending, first, second, loc, pukel, ally } = moved(effects, "enemy");
    expect(triggers(pending.state, tab)).toContain("310078:response:1");
    const used = send(pending, { type: "Trigger", cardId: ally, effectId: "310078:response:1" }, tab.ctx);
    expect(used.state.cards[ally]?.exhausted).toBe(true);
    // The hosts it may take: another enemy or a location, never a hero or an ally of the player.
    expect(legalIntents(used.state, tab.ctx).flatMap((intent) => (intent.type === "Choose" ? [intent.optionId] : [])).sort()).toEqual([second, loc].sort());
    const done = send(used, { type: "Choose", optionId: second }, tab.ctx);
    expect(done.state.cards[pukel]?.host).toBe(second);
    expect(done.state.cards[first]?.attachments ?? []).toEqual([]);
  });

  lineSpec("310078:A:1", "Drû-buri-Drû: moves a lore attachment from a location too, and is not offered with no lore card on an encounter card", (effects) => {
    const { tab, pending, loc, pukel, ally, first } = moved(effects, "location");
    const used = send(pending, { type: "Trigger", cardId: ally, effectId: "310078:response:1" }, tab.ctx);
    const done = send(used, { type: "Choose", optionId: first }, tab.ctx);
    expect(done.state.cards[pukel]?.host).toBe(first);
    expect(done.state.cards[loc]?.attachments ?? []).toEqual([]);
    const bare = table(effects, { heroes: [{ code: WOSE, seat: 0 }], allies: [{ code: DRU_BURI, seat: 0 }], staging: [FOE] });
    expect(triggers(sendUnledgered(begin(bare.state), { type: "Pass" }, bare.ctx).state, bare)).not.toContain("310078:response:1");
  });
});

describe("Drû-buri-Drû (310078:A:1) and Sneak Attack (01023:A:1)", () => {
  // The return is a delayed effect: it resolves before the Responses to the end of the phase (rr.delayed-effects), and a card in the hand answers nothing.
  it("310078:A:1 is not offered once Sneak Attack returned him to the hand at the end of the phase", () => {
    const tab0 = table(EFFECTS, { heroes: [{ code: WOSE, seat: 0 }], allies: [{ code: DRU_BURI, seat: 0 }, { code: PUKEL, seat: 0 }], staging: [FOE, FOE] });
    const tab = attach(tab0, [[idsOf(tab0, PUKEL), tab0.ids[FOE]?.[0] ?? ""]]);
    const ally = idsOf(tab, DRU_BURI);
    const waiting = { id: "d0", until: "endOfPhase" as const, sourceId: null, seat: 0, phase: tab.state.phase, instructions: [{ verb: "ReturnToHand" as const, target: "picked" as const }], uncancelable: null, subjectId: ally };
    const ended = send(begin({ ...tab.state, delayed: [waiting] }), { type: "Pass" }, tab.ctx);
    expect(ended.state.cards[ally]?.zone).toBe("hand");
    expect(triggers(ended.state, tab)).not.toContain("310078:response:1");
  });
});

describe("Drû-buri-Drû (310078:A:1) and Celador (alep.faq-310078)", () => {
  // alep.faq-310078: moving a Trap onto an enemy attaches it, so Celador's Response hears it.
  it("310078:A:1 alep.faq-310078: a Trap moved to another enemy triggers Celador's Response", () => {
    const tab0 = table(EFFECTS, { heroes: [{ code: CELADOR, seat: 0 }], allies: [{ code: DRU_BURI, seat: 0 }, { code: DARTS, seat: 0 }], staging: [FOE, FOE] });
    const [first, second] = tab0.ids[FOE] ?? [];
    const tab = attach(tab0, [[idsOf(tab0, DARTS), first ?? ""]]);
    const pending = sendUnledgered(begin(tab.state), { type: "Pass" }, tab.ctx);
    const used = send(pending, { type: "Trigger", cardId: idsOf(tab, DRU_BURI), effectId: "310078:response:1" }, tab.ctx);
    // The other Foe is the only other card it may go to.
    expect(used.state.cards[idsOf(tab, DARTS)]?.host).toBe(second);
    expect(triggers(used.state, tab)).toContain("300002:response:1");
  });
});

describe("Masters of the Forest and Rivendell Blade (310084:B:1, alep.faq-310084)", () => {
  // alep.faq-310084: an opted-in seat's Rivendell Blade lowers the Defense of a non-unique "immune to player card effects" enemy.
  it("310084:B:1 alep.faq-310084: the Blade lowers an immune enemy's Defense for a seat that opted in, and no other", () => {
    const defense = (optedIn: boolean): number => {
      const tab0 = table(EFFECTS, { heroes: [{ code: WOSE, seat: 0 }], allies: [{ code: BLADE, seat: 0 }, { code: MASTERS, seat: 0 }], engaged: [{ code: IMMUNE, seat: 0 }] });
      const tab = attach(tab0, [[idsOf(tab0, BLADE), idsOf(tab0, WOSE)]]);
      const masters = idsOf(tab, MASTERS);
      const state = optedIn ? syncConstants(updateCard({ ...tab.state, modifiers: [...tab.state.modifiers, { instanceId: masters, sourceId: masters, stat: "optedIn" as const, amount: 1, until: "endOfGame" as const }] }, masters, { face: "B" }), tab.ctx) : tab.state;
      const struck = send(begin(attacking(state)), { type: "DeclareAttackers", enemyId: idsOf(tab, IMMUNE), attackerIds: [idsOf(tab, WOSE)] }, tab.ctx);
      return stat(struck.state, tab, idsOf(tab, IMMUNE), "defense");
    };
    expect(defense(false)).toBe(3);
    expect(defense(true)).toBe(1);
  });
});

describe("Drû-buri-Drû (310078:A:1), objectives", () => {
  // "a lore card attached to an encounter card": an objective is an encounter card, so a Púkel-man on it moves to an enemy.
  lineSpec("310078:A:1", "Drû-buri-Drû: moves a lore attachment from an objective to another encounter card", (effects) => {
    const tab0 = table(effects, { heroes: [{ code: WOSE, seat: 0 }], allies: [{ code: DRU_BURI, seat: 0 }, { code: PUKEL, seat: 0 }], staging: [FOE, OBJECTIVE] });
    const tab = attach(tab0, [[idsOf(tab0, PUKEL), idsOf(tab0, OBJECTIVE)]]);
    const pending = sendUnledgered(begin(tab.state), { type: "Pass" }, tab.ctx);
    expect(triggers(pending.state, tab)).toContain("310078:response:1");
    const used = send(pending, { type: "Trigger", cardId: idsOf(tab, DRU_BURI), effectId: "310078:response:1" }, tab.ctx);
    // The Foe is the only other card it may go to, so nobody is asked.
    expect(used.state.cards[idsOf(tab, PUKEL)]?.host).toBe(idsOf(tab, FOE));
  });
});

// Answers the questions the running effect asks: the option `prefer` when offered, else the first.
function answer(run: Run, tab: Table, prefer: string): Run {
  let next = run;
  for (let guard = 0; guard < 6 && next.state.window?.kind === "choose"; guard += 1) {
    const options = next.state.window.options;
    next = send(next, { type: "Choose", optionId: options.includes(prefer) ? prefer : (options[0] ?? "") }, tab.ctx);
  }
  return next;
}

describe("Drúedain Seer (310079:A:2), the active location", () => {
  // "any 1 location in the staging area": the active location is not in the staging area, so a game whose only location is the active one offers no Response.
  it("310079:A:2 Drúedain Seer: the active location is no target", () => {
    const effects = EFFECTS;
    const tab = table(effects, { start: "quest", heroes: [{ code: WOSE, seat: 0 }], allies: [{ code: SEER, seat: 0 }], active: LOC3 });
    const spent = { ...tab, state: updateCard(tab.state, idsOf(tab, WOSE), { exhausted: true }) };
    const run = send(enter(spent.state, spent, "questCommit"), { type: "Commit", cardIds: [idsOf(spent, SEER)] }, spent.ctx);
    expect(triggers(run.state, spent)).not.toContain("310079:response:1");
  });
});

describe("Drúedain Seer (310079:A:2)", () => {
  // "Response: After Drúedain Seer commits to the quest, place 1 threat token on any 1 location in the staging area to ready any 1 Wose or Scout character.":
  // the Seer commits; the Response puts a Threat token (+1 Threat) on the staged location and readies the exhausted Wose hero; with no location in the staging area it is not offered.
  const committed = (effects: Parameters<typeof table>[0], staging: readonly string[]) => {
    const tab = table(effects, { start: "quest", heroes: [{ code: WOSE, seat: 0 }], allies: [{ code: SEER, seat: 0 }], staging });
    const hero = idsOf(tab, WOSE);
    const spent = { ...tab, state: updateCard(tab.state, hero, { exhausted: true }) };
    const run = send(enter(spent.state, spent, "questCommit"), { type: "Commit", cardIds: [idsOf(spent, SEER)] }, spent.ctx);
    return { tab: spent, run, hero, seer: idsOf(spent, SEER) };
  };
  lineSpec("310079:A:2", "Drúedain Seer: after it commits, places a threat token on a staged location to ready a Wose or Scout character", (effects) => {
    const { tab, run, hero, seer } = committed(effects, [LOC3]);
    expect(triggers(run.state, tab)).toContain("310079:response:1");
    const used = answer(send(run, { type: "Trigger", cardId: seer, effectId: "310079:response:1" }, tab.ctx), tab, hero);
    expect(stat(used.state, tab, idsOf(tab, LOC3), "threat")).toBe(3 + 1);
    expect(used.state.cards[hero]?.exhausted).toBe(false);
    const none = committed(effects, [FOE]);
    expect(triggers(none.run.state, none.tab)).not.toContain("310079:response:1");
  });
});

describe("Poisoned Darts (310081:A:1 to A:3)", () => {
  // "Play Poisoned Darts into the staging area unattached." and "If unattached, attach Poisoned Darts to the next eligible enemy that enters the staging area.": the card is a Trap in the staging area; the next enemy to enter is its host.
  lineSpec("310081:A:1", "Poisoned Darts: played into the staging area unattached", (effects) => {
    const tab = table(effects, { heroes: [{ code: WOSE, seat: 0 }], staging: [FOE], hand: [{ code: DARTS, seat: 0 }] });
    const darts = idsOf(tab, DARTS);
    expect(hosts(tab, darts)).toEqual(["staging"]);
    const run = play(begin(tab.state), tab, darts, "staging");
    expect(run.state.cards[darts]?.zone).toBe("staging");
    expect(run.state.cards[darts]?.host ?? null).toBeNull();
  });

  lineSpec("310081:A:2", "Poisoned Darts: attach to the next enemy that enters the staging area", (effects) => {
    const tab = table(effects, { heroes: [{ code: WOSE, seat: 0 }], staging: [FOE], deck: [TOUGH, TOUGH], hand: [{ code: DARTS, seat: 0 }] });
    const darts = idsOf(tab, DARTS);
    const played = play(begin(tab.state), tab, darts, "staging");
    let run = enter(played.state, tab, "questCommit");
    run = send(run, { type: "Commit", cardIds: [idsOf(tab, WOSE)] }, tab.ctx);
    run = send(run, { type: "Pass" }, tab.ctx);
    const revealed = (tab.ids[TOUGH] ?? []).filter((id) => run.state.cards[id]?.zone === "staging");
    expect(revealed).toHaveLength(1);
    expect(run.state.cards[darts]?.host).toBe(revealed[0]);
    expect(run.state.cards[idsOf(tab, FOE)]?.attachments ?? []).toEqual([]);
  });

  // "Response: When the attached enemy would take any amount of damage, increase that amount by 1.": an optional Response, offered once the damage is placed. 2 damage on the Tough enemy (Toughness 1) is 1; the player who uses the Response makes it 2
  // (2 + 1 - 1), the player who passes leaves it at 1. The enemy with no Darts is never offered it.
  lineSpec("310081:A:3", "Poisoned Darts: an optional Response that increases the damage the attached enemy would take by 1 (before Toughness)", (effects) => {
    const tab0 = table(effects, { heroes: [{ code: WOSE, seat: 0 }], staging: [TOUGH, TOUGH], allies: [{ code: DARTS, seat: 0 }] });
    const [spiked, plain] = tab0.ids[TOUGH] ?? [];
    const tab = attach(tab0, [[idsOf(tab0, DARTS), spiked ?? ""]]);
    const darts = idsOf(tab, DARTS);
    const hit = (id: string, amount: number) => begin(settle(placeDamage(tab.state, id, amount, tab.ctx.cards, [], "player", ruleCause("rr.damage")), tab.ctx, []));
    const offered = hit(spiked ?? "", 2);
    expect(offered.state.cards[spiked ?? ""]?.damage).toBe(1);
    expect(triggers(offered.state, tab)).toContain("310081:response:1");
    expect(send(offered, { type: "Trigger", cardId: darts, effectId: "310081:response:1" }, tab.ctx).state.cards[spiked ?? ""]?.damage).toBe(2);
    expect(sendUnledgered(offered, { type: "Pass" }, tab.ctx).state.cards[spiked ?? ""]?.damage).toBe(1);
    // Toughness takes the whole damage (1 against Toughness 1): the increase is still offered, and makes it 1.
    const none = hit(spiked ?? "", 1);
    expect(none.state.cards[spiked ?? ""]?.damage).toBe(0);
    expect(send(none, { type: "Trigger", cardId: darts, effectId: "310081:response:1" }, tab.ctx).state.cards[spiked ?? ""]?.damage).toBe(1);
    // No Darts, no offer; no damage, no offer.
    expect(triggers(hit(plain ?? "", 2).state, tab)).not.toContain("310081:response:1");
    expect(triggers(hit(spiked ?? "", 0).state, tab)).not.toContain("310081:response:1");
  });
});
