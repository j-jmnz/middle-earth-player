// Rules: alep.the-mirror-of-galadriel-mirror-log, alep.the-mirror-of-galadriel-retreat, alep.the-mirror-of-galadriel-formidable, alep.turncoat-characters, rr.then (data/rules/entries.json); docs/scenarios/alep-standalone-scenarios/the-mirror-of-galadriel.md (The Mirror of Galadriel).
// Each test is named for the ledger line it holds and fails without the record or engine change that line needed (the reading judge's `wrong` rows).
import { describe, expect, it } from "vitest";

import type { Effect } from "../../../catalog/boundary.ts";
import { ruleCause, effectCause } from "../../../rules/core/cause.ts";
import type { EngineStep } from "../../../rules/core/intents.ts";
import { flagged } from "../../../rules/core/state.ts";
import type { ScenarioState } from "../../../rules/core/state.ts";
import { raiseThreat } from "../../../rules/core/threat-dial.ts";
import { spawn } from "../../../rules/core/zones.ts";
import { playPlaces } from "../../../rules/families/attachments/play.ts";
import { isTurnedCode } from "../../../rules/core/derived-card.ts";
import { refCard } from "../../../rules/interpret/amounts.ts";
import { mirrorGroupChooser } from "../../../rules/families/alep-standalone/mirror/active.ts";
import { mirrorAmount } from "../../../rules/families/alep-standalone/mirror/index.ts";
import { exhaustCard } from "../../../rules/interpret/player-verbs.ts";
import { hasTrait, holds } from "../../../rules/interpret/conditions.ts";
import { pickCandidates } from "../../../rules/interpret/pick.ts";
import { forcedTravel, travelCostUnpayable } from "../../../rules/interpret/restrictions.ts";
import { fight, idOf, opened, resolveRecords, revealedTop, run, statOf, tableFromLayout, type Layout } from "../../../../test/harness/scene-kit.ts";

const made = (extra: Partial<Layout> = {}, options: Parameters<typeof tableFromLayout>[2] = {}) => tableFromLayout("the-mirror-of-galadriel", { seats: 1, phase: "Quest", ...extra }, options);
const withMirror = (state: ScenarioState): ScenarioState => ({ ...state, mirror: state.mirror ?? { modules: {} } });
const named = (id: string) => (state: ScenarioState): string => (state.window?.kind === "choose" ? (state.window.options.find((option) => option === id || option.endsWith(id)) ?? state.window.options[0] ?? "") : "");

describe("505006 The First Wave (A:1)", () => {
  it("505006:A:1 searches the encounter deck only, not the encounter discard pile", () => {
    const table = made({ stage: "505006", side: "A", discard: ["505045"], deck: ["505047"] });
    const after = resolveRecords(withMirror(table.state), table.ctx, "505006", "whenRevealed", idOf(table.state, "505006"));
    expect(after.state.cards[idOf(after.state, "505045")]?.zone).toBe("encounterDiscard");
  });
});

describe("the attached-hero bonuses", () => {
  const enemyHost = (code: string) => made({ staging: ["f0"], attached: [{ code, to: "f0", ...(code === "506071" ? { encounter: true as const, side: "B" as const } : {}) }] });
  const plain = made({ staging: ["f0"] });

  it("505012:A:2 gives Mallorn Bow's Attack to a hero host and not to a host that turned into an enemy", () => {
    const heroHost = made({ attached: [{ code: "505012", to: "dh1" }] });
    const bare = made();
    expect(statOf(opened(heroHost).state, heroHost.ctx.cards, "dh1", "attack")).toBeGreaterThan(statOf(opened(bare).state, bare.ctx.cards, "dh1", "attack"));
    const turned = enemyHost("505012");
    expect(statOf(opened(turned).state, turned.ctx.cards, "f0", "attack")).toBe(statOf(opened(plain).state, plain.ctx.cards, "f0", "attack"));
  });

  it("505013:A:2 gives The Lady's Favor's Defense to a hero host and not to an enemy host", () => {
    const heroHost = made({ attached: [{ code: "505013", to: "dh1" }] });
    const bare = made();
    expect(statOf(opened(heroHost).state, heroHost.ctx.cards, "dh1", "defense")).toBe(statOf(opened(bare).state, bare.ctx.cards, "dh1", "defense") + 1);
    const turned = enemyHost("505013");
    expect(statOf(opened(turned).state, turned.ctx.cards, "f0", "defense")).toBe(statOf(opened(plain).state, plain.ctx.cards, "f0", "defense"));
  });

  it("505044:A:2 makes the host the Ring-lord only while it is a hero", () => {
    const hero = made({ attached: [{ code: "505044", to: "dh1" }] });
    expect(flagged(opened(hero).state, idOf(hero.state, "dh1"), "ringLord")).toBe(true);
    const turned = enemyHost("505044");
    expect(flagged(opened(turned).state, idOf(turned.state, "f0"), "ringLord")).toBe(false);
  });

  it("506071:B:1 The Boss gives the traits and hit points to an enemy host and not to a hero", () => {
    const enemy = enemyHost("506071");
    const boss = (table: ReturnType<typeof made>, code: string) => statOf(opened(table).state, table.ctx.cards, code, "hitPoints");
    expect(boss(enemy, "f0")).toBeGreaterThan(boss(plain, "f0"));
    const hero = made({ attached: [{ code: "506071", to: "dh1", encounter: true, side: "B" }] });
    expect(boss(hero, "dh1")).toBe(boss(made(), "dh1"));
  });
});

describe("506071 The Boss (B:1)", () => {
  const record = (table: ReturnType<typeof made>, id: string): Effect | undefined => table.ctx.effects.find((effect) => effect.id === id);

  it("506071:B:1 is removed when its enemy is destroyed, not when it leaves play another way", () => {
    const table = made();
    expect(record(table, "506071:forced:2")).toMatchObject({ trigger: "enemyDestroyed", subject: "host" });
  });

  it("506071:B:1 hears a raise a card effect made and not the refresh phase's raise", () => {
    const table = made();
    const steps: EngineStep[] = [];
    const queued = (cause: Parameters<typeof raiseThreat>[4]) => (raiseThreat(withMirror(table.state), 0, 1, steps, cause).pendingEvents ?? []).map((event) => event.trigger);
    expect(queued(ruleCause("rr.step-7-3"))).not.toContain("threatRaisedByEffect");
    const effect = table.ctx.effects.find((entry) => entry.id === "506071:forced:1");
    expect(effect?.trigger).toBe("threatRaisedByEffect");
    expect(queued(effectCause(effect as Effect))).toContain("threatRaisedByEffect");
  });
});

describe("Limit 1 per player holds when a boon is put into play", () => {
  const putBoon = (table: ReturnType<typeof made>, code: string): ScenarioState => {
    const copy = spawn(withMirror(table.state), code, { zone: "setAside" }, "down");
    return run(table, copy.state, { verb: "PutBoonIntoPlay", id: copy.id }, { seat: 0 });
  };
  const inPlayCopies = (state: ScenarioState, code: string): number => Object.values(state.cards).filter((card) => card.code === code && card.zone !== "setAside").length;

  it("505014:A:1 a second A New Alliance earned stays set aside, and a hero of any player is a host", () => {
    const table = made({ seats: 2 });
    expect(playPlaces(table.state, 0, "505014", table.ctx, { byEffect: true })).toContain(idOf(table.state, "dh2"));
    const second = made({ attached: [{ code: "505014", to: "dh1" }] });
    expect(inPlayCopies(putBoon(second, "505014"), "505014")).toBe(1);
  });

  it("505016:A:1 a second Eagles are Coming! earned stays set aside", () => {
    const table = made({ attached: [{ code: "505016", to: "dh1" }] });
    expect(inPlayCopies(putBoon(table, "505016"), "505016")).toBe(1);
  });

  it("505017:A:1 a second The Will of Ilúvatar earned stays set aside", () => {
    const table = made({ play: ["505017"] });
    expect(inPlayCopies(putBoon(table, "505017"), "505017")).toBe(1);
    expect(inPlayCopies(putBoon(made(), "505017"), "505017")).toBe(1);
  });

  it("506067:A:1 a second Organized Defense earned stays set aside", () => {
    const table = made({ attached: [{ code: "506067", to: "dh1" }] });
    expect(inPlayCopies(putBoon(table, "506067"), "506067")).toBe(1);
  });
});

describe("505018 Word of Healing (A:2)", () => {
  it("505018:A:2 the hero's owner attaches the attachments of their discard pile to the hero", () => {
    const table = made({ seats: 2, attached: [{ code: "505018", to: "dh1" }] });
    const hero = spawn(table.state, "dh3", { zone: "discard", seat: 1 });
    const gift = spawn(hero.state, "505011", { zone: "discard", seat: 1 });
    const after = resolveRecords({ ...gift.state, mirror: { modules: {} } }, table.ctx, "505018", "action", idOf(table.state, "505018"), named(gift.id));
    const host = after.state.cards[hero.id];
    expect(host?.zone).toBe("heroes");
    expect(host?.attachments).toContain(gift.id);
    expect(after.state.cards[gift.id]?.host).toBe(hero.id);
  });
});

describe("the Commanders' titles", () => {
  const titled = (title: string, host: string) => made({ staging: [host], attached: [{ code: title, to: host, encounter: true, side: "B" }] }, { extra: [host] });
  const flaggedHost = (table: ReturnType<typeof made>, host: string, flag: Parameters<typeof flagged>[2]): boolean => flagged(opened(table).state, idOf(table.state, host), flag);

  it("505021:B:1 Chieftan Ufthak is unique while Commander of the Forest is attached", () => {
    const table = titled("505021", "01090");
    expect(flaggedHost(table, "01090", "grantedUnique")).toBe(true);
    const state = opened(table).state;
    expect(pickCandidates(state, { type: "enemy", control: "any", staging: true, unique: true }, 0, [], null, table.ctx)).toContain(idOf(table.state, "01090"));
  });

  it("505029:B:1 and 505038:B:1 count as an attachment with no Title trait; 505021:B:1 is a Title", () => {
    const bird = titled("505029", "300033");
    const crown = titled("505038", "141068");
    const forest = titled("505021", "01090");
    const isTitle = (table: ReturnType<typeof made>, code: string) => hasTrait(opened(table).state, idOf(table.state, code), "Title", table.ctx);
    expect(isTitle(bird, "505029")).toBe(false);
    expect(isTitle(crown, "505038")).toBe(false);
    expect(isTitle(forest, "505021")).toBe(true);
  });

  it("505038:A:1 the Wave 2 deck keeps 1 copy of Power In Their Terror and holds 8 cards", () => {
    const table = made();
    const build = table.ctx.effects.find((effect) => effect.id === "505038:setup:1")?.instructions[0];
    const codes = build?.verb === "BuildWaveDeck" ? build.codes : [];
    expect(codes.filter((code) => code === "141071")).toHaveLength(1);
    expect(codes).toHaveLength(8);
  });

  it("505044:B:1 the Ring's Corrupted side gives the enemy formidable's shadow-card immunity too", () => {
    const table = made({ staging: ["f0"], attached: [{ code: "505044", to: "f0", encounter: true, side: "B" }] });
    for (const flag of ["immuneToPlayerCards", "cannotLeaveStaging", "shadowsImmune"] as const) expect(flagged(opened(table).state, idOf(table.state, "f0"), flag)).toBe(true);
  });
});

describe("the Gondor locations and treacheries", () => {
  it("505045:A:1 Walls of Rammas hears an explore in the staging area too", () => {
    const table = made();
    expect(table.ctx.effects.find((effect) => effect.id === "505045:response:1")?.trigger).toBe("locationExplored");
  });

  const mustTravelHere = (code: string): void => {
    const table = made({ seats: 2, staging: [code], active: "505045" });
    const state = withMirror({ ...opened(table).state, round: 5 });
    expect(forcedTravel({ ...state, activeSeat: 1 }, table.ctx)).toContain(idOf(table.state, code));
    expect(forcedTravel({ ...state, activeSeat: 0 }, table.ctx)).toEqual([]);
    expect(forcedTravel({ ...state, round: 4, activeSeat: 1 }, table.ctx)).toEqual([]);
  };

  it("505052:A:1 the next player with no active location must travel there from round 5, though another player has one", () => mustTravelHere("505052"));

  it("506074:A:1 the next player with no active location must travel there from round 5, though another player has one", () => mustTravelHere("506074"));

  it("505053:A:2 gains surge only when no resource was discarded, and discards what the group holds when it holds fewer than X", () => {
    const staged = ["505045", "505046", "505047"];
    const short = made({ staging: staged, heroResources: 1, deck: ["f0"] });
    const afterShort = revealedTop(short, "505053");
    expect(Object.values(afterShort.cards).filter((card) => card.zone === "heroes").map((card) => card.resources)).toEqual([0, 0]);
    expect(afterShort.cards[idOf(afterShort, "f0")]?.zone).toBe("encounterDeck");
    const none = made({ staging: staged, heroResources: 0, deck: ["f0"] });
    expect(revealedTop(none, "505053").cards[idOf(none.state, "f0")]?.zone).toBe("staging");
  });

  it("505055:A:2 places the progress at the end of the travel phase", () => {
    const table = made({ staging: ["505045"], deck: ["f0"] });
    const after = revealedTop(table, "505055");
    expect(after.delayed.some((entry) => entry.phase === "Travel")).toBe(true);
  });

  it("505060:A:2 retreats 1 for each deserter the damage reached, not for one it did not reach", () => {
    const table = made({ staging: ["505057", "f0"], play: ["ally"], active: "505045" });
    const start = withMirror(opened(table).state);
    const resolved = (state: ScenarioState) => resolveRecords(state, table.ctx, "505060", "whenRevealed", undefined, named("decline")).state;
    const after = resolved(start);
    expect(after.cards[idOf(after, "505045")]?.progress).toBe(1);
    // Without Sauron nobody is a deserter, so the damage gives no retreat.
    const calm = withMirror(opened(made({ staging: ["f0"], play: ["ally"], active: "505045" })).state);
    expect(resolved(calm).cards[idOf(calm, "505045")]?.progress ?? 0).toBe(0);
  });
});

describe("the boon actions and the treacheries", () => {
  const effectOf = (table: ReturnType<typeof made>, id: string): Effect => {
    const effect = table.ctx.effects.find((candidate) => candidate.id === id);
    if (!effect) throw new Error(`no record ${id}`);
    return effect;
  };
  const withActive = (extra: Partial<Layout>) => made({ active: "506077", ...extra });
  const cardsIn = (state: ScenarioState, zone: string) => Object.values(state.cards).filter((card) => card.zone === zone);

  it("506063:A:2 answers an exhaust by its controller and not one an encounter card's effect makes", () => {
    const table = made({ active: { code: "505045", progress: 2 }, play: ["506063"] });
    const state = withMirror(opened(table).state);
    const condition = effectOf(table, "506063:response:1").condition!;
    const scope = { actor: 0, sourceId: idOf(state, "506063"), returned: 0 };
    expect(holds(state, condition, scope, table.ctx)).toBe(true);
    expect(holds(state, condition, { ...scope, other: "i99" }, table.ctx)).toBe(false);
    const by = exhaustCard(state, idOf(state, "506063"), false, "i99");
    expect((by.pendingEvents ?? []).some((event) => event.trigger === "exhausted" && event.other === "i99")).toBe(true);
  });

  it("506065:A:3 adds only the copy that has no resource left to the victory display", () => {
    const table = made({ play: [{ code: "506065", resources: 0 }, { code: "506065", resources: 3 }, { code: "ally", damage: 1 }] });
    const state = withMirror(opened(table).state);
    const copies = Object.values(state.cards).filter((card) => card.code === "506065");
    const spent = copies.find((card) => card.resources === 0)!;
    const after = resolveRecords(state, table.ctx, "506065", "action", spent.id, named("ally")).state;
    expect(after.cards[spent.id]?.zone).toBe("victory");
    expect(copies.filter((card) => card.id !== spent.id).every((card) => after.cards[card.id]?.zone === card.zone)).toBe(true);
  });

  it("506067:A:2 removes progress for the boons earned, never more than the progress just placed", () => {
    const table = made();
    const record = effectOf(table, "506067:response:1");
    expect(record.trigger).toBe("progressPlacedOnMain");
    const state = { ...withMirror(opened(table).state), mirror: { modules: {}, log: [["a", "b", "c"]] } } as unknown as ScenarioState;
    const amount = record.instructions[0] && "amount" in record.instructions[0] ? record.instructions[0].amount : 0;
    expect(typeof amount === "object" && mirrorAmount(state, amount as never, { actor: 0, x: 2 })).toBe(2);
    expect(typeof amount === "object" && mirrorAmount(state, amount as never, { actor: 0, x: 5 })).toBe(3);
  });

  it("506078:A:1 cannot be traveled to with fewer than 2 cards in the hand", () => {
    const small = withMirror(opened(made({ staging: ["506078"], hand: ["ally"] })).state);
    const big = withMirror(opened(made({ staging: ["506078"], hand: ["ally", "ally"] })).state);
    const table = made({ staging: ["506078"] });
    expect(travelCostUnpayable(small, table.ctx, idOf(small, "506078"))).toBe(true);
    expect(travelCostUnpayable(big, table.ctx, idOf(big, "506078"))).toBe(false);
  });

  it("506081:A:1 exhausts the highest-Defense ready character and stops it readying, and does neither with none ready", () => {
    const ready = made({ play: ["ally"] });
    const after = resolveRecords(withMirror(opened(ready).state), ready.ctx, "506081", "whenRevealed").state;
    const hit = Object.values(after.cards).filter((card) => (card.zone === "heroes" || card.zone === "play") && card.exhausted);
    expect(hit.length).toBeGreaterThan(0);
    expect(hit.every((card) => flagged(after, card.id, "cannotReady"))).toBe(true);
    const tired = made({ exhaustedCards: ["dh1", "dh2", "dh3", "ally"], play: ["ally"] });
    const none = resolveRecords(withMirror(opened(tired).state), tired.ctx, "506081", "whenRevealed").state;
    expect(Object.keys(none.cards).some((id) => flagged(none, id, "cannotReady"))).toBe(false);
  });

  it("506083:A:1 gains surge only when no card was placed", () => {
    const none = withActive({ deck: ["f0"] });
    expect(revealedTop(none, "506083").cards[idOf(none.state, "f0")]?.zone).toBe("staging");
    const placed = withActive({ deck: ["f0"], deckOf: ["ally", "ally", "ally"] });
    const after = revealedTop(placed, "506083");
    expect(after.cards[idOf(placed.state, "f0")]?.zone).toBe("encounterDeck");
    expect(cardsIn(after, "engaged").length).toBe(2);
  });

  it("506084:A:1 deals the shadow only to an enemy with none, and damage when there is no such enemy", () => {
    const bare = made({ active: "506078" });
    const after = resolveRecords(withMirror(opened(bare).state), bare.ctx, "506084", "whenRevealed", undefined, named("shadow")).state;
    const damage = Object.values(after.cards).filter((card) => card.zone === "heroes").reduce((sum, card) => sum + card.damage, 0);
    expect(damage).toBe(3);
  });

  it("506085:A:1 raises no threat and gains surge when the draw found no card", () => {
    const table = made({ active: "506079", deck: ["f0"], threat: [30, 30] });
    const after = revealedTop(table, "506085");
    expect(after.seats[0]?.threat).toBe(30);
    expect(after.cards[idOf(table.state, "f0")]?.zone).toBe("staging");
  });

  it("506087:A:1 gives Gandalf all four printed icons", () => {
    const table = made({ heroes: ["506087"] });
    const state = opened(table).state;
    const id = idOf(state, "506087");
    for (const flag of ["leadershipIcon", "loreIcon", "spiritIcon", "tacticsIcon"] as const) expect(flagged(state, id, flag)).toBe(true);
  });

  it("506087:A:2 is an Action only for the player who controls Gandalf", () => {
    const table = made({ seats: 2, heroes: ["506087"] });
    const state = opened(table).state;
    const condition = effectOf(table, "506087:action:1").condition;
    const mine = condition && condition.kind === "all" ? condition.conditions[1]! : condition!;
    const scope = { sourceId: idOf(state, "506087"), returned: 0 };
    expect(holds(state, mine, { ...scope, actor: 0 }, table.ctx)).toBe(true);
    expect(holds(state, mine, { ...scope, actor: 1 }, table.ctx)).toBe(false);
  });

  it("506089:A:2 chooses 2 of the engaged enemies, not 1 and not all", () => {
    const table = made({ engaged: ["f0", "f0", "f0"] });
    const before = Object.values(table.state.cards).filter((card) => card.zone === "engaged").length;
    const started = resolveRecords(withMirror(opened(table).state), table.ctx, "506089", "whenRevealed");
    const after = fight(table, started, (state) => !state.stack.some((frame) => frame.frame === "whenRevealed")).state;
    const boosted = after.modifiers.filter((modifier) => modifier.stat === "attack" && modifier.amount === 3);
    expect(before).toBe(3);
    expect(boosted).toHaveLength(2);
  });

  it("505058:A:2 turns a character the revealer controls when there is no deserter", () => {
    const table = made({ play: ["ally"] });
    const after = resolveRecords(withMirror(opened(table).state), table.ctx, "505058", "whenRevealed", undefined, undefined, true, 0).state;
    expect(Object.values(after.cards).some((card) => isTurnedCode(card.code))).toBe(true);
  });

  it("506086:A:1 moves 1 resource from each hero to an enemy for a player with a West location, and is surge-free when one moved", () => {
    const table = made({ active: "506080", staging: ["f0"], heroResources: 2, deck: ["f0"] });
    const after = revealedTop(table, "506086");
    const heroes = Object.values(after.cards).filter((card) => card.zone === "heroes");
    expect(heroes.every((card) => card.resources === 1)).toBe(true);
    expect(Object.values(after.cards).filter((card) => card.code === "f0").reduce((sum, card) => sum + card.resources, 0)).toBe(2);
  });
});

describe("alep.the-mirror-of-galadriel-active-location", () => {
  it("a player card effect that refers to the active location means the controller's own, and none when the controller has none", () => {
    const table = made({ seats: 2, active: "505045" });
    const state = withMirror(table.state);
    const own = refCard(state, "activeLocation", { actor: 0, sourceId: null });
    expect(own).toBe(idOf(state, "505045"));
    expect(refCard(state, "activeLocation", { actor: 1, sourceId: null })).toBeNull();
  });
});

describe("505053:A:2 Clouds Over Pelennor", () => {
  it("505053:A:2 a group spend whose actor was eliminated is answered by the first player, in a Mirror game only", () => {
    const table = made({ seats: 2 });
    const [first, second] = table.state.seats;
    const gone: ScenarioState = { ...table.state, firstPlayer: 0, seats: [first, { ...second, eliminated: true }] };
    expect(mirrorGroupChooser(withMirror(gone), 1)).toBe(0);
    expect(mirrorGroupChooser(withMirror(gone), 0)).toBe(0);
    const { mirror: _none, ...plain } = gone;
    expect(mirrorGroupChooser(plain, 1)).toBe(1);
  });
});

describe("the active filter of a pick that reads any player's cards", () => {
  const table = made({ seats: 2, active: "505052", mirror: { log: [[], []], second: "505051" } });
  const first = idOf(table.state, "505052");
  const second = idOf(table.state, "505051");

  it("301002:A:2 Widfast and 22024:B The Burglar's Turn reach only the asking player's active location", () => {
    const pick = { type: "location", control: "any", active: true } as const;
    expect(pickCandidates(table.state, pick, 0, [], null, table.ctx)).toEqual([first]);
    expect(pickCandidates(table.state, pick, 1, [], null, table.ctx)).toEqual([second]);
  });

  it("505028:B:1 Shelob's Spawn reaches every player's active location with stagingArea any", () => {
    const pick = { type: "location", control: "any", active: true, stagingArea: "any" } as const;
    expect([...pickCandidates(table.state, pick, 0, [], null, table.ctx)].sort()).toEqual([first, second].sort());
  });
});
