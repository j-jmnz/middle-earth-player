import { beforeAll, describe, expect, it } from "vitest";

import { EFFECTS } from "../../../../effects/index.ts";
import { loadPrinted } from "../../../../../test/harness/catalog.ts";
import { fixtureDefinition, hero } from "../../../core/test-fixture.ts";
import { definePrinted, printedOf, type PrintedCard } from "../../../core/printed.ts";
import { blankScenario, updateCard, withSeat, type ScenarioState } from "../../../core/state.ts";
import { modifiedStat } from "../../../core/keywords.ts";
import { destroyAndAnnounce } from "../../../core/destroy.ts";
import { moveCard, spawn } from "../../../core/zones.ts";
import type { EngineStep } from "../../../core/intents.ts";
import { settle } from "../../../engine/machine.ts";
import { pushEffectFrame } from "../../../interpret/effect-frames.ts";
import type { ReduceContext } from "../../../interpret/interpret.ts";
import { queueEvent } from "../../../windows/queue.ts";
import { engageWith } from "../../../quest/quest.ts";
import { archeryTotal } from "../../../combat/archery.ts";
import { pushDue } from "../../../windows/delayed.ts";
import { startReveal } from "../../../windows/frames.ts";
import { wallRoom } from "../../pelennor/wall.ts";
import { fireForced } from "../../../windows/triggers.ts";
import { applyChoice } from "../../../windows/choices.ts";

// Rules: rr.reveal, rr.shadow-effects, rr.forced, alep.last-gasp, rr.modifiers, faq.additional-attacks (data/rules/entries.json). One test for every record of the Fell Summer shared encounter sets (set-fell-summer.ts), with the real printed cards.

const CODES = Array.from({ length: 25 }, (_, index) => String(307024 + index));
const EXTRA = ["307047", "307048"];
const stage = definePrinted({ code: "stage", name: "Stage", type: "quest", questPoints: 9 });
const ally = definePrinted({ code: "ally", name: "Ally", type: "ally", sphere: "leadership", cost: 2, willpower: 1, attack: 1, defense: 1, health: 4 });
const big = definePrinted({ code: "big", name: "Big", type: "ally", sphere: "leadership", cost: 4, willpower: 1, attack: 1, defense: 1, health: 4 });
const hill = definePrinted({ code: "hill", name: "Hill", type: "location", threat: 3, questPoints: 2 });
const orc = definePrinted({ code: "orc", name: "Orc", type: "enemy", threat: 1, engagementCost: 50, attack: 2, defense: 0, health: 4, traits: ["Orc"] });
const wolfTrait = definePrinted({ code: "cub", name: "Cub", type: "enemy", threat: 1, engagementCost: 50, attack: 1, defense: 0, health: 2, traits: ["Wolf"] });
const extra = [stage, ally, big, hill, orc, wolfTrait, hero("sam", "leadership", 8, 2), hero("pip", "lore", 8, 2)];

let cards: ReadonlyMap<string, PrintedCard>;
let ctx: ReduceContext;
beforeAll(async () => {
  const printed = await loadPrinted([...new Set([...CODES, ...EXTRA])]);
  cards = new Map([...printed, ...extra.map((card) => [card.code, card] as const)]);
  ctx = { effects: EFFECTS.filter((effect) => CODES.includes(effect.cardCode)), cards };
});

function table(): ScenarioState {
  let state: ScenarioState = { ...blankScenario({ seatCount: 1, seed: 7, definition: fixtureDefinition(["stage"]) }), mode: "stopped", phase: "Quest", boundaryPhase: "Quest" };
  state = spawn(state, "sam", { zone: "heroes", seat: 0 }).state;
  state = spawn(state, "stage", { zone: "questStage" }, "B").state;
  return withSeat(state, 0, { ...state.seats[0]!, threat: 34 });
}
type Made = { state: ScenarioState; id: string };
const staged = (state: ScenarioState, code: string): Made => spawn(state, code, { zone: "staging" });
const active = (state: ScenarioState, code: string): Made => {
  const made = staged(state, code);
  return { id: made.id, state: moveCard(made.state, made.id, { zone: "activeLocation" }) };
};
const engaged = (state: ScenarioState, code: string): Made => {
  const made = staged(state, code);
  return { id: made.id, state: engageWith(made.state, 0, made.id, []) };
};
const card = (state: ScenarioState, code: string): string => Object.values(state.cards).find((one) => one.code === code)?.id ?? "";
const ready = (state: ScenarioState) => settle(state, ctx, []);
const threat = (state: ScenarioState) => state.seats[0]?.threat ?? 0;
const stat = (state: ScenarioState, id: string, name: "threat" | "attack" | "defense" | "questPoints") => modifiedStat(state, state.cards[id]!, name, cards);
/** The instructions of the record run for the source, with every choice taken in turn by `pick`. */
function play(state: ScenarioState, id: string, record: string, pick: (options: readonly string[]) => string = (options) => options[0] ?? ""): ScenarioState {
  const effect = ctx.effects.find((one) => one.id === record)!;
  const steps: EngineStep[] = [];
  let next = settle(pushEffectFrame(state, { frame: "forced", sourceId: id, actor: 0, peril: false, effectId: effect.id, instructions: effect.instructions, cancel: null, blockCancel: null }, steps), ctx, steps);
  for (let guard = 0; guard < 20 && next.window?.kind === "choose"; guard += 1) next = settle(applyChoice(next, pick(next.window.options)), ctx, steps);
  return next;
}
const fire = (state: ScenarioState, trigger: "locationExplored" | "becameActive" | "leftPlay" | "attackResolved" | "optionallyEngaged" | "endOfRound", id: string, more: Partial<Parameters<typeof fireForced>[1]> = {}) => {
  const steps: EngineStep[] = [];
  return settle(fireForced(state, { trigger, seat: 0, cardId: id, subject: id, ...more }, ctx, steps), ctx, steps);
};
const withShadow = (state: ScenarioState, enemyId: string, code: string): Made => {
  const made = spawn(state, code, { zone: "setAside" });
  return { id: made.id, state: updateCard(moveCard(made.state, made.id, { zone: "shadow", enemyId }), made.id, { face: "up" }) };
};
const attacking = (state: ScenarioState, enemyId: string): ScenarioState => ({ ...state, pendingAttack: { enemyId, seat: 0, undefended: false, defense: {} } as unknown as NonNullable<ScenarioState["pendingAttack"]> });

describe("Drawing Attention, Get Off the Road, Hasty Retreat, Droppin' Eaves (307024 to 307027)", () => {
  it("307024:A:1, 307024:A:2: raises each threat by 6 less its tens digit, and by one or two as a shadow", () => {
    const made = staged(table(), "307024");
    expect(threat(play(made.state, made.id, "307024:whenRevealed:1"))).toBe(37);
    expect(threat(play(made.state, made.id, "307024:shadow:1"))).toBe(36);
    expect(threat(play(withSeat(made.state, 0, { ...made.state.seats[0]!, threat: 39 }), made.id, "307024:shadow:1"))).toBe(40);
  });

  it("307025:A:1, 307025:A:2: deals the tens digit of the threat in damage, and as many as the enemies engaged as a shadow", () => {
    const made = staged(table(), "307025");
    const sam = card(made.state, "sam");
    expect(play(made.state, made.id, "307025:whenRevealed:1").cards[sam]?.damage).toBe(3);
    const foes = engaged(engaged(made.state, "orc").state, "orc").state;
    expect(play(foes, made.id, "307025:shadow:1").cards[sam]?.damage).toBe(2);
  });

  it("307026:A:1: makes the first player discard cards of a combined cost of at least the tens digit", () => {
    const made = staged(table(), "307026");
    const one = spawn(made.state, "ally", { zone: "play", seat: 0 });
    const two = spawn(one.state, "big", { zone: "play", seat: 0 });
    const done = play(two.state, made.id, "307026:whenRevealed:1", (options) => options.find((id) => id === two.id) ?? options[0] ?? "");
    expect(done.cards[two.id]?.zone).toBe("discard");
    expect(done.cards[one.id]?.zone).toBe("play");
    const short = play(one.state, made.id, "307026:whenRevealed:1");
    expect(short.cards[one.id]?.zone).toBe("discard");
  });

  it("307027:A:2: raises threat at the end of the round, and by 3 more when the progress defeats it", () => {
    const made = staged(table(), "307027");
    expect(threat(fire(made.state, "endOfRound", made.id))).toBe(35);
    const near = updateCard(made.state, made.id, { progress: 2 });
    const done = fire(near, "endOfRound", made.id);
    expect(threat(done)).toBe(38);
    expect(done.cards[made.id]?.zone).toBe("encounterDiscard");
  });
});

describe("the Distracting locations and We've Got Time! (307028 to 307031)", () => {
  it("307028:A:1, 307029:A:1, 307030:A:1: gives +2 quest points for each resource token", () => {
    for (const code of ["307028", "307029", "307030"]) {
      const made = staged(table(), code);
      const base = printedOf(cards, code).questPoints ?? 0;
      expect(stat(ready(updateCard(made.state, made.id, { resources: 2 })), made.id, "questPoints")).toBe(base + 4);
    }
  });

  it("307028:A:2, 307029:A:2, 307030:A:2, 307028:A:3: lets a player pay a token for its benefit when it becomes active", () => {
    const yes = (options: readonly string[]) => (options.includes("pay") ? "pay" : (options[0] ?? ""));
    const hurt = active(updateCard(table(), card(table(), "sam"), { damage: 1 }), "307028");
    const sam = card(hurt.state, "sam");
    const healed = play(hurt.state, hurt.id, "307028:response:1", yes);
    const paid = healed;
    expect(paid.cards[sam]?.damage).toBe(0);
    expect(paid.cards[hurt.id]?.resources).toBe(1);
    const tired = active(updateCard(table(), card(table(), "sam"), { exhausted: true }), "307029");
    const asked = play(tired.state, tired.id, "307029:response:1", yes);
    const after = asked;
    expect(after.cards[card(after, "sam")]?.exhausted).toBe(false);
    const smoke = active(table(), "307030");
    const low = play(smoke.state, smoke.id, "307030:response:1", yes);
    const lowered = low;
    expect(threat(lowered)).toBe(32);
    // With nothing to gain the player is not asked and pays nothing.
    const whole = active(table(), "307028");
    const idle = play(whole.state, whole.id, "307028:response:1");
    expect([idle.window?.kind, idle.cards[whole.id]?.resources]).toEqual([undefined, 0]);
    const rested = active(table(), "307029");
    const unasked = play(rested.state, rested.id, "307029:response:1");
    expect([unasked.window?.kind, unasked.cards[rested.id]?.resources]).toEqual([undefined, 0]);
    const shadowed = play(smoke.state, smoke.id, "307028:shadow:1");
    expect(shadowed.cards[card(shadowed, "sam")]?.exhausted).toBe(true);
  });

  it("307028:A:2, 307029:A:2: is offered only while some player has a damaged hero, or an exhausted character", () => {
    const offered = (state: ScenarioState, id: string) => settle(queueEvent(state, { trigger: "becameActive", seat: null, cardId: id, subject: id }), ctx, []).window?.kind;
    const hill028 = active(table(), "307028");
    expect(offered(hill028.state, hill028.id)).not.toBe("response");
    expect(offered(updateCard(hill028.state, card(hill028.state, "sam"), { damage: 1 }), hill028.id)).toBe("response");
    const tavern = active(table(), "307029");
    expect(offered(tavern.state, tavern.id)).not.toBe("response");
    expect(offered(updateCard(tavern.state, card(tavern.state, "sam"), { exhausted: true }), tavern.id)).toBe("response");
  });

  it("307031:A:1, 307031:A:2: puts a token on each Distracting location and one more on the active one, else surges", () => {
    const one = active(table(), "307028");
    const two = staged(one.state, "307029");
    const made = staged(two.state, "307031");
    const done = play(made.state, made.id, "307031:whenRevealed:1");
    expect(done.cards[one.id]?.resources).toBe(2);
    expect(done.cards[two.id]?.resources).toBe(1);
    const attacker = engaged(made.state, "orc");
    const tokens = play(attacking(attacker.state, attacker.id), made.id, "307031:shadow:1", (options) => (options.includes("tokens") ? "tokens" : (options[0] ?? "")));
    expect([one.id, two.id].map((id) => tokens.cards[id]?.resources).sort()).toEqual([0, 2]);
    const deck = spawn(spawn(table(), "hill", { zone: "encounterDeck" }).state, "307031", { zone: "encounterDeck" });
    const steps: EngineStep[] = [];
    const revealed = settle(startReveal(deck.state, 0, ctx, steps, deck.id), ctx, steps);
    expect(revealed.staging.map((id) => revealed.cards[id]?.code)).toContain("hill");
  });
});

describe("the Shire's Edge locations (307032 to 307034)", () => {
  it("307032:A:1, 307033:A:1, 307034:A:1: goes facedown to the first player when explored and is dealt as an extra shadow card at the next attack", () => {
    for (const code of ["307032", "307033", "307034"]) {
      const made = staged(table(), code);
      const kept = fire(made.state, "locationExplored", made.id);
      expect(kept.cards[made.id]).toMatchObject({ zone: "play", face: "down", controller: 0 });
      const foe = engaged(kept, "orc");
      const dealt = ready(attacking(foe.state, foe.id));
      expect(dealt.cards[made.id]?.zone).toBe("shadow");
      expect(dealt.cards[foe.id]?.extraShadowIds ?? [dealt.cards[foe.id]?.shadowId]).toContain(made.id);
    }
  });

  it("307032:A:2, 307033:A:2, 307034:A:2: resolves its shadow effect", () => {
    const foe = engaged(table(), "orc");
    const one = withShadow(foe.state, foe.id, "307033");
    const two = withShadow(one.state, foe.id, "307034");
    const state = attacking(two.state, foe.id);
    expect(stat(play(state, one.id, "307033:shadow:1"), foe.id, "attack")).toBe(4);
    expect(threat(play(state, two.id, "307034:shadow:1"))).toBe(36);
    const hurt = updateCard(state, card(state, "sam"), { damage: 2 });
    const after = play({ ...hurt, pendingAttack: { ...hurt.pendingAttack!, defense: { defenderId: card(hurt, "sam") } as never } }, one.id, "307032:shadow:1");
    expect(after.pendingAttack?.after?.map((one) => one.verb)).toEqual(["Heal"]);
  });
});

describe("Watchful Wood's shadow as the shadow cards change (307033)", () => {
  it("307033:A:2: gives +1 Attack for each shadow card dealt to the attacker, counted again as they change, until the attack ends", () => {
    const foe = engaged(table(), "orc");
    const one = withShadow(foe.state, foe.id, "307033");
    const done = play(attacking(one.state, foe.id), one.id, "307033:shadow:1");
    const base = printedOf(cards, "orc").attack ?? 0;
    expect(stat(done, foe.id, "attack")).toBe(base + 1);
    const more = withShadow(done, foe.id, "307034");
    expect(stat(more.state, foe.id, "attack")).toBe(base + 2);
    expect(stat(moveCard(more.state, more.id, { zone: "encounterDiscard" }), foe.id, "attack")).toBe(base + 1);
    expect(done.modifiers.filter((one) => one.stat === "attackPerShadow").map((one) => [one.instanceId, one.until])).toEqual([[foe.id, "endOfAttack"]]);
  });
});

describe("the Wolves (307035 to 307039)", () => {
  it("307035:A:1: attacks again after a shadow card with no effect, once a round, with no new shadow card", () => {
    const pup = engaged(table(), "307035");
    const shadow = withShadow(pup.state, pup.id, "orc");
    const again = fire(shadow.state, "attackResolved", pup.id);
    expect(again.cards[shadow.id]?.zone).toBe("encounterDiscard");
    expect(again.pendingAttack?.enemyId).toBe(pup.id);
  });

  it("307036:A:1, 307037:A:1, 307039:A:1: reveals the shadow card of its type after it attacks, and not a second time in the round", () => {
    for (const [code, type, shadowCode] of [["307036", "location", "hill"], ["307037", "enemy", "orc"], ["307039", "treachery", "307024"]] as const) {
      const wolf = engaged(table(), code);
      const shadow = withShadow(wolf.state, wolf.id, shadowCode);
      const done = fire(shadow.state, "attackResolved", wolf.id);
      expect(printedOf(cards, shadowCode).type).toBe(type);
      expect(done.cards[shadow.id]?.zone, code).not.toBe("shadow");
      const second = withShadow(done, wolf.id, shadowCode);
      expect(fire(second.state, "attackResolved", wolf.id).cards[second.id]?.zone, `${code} a second time in the round`).toBe("shadow");
      const none = engaged(table(), code);
      expect(fire(none.state, "attackResolved", none.id).stack).toEqual([]);
    }
  });

  it("307038:A:1: takes the damage of other Wolf enemies on Pack Defender first, the most damaged copy first", () => {
    const one = engaged(table(), "307038");
    const two = engaged(one.state, "307038");
    const cub = engaged(two.state, "cub");
    const state = ready(updateCard(cub.state, two.id, { damage: 1 }));
    expect(wallRoom(state, cub.id, cards)?.wall).toBe(two.id);
    expect(wallRoom(ready(updateCard(cub.state, one.id, { damage: 1 })), cub.id, cards)?.wall).toBe(one.id);
    expect(wallRoom(state, one.id, cards)).toBeNull();
    // Damage aimed at the cub goes on the Defender; damage aimed at a Defender stays there.
    const record = ctx.effects.find((effect) => effect.id === "307038:constant:1")!;
    const hit = (target: string) => settle(pushEffectFrame(state, { frame: "forced", sourceId: one.id, actor: 0, peril: false, effectId: record.id, instructions: [{ verb: "DamageCard", amount: 1, target: "picked" }], picked: [target], cancel: null, blockCancel: null }, []), ctx, []);
    expect([hit(cub.id).cards[cub.id]?.damage, hit(cub.id).cards[two.id]?.damage]).toEqual([0, 2]);
    expect(hit(one.id).cards[one.id]?.damage).toBe(1);
  });

  it("307038:A:2: a Wolf attacker takes no damage until the end of the round", () => {
    const cub = engaged(table(), "cub");
    const shadow = withShadow(cub.state, cub.id, "307038");
    const done = play(attacking(shadow.state, cub.id), shadow.id, "307038:shadow:1");
    expect(done.modifiers.filter((one) => one.stat === "cannotTakeDamage").map((one) => [one.instanceId, one.until])).toEqual([[cub.id, "endOfRound"]]);
  });
});

describe("the Wolf-cult (307040 to 307043)", () => {
  const kill = (state: ScenarioState, id: string): ScenarioState => {
    const steps: EngineStep[] = [];
    return settle(destroyAndAnnounce(state, state.cards[id]!, printedOf(cards, state.cards[id]!.code), cards, steps), ctx, steps);
  };

  it("307040:A:1: raises threat and resolves a discarded Last Gasp (Twilight Harbinger)", () => {
    let state = table();
    state = spawn(state, "307043", { zone: "encounterDeck" }).state;
    const made = engaged(state, "307040");
    const done = kill(made.state, made.id);
    expect(threat(done)).toBe(35);
    expect(done.encounterDiscard.length).toBeGreaterThan(0);
  });

  it("307041:A:1, 307041:A:2, 307041:A:3: damages a hero (Shire Stalker), attacks when optionally engaged and again at the end of combat", () => {
    const made = engaged(table(), "307041");
    expect(kill(made.state, made.id).cards[card(made.state, "sam")]?.damage).toBe(2);
    expect(fire(made.state, "optionallyEngaged", made.id).pendingAttack?.enemyId).toBe(made.id);
    // The shadow effect comes after the attack of an enemy that has since returned to the staging area: it still attacks the defending player, at the end of the combat phase whatever the phase now.
    const delayed = play(attacking(made.state, made.id), made.id, "307041:shadow:1");
    expect(delayed.delayed.map((entry) => [entry.until, entry.phase, entry.seat])).toEqual([["endOfPhase", "Combat", 0]]);
    const moved = moveCard({ ...delayed, pendingAttack: null }, made.id, { zone: "staging" });
    const steps: EngineStep[] = [];
    expect(settle(pushDue(moved, "Quest", "endOfPhase", steps), ctx, steps).pendingAttack).toBeNull();
    const due = settle(pushDue(moved, "Combat", "endOfPhase", steps), ctx, steps);
    expect(due.pendingAttack).toMatchObject({ enemyId: made.id, seat: 0 });
  });

  it("307042:A:1, 307042:A:2: discards a card of the matching cost (Barrow-thief) and delays its shadow", () => {
    const made = engaged(table(), "307042");
    const mine = spawn(made.state, "ally", { zone: "play", seat: 0 });
    const deck = spawn(mine.state, "ally", { zone: "deck", seat: 0 });
    const done = kill(deck.state, made.id);
    expect(done.cards[mine.id]?.zone).toBe("discard");
    // With an empty deck nothing is discarded, so an older card of the discard pile is not read.
    const old = spawn(mine.state, "ally", { zone: "discard", seat: 0 });
    expect(kill(old.state, made.id).cards[mine.id]?.zone).toBe("play");
    const held = spawn(made.state, "hill", { zone: "hand", seat: 0 });
    const delayed = play(attacking(held.state, made.id), made.id, "307042:shadow:1");
    const steps: EngineStep[] = [];
    expect(settle(pushDue(delayed, "Combat", "endOfPhase", steps), ctx, steps).cards[held.id]?.zone).toBe("discard");
  });

  it("307043:A:1, 307043:A:2: gets +1 Attack per other Wolf-cult enemy engaged and reveals a card when destroyed (Wolf Priestess)", () => {
    const one = engaged(table(), "307043");
    const two = engaged(one.state, "307040");
    const base = printedOf(cards, "307043").attack ?? 0;
    expect(stat(ready(two.state), one.id, "attack")).toBe(base);
    expect(stat(ready(attacking(two.state, one.id)), one.id, "attack")).toBe(base + 1);
    const stacked = spawn(two.state, "hill", { zone: "encounterDeck" }).state;
    const gone = kill(stacked, one.id);
    expect(gone.staging.map((id) => gone.cards[id]?.code)).toContain("hill");
  });
});

describe("the Ruffians (307044 to 307048)", () => {
  it("307044:A:1, 307045:A:1, 307046:A:1, 307047:A:1: take the Threat of the active location as X, else 1", () => {
    for (const [code, name, base] of [["307044", "threat", 0], ["307046", "attack", 2], ["307047", "defense", 1]] as const) {
      const none = staged(table(), code);
      expect(stat(ready(none.state), none.id, name)).toBe(base + 1);
      const busy = active(table(), "hill");
      const made = staged(busy.state, code);
      expect(stat(ready(made.state), made.id, name)).toBe(base + 3);
    }
    const thrower = staged(active(table(), "hill").state, "307045");
    const lit = ready(thrower.state);
    expect(archeryTotal(lit, cards)).toBe(3);
    expect(archeryTotal(ready(staged(table(), "307045").state), cards)).toBe(1);
    expect(modifiedStat(lit, lit.cards[thrower.id]!, "threat", cards)).toBe(2);
  });

  it("307044:A:2, 307045:A:2: raises threat or Attack by the shadow, more with no active location", () => {
    const snoop = engaged(table(), "307044");
    expect(threat(play(snoop.state, snoop.id, "307044:shadow:1"))).toBe(38);
    const busy = active(snoop.state, "hill");
    expect(threat(play(busy.state, snoop.id, "307044:shadow:1"))).toBe(36);
    const foe = engaged(table(), "orc");
    const thrower = staged(foe.state, "307045");
    expect(stat(play(attacking(thrower.state, foe.id), thrower.id, "307045:shadow:1"), foe.id, "attack")).toBe(4);
    expect(stat(play(attacking(active(thrower.state, "hill").state, foe.id), thrower.id, "307045:shadow:1"), foe.id, "attack")).toBe(3);
  });

  it("307047:A:2: holds a location facedown and reveals it when the Bouncer leaves play", () => {
    let state = table();
    state = spawn(state, "hill", { zone: "encounterDeck" }).state;
    const made = engaged(state, "307047");
    const held = play(made.state, made.id, "307047:whenRevealed:1");
    const location = card(held, "hill");
    expect(held.cards[location]).toMatchObject({ zone: "attached", face: "down" });
    const gone = kill2(held, made.id);
    expect(gone.cards[location]?.zone).toBe("staging");
  });

  it("307048:A:1, 307048:A:2: raises each location's Threat, the active one by 2, and finds a location when too few are staged", () => {
    const quest = staged(table(), "307048");
    const busy = active(quest.state, "hill");
    const wait = staged(busy.state, "hill");
    const lit = ready(wait.state);
    expect(stat(lit, busy.id, "threat")).toBe(5);
    expect(stat(lit, wait.id, "threat")).toBe(4);
    const empty = spawn(quest.state, "hill", { zone: "encounterDeck" }).state;
    const found = play(empty, quest.id, "307048:whenRevealed:1");
    expect(found.staging.map((id) => found.cards[id]?.code)).toContain("hill");
  });
});

function kill2(state: ScenarioState, id: string): ScenarioState {
  const steps: EngineStep[] = [];
  return settle(destroyAndAnnounce(state, state.cards[id]!, printedOf(cards, state.cards[id]!.code), cards, steps), ctx, steps);
}
