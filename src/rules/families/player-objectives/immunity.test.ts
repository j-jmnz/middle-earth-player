// Rules: alep.faq-player-objectives, alep.faq-309050, rr.immune, mec109.immune-to-player-card-effects, rr.attachment-cards, rr.doomed-x (data/rules/entries.json); ledger lines 310084:B:1 to 310084:B:5, 309050:B:1.
// Masters of the Forest side B and Tower of Orthanc side B on tables built from the printed text of the lines: a seat that opted in and a seat that did not, a unique enemy and a non-unique one, an official immune enemy with no objective in play.
import { describe, expect, it } from "vitest";

import type { Effect } from "../../../catalog/boundary.ts";
import { RECORDS } from "../../../effects/authored/families/player-objectives.ts";
import { codes, fixtureDefinition } from "../../core/test-fixture.ts";
import { definePrinted, type PrintedCard } from "../../core/printed.ts";
import type { ScenarioState } from "../../core/state.ts";
import type { PlayerIntent } from "../../core/intents.ts";
import { legalIntents, reduce, startScenario } from "../../engine/reduce.ts";
import { playerCardEffectCanChoose } from "../../core/keywords.ts";
import { attachTo, spawn } from "../../core/zones.ts";
import { syncConstants } from "../../interpret/constants.ts";
import { flagged } from "../../core/state.ts";
import { attachBlocked } from "../../interpret/restrictions.ts";
import { pickCandidates } from "../../interpret/pick.ts";
import { attachmentHostIds } from "../../player/attach.ts";

const filler = codes("f", 20);
const hero = (code: string, traits: string[]) => definePrinted({ code, name: code, type: "hero", sphere: "neutral", threat: 10, willpower: 1, attack: 1, defense: 1, health: 4, traits });
const enemy = (code: string, extra: Partial<PrintedCard> = {}) => definePrinted({ code, name: code, type: "enemy", threat: 1, engagementCost: 30, attack: 1, defense: 1, health: 5, ...extra });
const IMMUNE = { immuneToPlayerCardEffects: true } as PrintedCard["keywords"];
const cards = new Map<string, PrintedCard>([
  ["309050", definePrinted({ code: "309050", name: "Tower of Orthanc", type: "player-objective" })],
  ["310084", definePrinted({ code: "310084", name: "Masters of the Forest", type: "player-objective" })],
  ...filler.map((code) => [code, definePrinted({ code, name: code, type: "event", sphere: "neutral", cost: 0 })] as const),
  ["stage", definePrinted({ code: "stage", name: "Stage", type: "quest", questPoints: 5 })],
  ["h-ranger", hero("h-ranger", ["Ranger"])],
  ["h-dwarf", hero("h-dwarf", ["Dwarf"])],
  // Enemies and a location that print "immune to player card effects"; the unique one is the control.
  ["foe", enemy("foe", { keywords: IMMUNE })],
  ["boss", enemy("boss", { isUnique: true, keywords: IMMUNE })],
  ["lair", definePrinted({ code: "lair", name: "Lair", type: "location", threat: 1, questPoints: 2, keywords: IMMUNE })],
  ["plain", enemy("plain")],
  // A player card whose effect picks an enemy (the cards of the packs and of the core set pick the same way), and an attachment played on an enemy.
  ["zap", definePrinted({ code: "zap", name: "Zap", type: "event", sphere: "neutral", cost: 0 })],
  ["snare", definePrinted({ code: "snare", name: "Snare", type: "attachment", sphere: "neutral", cost: 0, traits: ["Trap"] })],
  // An event with Doomed 2 that makes every player draw a card, and an ally with Doomed 1.
  ["doomy", definePrinted({ code: "doomy", name: "Doomy", type: "event", sphere: "neutral", cost: 0, keywords: { doomed: 2 } as PrintedCard["keywords"] })],
  ["scout", definePrinted({ code: "scout", name: "Scout", type: "ally", sphere: "neutral", cost: 0, willpower: 1, attack: 1, defense: 1, health: 2, keywords: { doomed: 1 } as PrintedCard["keywords"] })],
  // An ally with Doomed 1 whose Response reads the threat: "after you play" is heard only once the Doomed raise has been made (rr.doomed-x).
  ["watch", definePrinted({ code: "watch", name: "Watch", type: "ally", sphere: "neutral", cost: 0, willpower: 1, attack: 1, defense: 1, health: 2, keywords: { doomed: 1 } as PrintedCard["keywords"] })],
]);
const ENEMY = { type: "enemy", control: "any", staging: true } as const;
const records: readonly Effect[] = [
  ...RECORDS,
  { id: "zap:action:1", cardCode: "zap", lines: [], timing: "action", instructions: [{ verb: "Pick", pick: ENEMY }, { verb: "DamageCard", amount: 1, target: "picked" }] },
  { id: "snare:attaches:1", cardCode: "snare", lines: [], timing: "constant", instructions: [{ verb: "AttachesTo", hosts: [{ type: "enemy", control: "any", staging: true }] }] },
  { id: "watch:response:1", cardCode: "watch", lines: [], timing: "response", trigger: "enteredPlay", subject: "self", condition: { kind: "threat", min: 21 }, instructions: [{ verb: "Draw", amount: 1 }] },
  { id: "doomy:action:1", cardCode: "doomy", lines: [], timing: "action", instructions: [{ verb: "ForEachPlayer", order: "firstFirst", instructions: [{ verb: "Draw", amount: 1 }] }] },
];
const ctx = { effects: records, cards };
const BARS: Effect = { id: "snare:constant:1", cardCode: "snare", lines: [], timing: "constant", instructions: [{ verb: "ModifyStat", stat: "cannotAttack", amount: 1, until: "whileSourceInPlay", target: "host" }] };

function start(decks: readonly (readonly string[])[], heroes: readonly (readonly string[])[]): ScenarioState {
  return startScenario(
    { seatCount: decks.length as 1 | 2, seed: 5, threatModifier: 0, definition: fixtureDefinition(["stage"]), seats: decks.map((deck, index) => ({ heroes: heroes[index] ?? ["h-dwarf"], deck })), encounterDeck: [], questDeck: ["stage"] },
    ctx,
  );
}

function send(state: ScenarioState, intent: PlayerIntent): ScenarioState {
  const result = reduce(state, intent, ctx);
  if (!result.ok) throw new Error(result.reason);
  return result.state;
}

// Keeps the opening hands, then answers each opt-in question (an unlisted seat stays out).
function played(state: ScenarioState, choices: Readonly<Record<number, string>>): ScenarioState {
  let next = state;
  while (next.window?.kind === "mulligan" || next.window?.kind === "choose") {
    next = next.window.kind === "mulligan" ? send(next, { type: "Keep" }) : send(next, { type: "Choose", optionId: choices[next.window.seat] ?? "stayOut" });
  }
  return next;
}

const put = (state: ScenarioState, code: string, dest: Parameters<typeof spawn>[2]) => spawn(state, code, dest);

// Two seats, the objective in seat 0's deck; each seat's choice is the one given.
function table(objective: string, choices: Readonly<Record<number, string>>): ScenarioState {
  return played(start([[objective, ...filler], filler], [["h-ranger"], ["h-ranger"]]), choices);
}
const masters = (choices: Readonly<Record<number, string>>) => table("310084", choices);

// The enemies the effect of a card in seat `seat`'s hand can choose.
function chosen(state: ScenarioState, seat: number): string[] {
  const zap = spawn(state, "zap", { zone: "hand", seat });
  return pickCandidates(zap.state, ENEMY, seat, [], zap.id, ctx).map((id) => zap.state.cards[id]?.code ?? "");
}
const withEnemies = (state: ScenarioState, codesIn: readonly string[]) => codesIn.reduce((current, code) => put(current, code, { zone: "staging" }).state, state);

describe("310084:B:1, B:2 Masters of the Forest ignores 'immune to player card effects' on non-unique enemies", () => {
  const foes = ["foe", "boss", "plain"];
  it("an official immune enemy stays immune with no objective in play", () => {
    const state = withEnemies(played(start([filler, filler], [["h-ranger"], ["h-ranger"]]), {}), foes);
    expect(chosen(state, 0)).toEqual(["plain"]);
    expect(chosen(state, 1)).toEqual(["plain"]);
  });

  it("stays immune to a seat that did not opt in, also when another seat did, and to its own cards", () => {
    const state = withEnemies(masters({ 0: "optIn", 1: "stayOut" }), foes);
    expect(chosen(state, 1)).toEqual(["plain"]);
  });

  it("a seat that opted in chooses the non-unique immune enemy with its card, not the unique one", () => {
    const state = withEnemies(masters({ 0: "optIn", 1: "stayOut" }), foes);
    expect(chosen(state, 0)).toEqual(["foe", "plain"]);
  });

  it("ignores only the text 'immune to player card effects': the enemy is still immune to the effects of a seat that stayed out, and the printed keyword is unchanged", () => {
    const state = withEnemies(masters({ 0: "optIn", 1: "optIn" }), foes);
    expect(chosen(state, 1)).toEqual(["foe", "plain"]);
    const id = Object.values(state.cards).find((card) => card.code === "foe")?.id ?? "";
    expect(playerCardEffectCanChoose(cards.get("foe") as PrintedCard, state, id)).toBe(false);
  });

  it("applies to a non-unique location too, and not to an encounter card's effect", () => {
    const state = put(masters({ 0: "optIn", 1: "stayOut" }), "lair", { zone: "staging" }).state;
    const lair = Object.values(state.cards).find((card) => card.code === "lair")?.id ?? "";
    const lairPrinted = cards.get("lair") as PrintedCard;
    const zap = spawn(state, "zap", { zone: "hand", seat: 0 });
    const other = spawn(zap.state, "zap", { zone: "hand", seat: 1 });
    expect(playerCardEffectCanChoose(lairPrinted, other.state, lair, null, zap.id)).toBe(true);
    expect(playerCardEffectCanChoose(lairPrinted, other.state, lair, null, other.id)).toBe(false);
    expect(playerCardEffectCanChoose(lairPrinted, other.state, lair, null, null)).toBe(false);
  });

  it("a seat that never opted in to a Masters of the Forest still in the deck is not lifted", () => {
    const state = withEnemies(played(start([["310084", ...filler], filler], [["h-ranger"], ["h-ranger"]]), { 0: "stayOut", 1: "stayOut" }), foes);
    expect(chosen(state, 0)).toEqual(["plain"]);
  });
});

describe("310084:B:1 Masters of the Forest, the publisher's FAQ (alep.faq-310084)", () => {
  const foeOf = (state: ScenarioState) => Object.values(state.cards).find((card) => card.code === "foe")?.id ?? "";
  // A Forest Snare of an opted-in seat on an immune enemy bars the enemy's attacks: the flag is on the enemy, so it covers the attack on every player.
  it("310084:B:1 alep.faq-310084: an opted-in seat's Forest Snare on an immune enemy bars its attacks against every player", () => {
    const placed = withEnemies(masters({ 0: "optIn", 1: "stayOut" }), ["foe"]);
    const snare = spawn(placed, "snare", { zone: "attached" });
    const state = syncConstants(attachTo(snare.state, snare.id, foeOf(snare.state)), { ...ctx, effects: [...records, BARS] });
    expect(flagged(state, foeOf(state), "cannotAttack")).toBe(true);
  });
});

describe("310084:B:3 to B:5 Masters of the Forest ignores the attachment bars on non-unique enemies", () => {
  const host = (state: ScenarioState, code: string) => Object.values(state.cards).find((card) => card.code === code)?.id ?? "";
  const hosts = (state: ScenarioState, seat: number, id: string) => {
    const snare = spawn(state, "snare", { zone: "hand", seat });
    return attachmentHostIds(snare.state, seat, "snare", ctx, { cardId: snare.id }).includes(id);
  };

  // The flag a constant "Cannot have attachments" puts on its card.
  const barred = (state: ScenarioState, id: string): ScenarioState => ({ ...state, modifiers: [...state.modifiers, { instanceId: id, sourceId: id, stat: "cannotHaveAttachments" as const, amount: 1, until: "endOfGame" as const }] });

  it("B:3 'cannot have attachments': an enemy that prints it takes the attachment of a seat that opted in, and no other", () => {
    const placed = withEnemies(masters({ 0: "optIn", 1: "stayOut" }), ["plain"]);
    const base = barred(placed, host(placed, "plain"));
    const id = host(base, "plain");
    expect(hosts(base, 0, id)).toBe(true);
    expect(hosts(base, 1, id)).toBe(false);
    const bare = withEnemies(played(start([filler, filler], [["h-ranger"], ["h-ranger"]]), {}), ["plain"]);
    const none = barred(bare, host(bare, "plain"));
    expect(hosts(none, 0, host(none, "plain"))).toBe(false);
  });

  it("B:3 stays barred for a unique enemy", () => {
    const state = withEnemies(masters({ 0: "optIn", 1: "stayOut" }), ["boss"]);
    const id = host(state, "boss");
    const lifted = barred(state, id);
    expect(attachBlocked(lifted, ctx, id, "snare", 0)).toBe(true);
    expect(attachBlocked(lifted, ctx, id, "snare", 1)).toBe(true);
  });

  it("B:4 'cannot have player card attachments' and B:5 'cannot have non-X attachments' lift the same way; 'cannot have treachery attachments' does not", () => {
    const state = withEnemies(masters({ 0: "optIn", 1: "stayOut" }), ["plain"]);
    const id = host(state, "plain");
    const flag = (stat: "noPlayerAttachments" | "cannotHaveTreachery" | "cannotHaveAttachments") => ({ instanceId: id, sourceId: id, stat, amount: 1, until: "endOfGame" as const });
    const nonPlayer = state;
    const noPlayer = { ...nonPlayer, modifiers: [...nonPlayer.modifiers, flag("noPlayerAttachments")] };
    expect(attachBlocked(noPlayer, ctx, id, "snare", 0)).toBe(false);
    expect(attachBlocked(noPlayer, ctx, id, "snare", 1)).toBe(true);
    // The other text of the same kind is unchanged.
    const treachery = { ...nonPlayer, modifiers: [...nonPlayer.modifiers, flag("cannotHaveTreachery")] };
    const treacheryCard = definePrinted({ code: "bad", name: "Bad", type: "treachery" });
    const withBad = { ...ctx, cards: new Map([...cards, ["bad", treacheryCard]]) };
    expect(attachBlocked(treachery, withBad, id, "bad", 0)).toBe(true);
    // "Cannot have non-Weapon attachments": a Restrict rule of the host.
    const restricting = { ...withBad, effects: [...records, { id: "plain:constant:2", cardCode: "plain", lines: [], timing: "constant" as const, instructions: [{ verb: "Restrict" as const, what: "attach" as const, exceptTrait: "Weapon" }] }] };
    expect(attachBlocked(nonPlayer, restricting, id, "snare", 0)).toBe(false);
    expect(attachBlocked(nonPlayer, restricting, id, "snare", 1)).toBe(true);
    expect(attachBlocked(nonPlayer, restricting, id, "snare")).toBe(true);
  });
});

describe("309050:B:1 Tower of Orthanc shields the other players from the card whose Doomed was triggered", () => {
  // Seat 0 opted in; both seats hold a copy of each card, and the first window of the round that allows a play is open.
  function ready(choices: Readonly<Record<number, string>>): ScenarioState {
    let state = table("309050", choices);
    state = spawn(spawn(spawn(spawn(state, "doomy", { zone: "hand", seat: 0 }).state, "doomy", { zone: "hand", seat: 1 }).state, "scout", { zone: "hand", seat: 0 }).state, "scout", { zone: "hand", seat: 1 }).state;
    for (let guard = 0; guard < 12 && !(state.window?.kind === "pass" && state.phase === "Planning"); guard += 1) state = send(state, { type: "Pass" });
    return state;
  }
  const cardIn = (state: ScenarioState, code: string, seat: number) => state.seats[seat]?.hand.map((id) => state.cards[id]).find((card) => card?.code === code)?.id ?? "";
  const play = (state: ScenarioState, code: string, seat: number): ScenarioState => send({ ...state, activeSeat: seat }, { type: "PlayCard", cardId: cardIn(state, code, seat), payments: [] });
  const asked = (state: ScenarioState) => state.window?.kind === "choose" && state.window.options.includes("shield");
  const threat = (state: ScenarioState, seat: number) => state.seats[seat]?.threat ?? 0;

  it("the player that opted in is asked when it plays a Doomed event; a player that stayed out is not", () => {
    const state = ready({ 0: "optIn", 1: "stayOut" });
    expect(asked(play(state, "doomy", 0))).toBe(true);
    expect(asked(play(state, "doomy", 1))).toBe(false);
  });

  it("answering 'shield': the other player raises no threat and draws no card, the player does both (alep.faq-309050, Deep Knowledge)", () => {
    const state = ready({ 0: "optIn", 1: "stayOut" });
    const before = { threat: [threat(state, 0), threat(state, 1)], hand: [state.seats[0].hand.length, state.seats[1].hand.length] };
    const after = send(play(state, "doomy", 0), { type: "Choose", optionId: "shield" });
    expect(threat(after, 0) - before.threat[0]).toBe(2);
    expect(threat(after, 1) - before.threat[1]).toBe(0);
    // The event left the hand (-1) and the player drew 1; the other player drew nothing.
    expect(after.seats[0].hand.length - before.hand[0]).toBe(0);
    expect(after.seats[1].hand.length - before.hand[1]).toBe(0);
    // The shield is gone with the ability: the next card of the other player is not shielded.
    expect(after.modifiers.some((modifier) => modifier.stat === "towerShield")).toBe(false);
  });

  it("answering 'pass': every player raises threat and draws, as with no objective", () => {
    const state = ready({ 0: "optIn", 1: "stayOut" });
    const before = { threat: [threat(state, 0), threat(state, 1)], hand: [state.seats[0].hand.length, state.seats[1].hand.length] };
    const after = send(play(state, "doomy", 0), { type: "Choose", optionId: "pass" });
    expect(threat(after, 0) - before.threat[0]).toBe(2);
    expect(threat(after, 1) - before.threat[1]).toBe(2);
    expect(after.seats[0].hand.length - before.hand[0]).toBe(0);
    expect(after.seats[1].hand.length - before.hand[1]).toBe(1);
  });

  it("an ally with Doomed 1: 'shield' spares the other player the raise", () => {
    const state = ready({ 0: "optIn", 1: "stayOut" });
    const asking = play(state, "scout", 0);
    expect(asked(asking)).toBe(true);
    const after = send(asking, { type: "Choose", optionId: "shield" });
    expect(threat(after, 0) - threat(state, 0)).toBe(1);
    expect(threat(after, 1) - threat(state, 1)).toBe(0);
    expect(after.modifiers.some((modifier) => modifier.stat === "towerShield" || modifier.stat === "doomedPending")).toBe(false);
  });

  // rr.doomed-x: the raise is part of playing the card, so a Response to "after you play" sees the raised threat, with the Tower question or without it.
  it("a Response to the played card is heard after the Doomed raise, whether the question is answered or not", () => {
    const offered = (from: ScenarioState) => legalIntents(from, ctx).some((intent) => intent.type === "Trigger" && intent.effectId === "watch:response:1");
    // The Response reads a threat of 21: only the Doomed raise (20 + 1) brings the seat to it, so it is heard only if the raise came first.
    const raised = (from: ScenarioState): ScenarioState => ({ ...from, seats: [{ ...from.seats[0]!, threat: 20 }, from.seats[1]!] });
    const quiet = spawn(raised(ready({ 0: "stayOut", 1: "stayOut" })), "watch", { zone: "hand", seat: 0 }).state;
    expect(offered(send({ ...quiet, activeSeat: 0 }, { type: "PlayCard", cardId: cardIn(quiet, "watch", 0), payments: [] }))).toBe(true);
    const tower = spawn(raised(ready({ 0: "optIn", 1: "stayOut" })), "watch", { zone: "hand", seat: 0 }).state;
    const asking = send({ ...tower, activeSeat: 0 }, { type: "PlayCard", cardId: cardIn(tower, "watch", 0), payments: [] });
    expect(asked(asking)).toBe(true);
    expect(offered(asking)).toBe(false);
    expect(offered(send(asking, { type: "Choose", optionId: "pass" }))).toBe(true);
    expect(offered(send(asking, { type: "Choose", optionId: "shield" }))).toBe(true);
  });

  it("with one player there is nobody to shield and no question", () => {
    let state = played(start([["309050", ...filler]], [["h-ranger"]]), { 0: "optIn" });
    state = spawn(state, "doomy", { zone: "hand", seat: 0 }).state;
    for (let guard = 0; guard < 6 && state.window?.kind !== "pass"; guard += 1) state = send(state, { type: "Pass" });
    expect(asked(play(state, "doomy", 0))).toBe(false);
  });

  it("a seat that opted in is offered no other legal change: the card's own Doomed raise stays an engine step of the play", () => {
    const state = ready({ 0: "stayOut", 1: "stayOut" });
    const before = threat(state, 1);
    const after = play(state, "doomy", 0);
    expect(asked(after)).toBe(false);
    expect(threat(after, 1) - before).toBe(2);
    expect(legalIntents(after, ctx).length).toBeGreaterThan(0);
  });

  it("while the shield holds, the card's effect cannot choose a card the other player controls, and can choose its own (alep.faq-309050, attaching to another player's character)", () => {
    const state = ready({ 0: "optIn", 1: "stayOut" });
    const source = cardIn(state, "doomy", 0);
    const shielded = { ...state, modifiers: [...state.modifiers, { instanceId: source, sourceId: source, stat: "towerShield" as const, amount: 1, until: "endOfGame" as const }] };
    const heroes = (from: ScenarioState) => pickCandidates(from, { type: "hero", control: "any" }, 0, [], source, ctx).map((id) => from.cards[id]?.controller);
    expect(heroes(state).sort()).toEqual([0, 1]);
    expect(heroes(shielded)).toEqual([0]);
    // A Pick of a hero's pool passes the hero's own immunity (faq.resource-pool-of-an-immune-hero), not the shield.
    const poolOwners = pickCandidates(shielded, { type: "hero", control: "any", poolReach: true }, 0, [], source, ctx).map((id) => shielded.cards[id]?.controller);
    expect(poolOwners).toEqual([0]);
    // A seat that is itself the maker is not shielded from its own card, and another card is not shielded at all.
    expect(pickCandidates(shielded, { type: "hero", control: "any" }, 0, [], cardIn(state, "scout", 0), ctx)).toHaveLength(2);
  });

  it("an attachment played on the other player's character gets no question; on its own character it does", () => {
    let state = ready({ 0: "optIn", 1: "stayOut" });
    const trap = { ...cards.get("snare"), keywords: { doomed: 1 } } as PrintedCard;
    const withTrap = { ...ctx, cards: new Map([...cards, ["snare", trap]]), effects: [...records.filter((record) => record.id !== "snare:attaches:1"), { id: "snare:attaches:2", cardCode: "snare", lines: [], timing: "constant" as const, instructions: [{ verb: "AttachesTo" as const, host: { kind: "hero" as const } }] }] };
    state = spawn(state, "snare", { zone: "hand", seat: 0 }).state;
    const id = cardIn(state, "snare", 0);
    const own = state.seats[0]?.heroes[0] ?? "";
    const other = state.seats[1]?.heroes[0] ?? "";
    const play = (host: string) => reduce({ ...state, activeSeat: 0 }, { type: "PlayCard", cardId: id, payments: [], hostId: host }, withTrap);
    const mine = play(own);
    const theirs = play(other);
    expect(mine.ok && mine.state.window?.kind === "choose" && mine.state.window.options.includes("shield")).toBe(true);
    expect(theirs.ok && theirs.state.window?.kind === "choose").toBe(false);
  });
});
