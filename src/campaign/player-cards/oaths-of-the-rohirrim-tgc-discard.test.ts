// Rules: rr.discard-pile-and-victory-display, rr.triggered-ability, rr.cost, rr.in-play-and-out-of-play (data/rules/entries.json).
// Salvaged Supplies (304105), Wandering Spirit (304107) and Relic of Nargothrond (304108) of The Glittering Caves (A Long-extended Party, fan-made: docs/brief.md, The Glittering Caves player card readings): the cards that work from the discard pile.
// The table kit is test/player-cards/tgc-kit.ts.
import { describe, expect, it } from "vitest";

import { EFFECTS } from "../../effects/index.ts";
import { lineSpec } from "../../../test/harness/line-spec.ts";
import { accepted, begin, idsOf } from "../../../test/harness/scene.ts";
import { AMARTHIUL, ENC_GIFT, ERRAND, PUTIN, RAISE, RESOURCEFUL, DWARF, PLAIN, ELFLING, LORD, NOLDOR, RELIC, SPIRIT, STALWART, STEWARD, SUPPLIES, WARRIOR, table, used } from "../../../test/player-cards/tgc-kit.ts";
import { answerFirst, canPlay, choices, chooseIfAsked, discarded, endRound, enter, exhausted, hosts, passAll, play, sendUnledgered, stat, triggers } from "../../../test/harness/player-table.ts";
import type { Effect } from "../../catalog/boundary.ts";
import { settle } from "../../rules/engine/machine.ts";
import { pushCardEffects } from "../../rules/interpret/effect-frames.ts";
import { discardPlayable } from "../../rules/player/planning.ts";
import { syncConstants } from "../../rules/interpret/constants.ts";

describe("Salvaged Supplies (304105:A:1, A:2)", () => {
  const scene = (extra: object = {}) => ({ heroes: [{ code: NOLDOR, seat: 0 }, { code: DWARF, seat: 0 }], ...extra });

  // "Action: Exhaust a character you control to return Salvaged Supplies from your discard pile to your hand.": the character is the cost, and no resource is paid.
  lineSpec("304105:A:2", "Salvaged Supplies: exhaust a character you control to return it from the discard pile to the hand", (effects) => {
    const base = table(effects, scene({ hand: [] }));
    const { tab, ids } = discarded(base, [[SUPPLIES, 0]]);
    const run = begin(tab.state);
    expect(triggers(run.state, tab)).toContain("304105:action:1");
    const asked = used(run, tab, ids[0] ?? "", "304105:action:1");
    // Both heroes are ready: the player picks which one pays.
    expect(asked.state.window).toMatchObject({ kind: "choose", options: [idsOf(tab, NOLDOR), idsOf(tab, DWARF)] });
    const done = chooseIfAsked(asked, tab, idsOf(tab, DWARF));
    expect(done.state.cards[ids[0] ?? ""]?.zone).toBe("hand");
    const heroes = [idsOf(tab, NOLDOR), idsOf(tab, DWARF)];
    expect(heroes.map((id) => done.state.cards[id]?.exhausted)).toEqual([false, true]);
  });

  // "Response: At the end of the refresh phase, if none of your heroes gained any resources from player card effects this round, add 1 resource to the pool of a hero you control.": a hero that gained a resource from a player card (Steward of Gondor) turns it off; the other player's gain does not.
  lineSpec("304105:A:1", "Salvaged Supplies: at the end of the refresh phase, if no hero of yours gained resources from a player card effect this round, add 1 resource", (effects) => {
    const base = table(effects, scene({ hand: [{ code: SUPPLIES, seat: 0 }] }));
    const run = atRefreshEnd(base.state, base);
    expect(triggers(run.state, base)).toContain("304105:response:1");
    const noldor = idsOf(base, NOLDOR);
    const before = base.state.cards[noldor]?.resources ?? 0;
    const done = chooseIfAsked(sendUnledgered(run, { type: "Trigger", cardId: idsOf(base, SUPPLIES), effectId: "304105:response:1", payments: [] }, base.ctx), base, noldor);
    expect(done.state.cards[noldor]?.resources).toBe(before + 1);
    expect(done.state.cards[idsOf(base, SUPPLIES)]?.zone).toBe("discard");
  });

  // The refresh phase runs and its end opens the Response window.
  const atRefreshEnd = (state: Parameters<typeof enter>[0], tab: ReturnType<typeof table>) => enter(state, tab, "refresh");
  // A Steward of Gondor on a hero of `seat` (the Dwarf of the first seat, the Plain hero of the second) adds 2 resources to it.
  const withSteward = (seat: number) => {
    const base = table(EFFECTS, scene({ seats: 2, heroes: [{ code: NOLDOR, seat: 0 }, { code: DWARF, seat: 0 }, { code: PLAIN, seat: 1 }], hand: [{ code: SUPPLIES, seat: 0 }], attached: [{ code: STEWARD, host: seat === 0 ? DWARF : PLAIN }] }));
    const steward = idsOf(base, STEWARD);
    return { base, run: sendUnledgered(begin(base.state), { type: "Trigger", cardId: steward, effectId: "01026:action:1" }, base.ctx) };
  };

  it("304105:A:1 Salvaged Supplies: not offered after a hero of the player gained resources from a player card", () => {
    const { base, run } = withSteward(0);
    expect(triggers(atRefreshEnd(run.state, base).state, base)).not.toContain("304105:response:1");
  });

  it("304105:A:1 Salvaged Supplies: the gain of another player's hero does not count", () => {
    const { base, run } = withSteward(1);
    expect(triggers(atRefreshEnd(run.state, base).state, base)).toContain("304105:response:1");
  });

  it("304105:A:1 Salvaged Supplies: resources an encounter card adds to a hero are no player card gain, so it is offered", () => {
    // The stand-in treasure's own record adds 1 resource to a hero; the engine notes no gain of a player card for it.
    const gift: Effect = { id: `${ENC_GIFT}:forced:1`, cardCode: ENC_GIFT, lines: [], timing: "forced", instructions: [{ verb: "Pick", pick: { type: "hero", control: "you" } }, { verb: "AddResources", amount: 1, to: "picked" }] };
    const base = table([...EFFECTS, gift], scene({ staging: [ENC_GIFT], hand: [{ code: SUPPLIES, seat: 0 }] }));
    const hero = idsOf(base, NOLDOR);
    const pushed = pushCardEffects(base.state, "forced", idsOf(base, ENC_GIFT), 0, false, [gift], base.ctx, []);
    // The stand-in record is not in the registry the cause check reads, so the answer skips that check (`accepted`).
    const given = accepted(settle({ ...pushed, window: null, mode: "stopped" }, base.ctx, []), { type: "Choose", optionId: hero }, base.ctx);
    expect(given.state.cards[hero]?.resources).toBe((base.state.cards[hero]?.resources ?? 0) + 1);
    expect(given.state.modifiers).toEqual(base.state.modifiers);
    expect(triggers(atRefreshEnd(given.state, base).state, base)).toContain("304105:response:1");
  });

  // The resource phase runs for real (its collection, then the extra resources cards give), then the refresh phase's end.
  const afterCollection = (tab: ReturnType<typeof table>) => atRefreshEnd(enter(tab.state, tab, "resourceGrant").state, tab);

  it("304105:A:1 Salvaged Supplies: the plain collection of the resource phase is no player card effect, so it is offered", () => {
    const tab = table(EFFECTS, scene({ hand: [{ code: SUPPLIES, seat: 0 }] }));
    const collected = enter(tab.state, tab, "resourceGrant");
    expect(collected.state.cards[idsOf(tab, NOLDOR)]?.resources).toBe((tab.state.cards[idsOf(tab, NOLDOR)]?.resources ?? 0) + 1);
    expect(triggers(atRefreshEnd(collected.state, tab).state, tab)).toContain("304105:response:1");
  });

  // "collects 1 additional resource" (Resourceful, 04062) is a gain the player card makes (research-2, 304105:A:1).
  it("304105:A:1 Salvaged Supplies: not offered after a hero collected an additional resource from a player card (Resourceful)", () => {
    const tab = table(EFFECTS, scene({ hand: [{ code: SUPPLIES, seat: 0 }], attached: [{ code: RESOURCEFUL, host: DWARF }] }));
    expect(triggers(afterCollection(tab).state, tab)).not.toContain("304105:response:1");
  });

  // The `extraResource` stat of a constant (Amarthiúl, 10115, with 2 enemies engaged) counts the same way.
  it("304105:A:1 Salvaged Supplies: not offered after a hero collected an extraResource gain of a constant (Amarthiúl)", () => {
    const tab = table(EFFECTS, scene({ heroes: [{ code: AMARTHIUL, seat: 0 }, { code: DWARF, seat: 0 }], hand: [{ code: SUPPLIES, seat: 0 }], engaged: [{ code: "grunt", seat: 0 }, { code: "grunt", seat: 0 }] }));
    expect(triggers(afterCollection(tab).state, tab)).not.toContain("304105:response:1");
    const alone = table(EFFECTS, scene({ heroes: [{ code: AMARTHIUL, seat: 0 }, { code: DWARF, seat: 0 }], hand: [{ code: SUPPLIES, seat: 0 }], engaged: [{ code: "grunt", seat: 0 }] }));
    expect(triggers(afterCollection(alone).state, alone)).toContain("304105:response:1");
  });

  // The gain lasts the round: Steward of Gondor's Action in round 1 turns the Response off at the end of round 1's refresh phase, and with no gain in round 2 it is offered at the end of round 2's (rr.limits).
  it("304105:A:1 Salvaged Supplies: the gain of one round does not count in the next", () => {
    const { base, run } = withSteward(0);
    expect(base.state.round).toBe(0);
    expect(triggers(atRefreshEnd(run.state, base).state, base)).not.toContain("304105:response:1");
    const next = endRound(run.state, base);
    expect(next.state.round).toBe(1);
    expect(triggers(atRefreshEnd(next.state, base).state, base)).toContain("304105:response:1");
  });

  // A resource a player card moves to a hero is gained (`faq.moving-resources-is-not-adding`): Errand-rider moves one from the Dwarf to the Noldor hero.
  it("304105:A:1 Salvaged Supplies: not offered after a player card moved a resource to a hero (Errand-rider)", () => {
    const tab = table(EFFECTS, scene({ allies: [{ code: ERRAND, seat: 0 }], hand: [{ code: SUPPLIES, seat: 0 }] }));
    const moved = answerFirst(used(begin(tab.state), tab, idsOf(tab, ERRAND), "05003:action:1"), tab);
    expect(moved.state.cards[idsOf(tab, ERRAND)]?.exhausted).toBe(true);
    expect(triggers(atRefreshEnd(moved.state, tab).state, tab)).not.toContain("304105:response:1");
  });

  // No ready character of the player's own: nothing to pay, so the Action is not offered (rr.cost).
  it("304105:A:2 Salvaged Supplies: not offered with every character exhausted, or from the hand", () => {
    const base = table(EFFECTS, scene({ seats: 2, heroes: [{ code: NOLDOR, seat: 0 }, { code: DWARF, seat: 1 }], hand: [{ code: SUPPLIES, seat: 0 }] }));
    const spent = exhausted(discarded(base, [[SUPPLIES, 0]]).tab, idsOf(base, NOLDOR));
    expect(triggers(begin(spent.state).state, spent)).not.toContain("304105:action:1");
    expect(triggers(begin(base.state).state, base)).not.toContain("304105:action:1");
  });
});

describe("Wandering Spirit (304107:A:1, A:2)", () => {
  const scene = (extra: object = {}) => ({ heroes: [{ code: NOLDOR, seat: 0 }], ...extra });
  // A pile bottom to top; the Spirit is where `rows` puts it.
  const pile = (rows: readonly string[], extra: object = {}) => discarded(table(EFFECTS, scene(extra)), rows.map((code) => [code, 0] as const));
  // The Spirit's id: the cards of a pile are made after the table, so the table's ids do not list them.
  const spiritOf = (ids: readonly string[], rows: readonly string[]) => ids[rows.indexOf(SPIRIT)] ?? "";
  const spiritUp = (rows: readonly string[]) => {
    const { tab, ids } = pile(rows);
    const spirit = spiritOf(ids, rows);
    const run = used(begin(tab.state), tab, spirit, "304107:action:1");
    return { tab, ids, spirit, run };
  };

  // "Cannot enter play.": it cannot be played from the hand, though a Spirit hero could pay for it (rr.cannot).
  lineSpec("304107:A:1", "Wandering Spirit: cannot be played", (effects) => {
    const tab = table(effects, scene({ hand: [{ code: SPIRIT, seat: 0 }] }));
    expect(canPlay(tab.state, tab, idsOf(tab, SPIRIT))).toBe(false);
  });

  // "Cannot enter play": an effect that puts an ally into play from the hand or the discard pile cannot put it there either, while another ally can enter (rr.cannot).
  it("304107:A:1 Wandering Spirit: no effect puts it into play from the hand or the discard pile", () => {
    const fromHand = (ally: string) => {
      const tab = table(EFFECTS, scene({ hand: [{ code: PUTIN, seat: 0 }, { code: ally, seat: 0 }] }));
      return { tab, run: answerFirst(play(begin(tab.state), tab, idsOf(tab, PUTIN)), tab), id: idsOf(tab, ally) };
    };
    const elfling = fromHand(ELFLING);
    expect(elfling.run.state.cards[elfling.id]?.zone).toBe("play");
    const spirit = fromHand(SPIRIT);
    expect(spirit.run.state.cards[spirit.id]?.zone).toBe("hand");
    const base = table(EFFECTS, scene({ hand: [{ code: RAISE, seat: 0 }] }));
    const { tab, ids } = discarded(base, [[SPIRIT, 0]]);
    const raised = answerFirst(play(begin(tab.state), tab, idsOf(tab, RAISE)), tab);
    expect(raised.state.cards[ids[0] ?? ""]?.zone).toBe("discard");
    const pileWith = discarded(base, [[ELFLING, 0]]);
    const ok = answerFirst(play(begin(pileWith.tab.state), pileWith.tab, idsOf(pileWith.tab, RAISE)), pileWith.tab);
    expect(ok.state.cards[pileWith.ids[0] ?? ""]?.zone).toBe("play");
  });

  // "move it up or down by 1 or 2 cards": the move stays inside the pile; Elfling, Spirit, Lord has the Spirit in the middle, so only one card up or down is a place.
  lineSpec("304107:A:2", "Wandering Spirit: moves up or down by 1 or 2 cards inside the pile", (effects) => {
    const base = discarded(table(effects, scene()), [ELFLING, SPIRIT, LORD, ELFLING].map((code) => [code, 0] as const));
    const asked = used(begin(base.tab.state), base.tab, base.ids[1] ?? "", "304107:action:1");
    expect(choices(asked.state, base.tab).sort()).toEqual(["down1", "up1", "up2"]);
  });

  it("304107:A:2 Wandering Spirit: offers only the moves that stay inside the pile", () => {
    const { tab, run } = spiritUp([ELFLING, SPIRIT, LORD]);
    expect(choices(run.state, tab).sort()).toEqual(["down1", "up1"]);
    const top = spiritUp([ELFLING, LORD, SPIRIT]);
    expect(choices(top.run.state, top.tab).sort()).toEqual(["down1", "down2"]);
  });

  it("304107:A:2 Wandering Spirit: not offered alone in the pile, or in the hand", () => {
    const alone = pile([SPIRIT]);
    expect(triggers(begin(alone.tab.state).state, alone.tab)).not.toContain("304107:action:1");
    const hand = table(EFFECTS, scene({ hand: [{ code: SPIRIT, seat: 0 }, { code: ELFLING, seat: 0 }] }));
    expect(triggers(begin(hand.state).state, hand)).not.toContain("304107:action:1");
  });

  // "Then, if it is next to a Noldor ally with a printed cost of 2 or less, you may spend 1 Spirit resource and remove ... to put that ally into play": moved one down, the Elfling (cost 1) is beside it.
  it("304107:A:2 Wandering Spirit: puts the Noldor ally beside it into play for 1 Spirit resource and leaves the game", () => {
    const { tab, ids, spirit, run } = spiritUp([ELFLING, SPIRIT, LORD]);
    const moved = sendUnledgered(run, { type: "Choose", optionId: "down1" }, tab.ctx);
    expect(choices(moved.state, tab).sort()).toEqual(["keep", "put"]);
    const done = sendUnledgered(moved, { type: "Choose", optionId: "put" }, tab.ctx);
    expect(done.state.cards[ids[0] ?? ""]?.zone).toBe("play");
    expect(done.state.cards[spirit]?.zone).toBe("removed");
    const hero = idsOf(tab, NOLDOR);
    expect(done.state.cards[hero]?.resources).toBe((tab.state.cards[hero]?.resources ?? 0) - 1);
  });

  // The move stands when the player declines; the ally of cost 3 beside it, and a pile with no Noldor beside it, give no second choice.
  it("304107:A:2 Wandering Spirit: keeps the move when declined; no ally beside it, no second choice", () => {
    const kept = spiritUp([ELFLING, SPIRIT, LORD]);
    const moved = sendUnledgered(kept.run, { type: "Choose", optionId: "down1" }, kept.tab.ctx);
    const done = sendUnledgered(moved, { type: "Choose", optionId: "keep" }, kept.tab.ctx);
    expect(done.state.seats[0]?.discard).toEqual([kept.spirit, kept.ids[0], kept.ids[2]]);
    const far = spiritUp([ELFLING, SPIRIT, LORD]);
    const up = sendUnledgered(far.run, { type: "Choose", optionId: "up1" }, far.tab.ctx);
    expect(up.state.window?.kind).not.toBe("choose");
    expect(up.state.seats[0]?.discard).toEqual([far.ids[0], far.ids[2], far.spirit]);
  });

  // "(Limit once per round.)": a second use in the round is refused; the next round allows it again.
  it("304107:A:2 Wandering Spirit: once a round for each copy", () => {
    const { tab, run } = spiritUp([ELFLING, SPIRIT, LORD]);
    const moved = sendUnledgered(sendUnledgered(run, { type: "Choose", optionId: "up1" }, tab.ctx), { type: "Pass" }, tab.ctx);
    expect(triggers(moved.state, tab)).not.toContain("304107:action:1");
    const next = endRound(moved.state, tab);
    expect(triggers(next.state, tab)).toContain("304107:action:1");
  });

  // "1 Spirit resource": a hero of another sphere cannot pay it.
  it("304107:A:2 Wandering Spirit: no second choice without a Spirit resource", () => {
    const base = discarded(table(EFFECTS, scene({ heroes: [{ code: WARRIOR, seat: 0 }] })), [[ELFLING, 0], [SPIRIT, 0], [LORD, 0]]);
    const moved = sendUnledgered(used(begin(base.tab.state), base.tab, base.ids[1] ?? "", "304107:action:1"), { type: "Choose", optionId: "down1" }, base.tab.ctx);
    expect(moved.state.window?.kind).not.toBe("choose");
  });
});

describe("Relic of Nargothrond (304108:A:1, A:3)", () => {
  const scene = (extra: object = {}) => ({ heroes: [{ code: WARRIOR, seat: 0 }, { code: NOLDOR, seat: 0 }, { code: DWARF, seat: 0 }], ...extra });
  const fromPile = (copies: number) => discarded(table(EFFECTS, scene()), Array.from({ length: copies }, () => [RELIC, 0] as const));

  // "can be played from your discard pile once per round": the pile is a place to play it from, once for each copy.
  lineSpec("304108:A:1", "Relic of Nargothrond: can be played from the discard pile once per round for each copy", (effects) => {
    const base = discarded(table(effects, scene()), [[RELIC, 0], [RELIC, 0]]);
    const [first, second] = base.ids;
    expect(canPlay(base.tab.state, base.tab, first ?? "")).toBe(true);
    const host = idsOf(base.tab, NOLDOR);
    const played = play(begin(base.tab.state), base.tab, first ?? "", host);
    expect(played.state.cards[first ?? ""]).toMatchObject({ zone: "play", host });
    expect(canPlay(played.state, base.tab, second ?? "")).toBe(true);
  });

  // Discarding Relic is the cost: it returns to the pile and the host keeps +1 of the +2 it gave (the Relic's own +1 is gone).
  it("304108:A:3 Relic of Nargothrond: discarded for +2 Defense until the end of the phase, the +1 of the Relic lost", () => {
    const { tab, ids } = fromPile(1);
    const host = idsOf(tab, NOLDOR);
    const relic = ids[0] ?? "";
    const attached = play(begin(tab.state), tab, relic, host);
    const before = stat(syncConstants(attached.state, tab.ctx), tab, host, "defense");
    const gone = passAll(used(attached, tab, relic, "304108:action:1"), tab.ctx);
    expect(gone.state.cards[relic]?.zone).toBe("discard");
    expect(stat(syncConstants(gone.state, tab.ctx), tab, host, "defense")).toBe(before + 1);
    // The bonus ends with the phase.
    const after = enter(gone.state, tab, "refresh");
    expect(stat(syncConstants(after.state, tab.ctx), tab, host, "defense")).toBe(before - 1);
  });

  // "once per round": the copy discarded that round is not offered a second time from the pile; the next round it is.
  it("304108:A:1 Relic of Nargothrond: a copy discarded again in the round is not played a second time until the next round", () => {
    const { tab, ids } = fromPile(1);
    const relic = ids[0] ?? "";
    const attached = play(begin(tab.state), tab, relic, idsOf(tab, NOLDOR));
    const gone = passAll(used(attached, tab, relic, "304108:action:1"), tab.ctx);
    expect(canPlay(gone.state, tab, relic)).toBe(false);
    const next = enter(endRound(gone.state, tab).state, tab, "planning");
    expect(next.state.round).toBe(1);
    expect(canPlay(next.state, tab, relic)).toBe(true);
  });

  // Relic's once a round is its own permission: a copy it played from the pile that round is spent for that permission only. Stalwart (10165:A:4) grants a play of an attachment from the pile on its hero, and the grant is a permission of its own, so the copy is still offered under the grant (the engine offers it and plays it).
  it("304108:A:1 Relic of Nargothrond: a copy played by its own permission is still played from the pile under Stalwart's grant", () => {
    const base = discarded(table(EFFECTS, scene({ attached: [{ code: STALWART, host: NOLDOR }] })), [[RELIC, 0]]);
    const { tab } = base;
    const relic = base.ids[0] ?? "";
    const granted = used(begin(tab.state), tab, idsOf(tab, STALWART), "10165:action:1");
    const attached = play(granted, tab, relic, idsOf(tab, NOLDOR));
    expect(attached.state.cards[relic]).toMatchObject({ zone: "play", host: idsOf(tab, NOLDOR) });
    expect(attached.state.modifiers.some((modifier) => modifier.stat === "attachmentFromDiscard")).toBe(true);
    const gone = passAll(used(attached, tab, relic, "304108:action:1"), tab.ctx);
    expect(gone.state.cards[relic]?.zone).toBe("discard");
    // The own permission is spent for the round; the grant is not.
    const playable = discardPlayable(gone.state, 0, tab.ctx);
    expect(playable).toContain(relic);
    // A card both grants name is offered once, and every card offered is playable (playWindowReason reads the same list).
    expect(new Set(playable).size).toBe(playable.length);
    expect(canPlay(gone.state, tab, relic)).toBe(true);
    const again = play(gone, tab, relic, idsOf(tab, NOLDOR));
    expect(again.state.cards[relic]).toMatchObject({ zone: "play", host: idsOf(tab, NOLDOR) });
    expect(again.state.modifiers.some((modifier) => modifier.stat === "attachmentFromDiscard")).toBe(false);
    // The grant went with that play: a third play is not offered.
    const third = passAll(used(again, tab, relic, "304108:action:1"), tab.ctx);
    expect(canPlay(third.state, tab, relic)).toBe(false);
  });

  // "Limit 1 per character": a second Relic is not offered the same host.
  it("304108:A:1 Relic of Nargothrond: one for each character", () => {
    const { tab, ids } = fromPile(2);
    const host = idsOf(tab, NOLDOR);
    const played = play(begin(tab.state), tab, ids[0] ?? "", host);
    expect(hosts(tab, ids[1] ?? "", played.state)).not.toContain(host);
    expect(hosts(tab, ids[1] ?? "", played.state)).toContain(idsOf(tab, DWARF));
  });
});
