// Rules: hob.burgle, hob.burgle-example, hob.bilbo-baggins-otd, rr.cannot, rr.travel, rr.step-4-2, rr.first-player, rr.then, rr.forced, rr.shadow-effects, rr.defending-player, rr.destroy, rr.in-player-order, rr.attacks-outside-the-combat-phase, rr.play-and-put-into-play, rr.modifiers, faq.enemy-attacks-outside-combat (data/rules/entries.json).
// The Lonely Mountain Nightmare deck (905901 to 905907), each test from the printed line (data/printed/nightmare.json) on a table built from data/ by the layout kit, and run again without the records of its line (`lineSpec`). The moments that need a burgle attempt,
// a played ally, an attack fought out or a stage's choice are played here; the single-step ones are rows of nightmare.test.ts.
import { describe, expect } from "vitest";

import type { Effect } from "../../../catalog/boundary.ts";
import { flagged, updateCard, type GameEvent, type ScenarioState } from "../../../rules/core/state.ts";
import { fightEnemy, idOf, legalTargets, send, start, zoneOf } from "../../../../test/harness/scene-kit.ts";
import { lineSpec } from "../../../../test/harness/line-spec.ts";
import { announceAndDrive, bilbo, drive, make, resolveAndDrive, type Plan } from "../../../../test/scenarios/the-lonely-mountain/moments.ts";
import type { LayoutTable } from "../../../../test/harness/layout.ts";

const TREASURES = ["132020", "132021", "132022", "132023", "132024"];
const stack = (count: number) => TREASURES.slice(0, count).map((code) => ({ code, to: "132043" }));
const handOf = (state: ScenarioState): string[] => state.seats[0]?.hand.map((id) => state.cards[id]?.code ?? "").sort() ?? [];
const current = (state: ScenarioState): string | undefined => (state.questStage ? state.cards[state.questStage]?.code : undefined);
const threatOf = (state: ScenarioState, seat = 0): number => state.seats[seat]?.threat ?? -1;

// ---- 905901 The Lonely Mountain Nightmare ----
// Stage 2B with `under` treasures under The Lonely Mountain, the Nightmare setup card in play, a successful quest announced: the burgle attempt is made (the hand holds the card that matches), then the choice to advance.
const stageTwo = (effects: readonly Effect[], under: number, progress = 0): LayoutTable =>
  make({ stage: "132072", nightmare: "905901", staging: [{ code: "132040", progress }, "132043"], setAside: ["132041", "132039"], under: stack(under), deck: ["132042", "f0", "f0"], deckOf: ["01016", "01016", "01016"], hand: ["01016"], heroes: [bilbo(0)] }, effects);
const succeed = (made: LayoutTable, plan: Plan = {}) => announceAndDrive(made, { trigger: "questSucceeded" }, plan);
describe("905901:A:2 while a card lies under The Lonely Mountain the players cannot advance to stage 3", () => {
  lineSpec("905901:A:2", "at stage 2B with a card under the Mountain the choice to advance to stage 3 is not offered and the players stay", (effects) => {
    // 5 cards under the Mountain, the attempt takes 1: 4 remain.
    const run = succeed(stageTwo(effects, 5), { answers: ["discard"] });
    expect(handOf(run.state)).toEqual(["132020"]);
    expect(current(run.state)).toBe("132072");
    const free = succeed(stageTwo(effects, 0), { answers: ["discard", "advance"] });
    expect(current(free.state), "with nothing under the Mountain the advance is offered").toBe("132073");
  });
  lineSpec("905901:A:2", "a successful attempt that takes the last card lets the players advance in the same effect, and with none left they may stay: the stage never advances by itself", (effects) => {
    expect(current(succeed(stageTwo(effects, 2), { answers: ["discard"] }).state), "with 2 cards the attempt leaves 1: the lock holds").toBe("132072");
    const last = succeed(stageTwo(effects, 1), { answers: ["discard", "advance"] });
    expect(current(last.state), "the last card taken, the lock is gone").toBe("132073");
    const stay = succeed(stageTwo(effects, 0), { answers: ["discard", "stay"] });
    expect(current(stay.state), "no card under the Mountain and no advance chosen").toBe("132072");
  });
  lineSpec("905901:A:2", "the lock names stage 3 only: the 6th progress on Smaug the Golden still sends the players to stage 4A", (effects) => {
    expect(current(succeed(stageTwo(effects, 5, 4), { answers: ["discard"] }).state), "the 5th progress: the lock holds the players at stage 2").toBe("132072");
    const run = succeed(stageTwo(effects, 5, 5), { answers: ["discard"] });
    expect(current(run.state)).toBe("132074");
  });
});

describe("905901:A:3 Smaug the Magnificent cannot take damage unless A Bare Patch is attached to him", () => {
  lineSpec("905901:A:3", "attaching A Bare Patch lets damage be placed on him again, and taking it off bars it again", (effects) => {
    const bare = make({ nightmare: "905901", staging: ["132041"] }, effects);
    const smaug = idOf(bare.state, "132041");
    expect(flagged(bare.state, smaug, "cannotTakeDamage"), "no patch").toBe(true);
    const patched = make({ nightmare: "905901", staging: ["132041"], attached: [{ code: "132039", to: "132041" }] }, effects);
    expect(flagged(patched.state, idOf(patched.state, "132041"), "cannotTakeDamage"), "with the patch").toBe(false);
  });
});

// ---- Burgle lines ----
// A Bare Patch's Response makes the attempt; the encounter deck holds the card with the burgle effect on top, the player deck cards of one code (the pattern of burgle.test.ts).
type Attempt = { effect: string; deck: string; hand: readonly string[]; plan?: Plan; extra?: readonly string[]; seats?: 1 | 2 };
function attempt(effects: readonly Effect[], spec: Attempt) {
  const made = make({ seats: spec.seats ?? 1, staging: ["132041", "132039", ...(spec.extra ?? [])], deck: [spec.effect, "f0", "f0"], deckOf: [spec.deck, spec.deck, spec.deck], hand: spec.hand, heroes: [bilbo(0)] }, effects);
  const run = resolveAndDrive(made, "132039", "response", spec.plan ?? { answers: ["discard"] });
  const patch = Object.values(run.state.cards).find((card) => card.code === "132039");
  return { made, state: run.state, attached: patch?.zone === "attached", hand: handOf(run.state) };
}
const wins = (effects: readonly Effect[], spec: Attempt) => {
  const done = attempt(effects, spec);
  expect(done.attached, "the attempt succeeded").toBe(true);
  return done;
};
const fails = (effects: readonly Effect[], spec: Attempt) => {
  const done = attempt(effects, spec);
  expect(done.attached, "the attempt failed").toBe(false);
  return done;
};

describe("905902:A:2 Erebor Bats burgle: 2 cards of the revealed card's cost and type", () => {
  lineSpec("905902:A:2", "two cards that match the revealed card's cost and type are discarded and the attempt succeeds", (effects) => {
    const done = wins(effects, { effect: "905902", deck: "01016", hand: ["01016", "01016", "01048"] });
    expect(done.hand).toEqual(["01048"]);
  });
  lineSpec("905902:A:2", "a card of the type but not the cost, or the cost but not the type, does not match: the attempt fails", (effects) => {
    wins(effects, { effect: "905902", deck: "01016", hand: ["01016", "01016"] });
    const done = fails(effects, { effect: "905902", deck: "01016", hand: ["01016", "01028", "01048"], plan: { answers: [] } });
    expect(done.hand, "one ally of cost 1, one of cost 2 and an event of cost 1").toEqual(["01016", "01028", "01048"]);
  });
});
describe("905905:A:2 The Front Gate burgle: 3 cards of the revealed card's cost", () => {
  lineSpec("905905:A:2", "three cards of the revealed card's cost are discarded, whatever their type", (effects) => {
    const done = wins(effects, { effect: "905905", deck: "c2", hand: ["c2", "c2", "c2", "c1"] });
    expect(done.hand).toEqual(["c1"]);
  });
  lineSpec("905905:A:2", "two cards of that cost are too few: the attempt fails and nothing is discarded", (effects) => {
    wins(effects, { effect: "905905", deck: "c2", hand: ["c2", "c2", "c2"] });
    const done = fails(effects, { effect: "905905", deck: "c2", hand: ["c2", "c2", "c1"], plan: { answers: [] } });
    expect(done.hand).toEqual(["c1", "c2", "c2"]);
  });
});
describe("905907:A:3 Lust for Treasure burgle: 1 card of the revealed card's sphere, type and cost", () => {
  lineSpec("905907:A:3", "a card that matches the sphere, the type and the cost is discarded", (effects) => {
    const done = wins(effects, { effect: "905907", deck: "01016", hand: ["01016", "01048"] });
    expect(done.hand).toEqual(["01048"]);
  });
  lineSpec("905907:A:3", "a card that matches two of the three does not count: the attempt fails", (effects) => {
    wins(effects, { effect: "905907", deck: "01016", hand: ["01016"] });
    const done = fails(effects, { effect: "905907", deck: "01016", hand: ["01028", "01048"], plan: { answers: [] } });
    expect(done.hand).toEqual(["01028", "01048"]);
  });
});

// ---- 905903 Secret Tunnel ----
describe("905903 Secret Tunnel", () => {
  lineSpec("905903:A:1", "Forced: after a burgle attempt fails each player raises his threat by 2, and not after a success", (effects) => {
    const lost = attempt(effects, { effect: "905907", deck: "01016", hand: ["01048"], plan: { answers: [] }, extra: ["905903"], seats: 2 });
    expect([threatOf(lost.state, 0), threatOf(lost.state, 1)], "both players").toEqual([threatOf(lost.made.state, 0) + 2, threatOf(lost.made.state, 1) + 2]);
    const won = attempt(effects, { effect: "905907", deck: "01016", hand: ["01016"], extra: ["905903"], seats: 2 });
    expect(threatOf(won.state, 0), "a success").toBe(threatOf(won.made.state, 0));
  });
  const travelTargets = (made: LayoutTable, state: ScenarioState) => legalTargets({ ...state, phase: "Travel", mode: "travel", window: { kind: "travel" }, activeSeat: 0 }, { type: "Travel" }, made.ctx);
  lineSpec("905903:A:2", "Travel: Bilbo Baggins exhausts and 1 Baggins resource is spent to travel here", (effects) => {
    const made = make({ phase: "Travel", staging: ["905903"], engaged: [{ code: "f0", seat: 0 }], heroes: [bilbo(2)] }, effects);
    const tunnel = idOf(made.state, "905903");
    expect(travelTargets(made, made.state), "a ready Bilbo with resources pays").toContain(tunnel);
    const gone = send(start(made.state), { type: "Travel", locationId: tunnel }, made.ctx).state;
    expect(gone.activeLocation, "the players travel").toBe(tunnel);
    expect(gone.cards[idOf(gone, "132001")]?.exhausted, "Bilbo is exhausted").toBe(true);
    expect(gone.cards[idOf(gone, "132001")]?.resources, "1 resource spent").toBe(1);
  });
  lineSpec("905903:A:2", "Travel: an exhausted Bilbo, one with no Baggins resource, or none at all cannot pay: the players cannot travel here", (effects) => {
    const made = make({ phase: "Travel", staging: ["905903"], engaged: [{ code: "f0", seat: 0 }], heroes: [bilbo(2)] }, effects);
    const tunnel = idOf(made.state, "905903");
    expect(travelTargets(made, updateCard(made.state, idOf(made.state, "132001"), { exhausted: true })), "exhausted").not.toContain(tunnel);
    const poor = make({ phase: "Travel", staging: ["905903"], engaged: [{ code: "f0", seat: 0 }], heroes: [bilbo(0)] }, effects);
    expect(travelTargets(poor, poor.state), "no resource").not.toContain(idOf(poor.state, "905903"));
    const none = make({ phase: "Travel", staging: ["905903"], engaged: [{ code: "f0", seat: 0 }] }, effects);
    expect(travelTargets(none, none.state), "no Bilbo").not.toContain(idOf(none.state, "905903"));
  });
});

// ---- 905904 Southern Spur ----
describe("905904 Southern Spur", () => {
  const played = (state: ScenarioState, seat: number, code: string, phase?: string): ScenarioState => ({ ...state, played: [...(state.played ?? []), { round: state.round, seat, code, ...(phase ? { phase } : {}) }] as never });
  const planning = (made: LayoutTable, state: ScenarioState) => announceAndDrive({ ...made, state }, { trigger: "endOfPhase", phase: "Planning", seat: null } as Partial<GameEvent> & Pick<GameEvent, "trigger">).state;
  lineSpec("905904:A:1", "Forced: at the end of the planning phase each player who played an ally raises his threat by 1, one who played none does not", (effects) => {
    const made = make({ seats: 2, phase: "Planning", staging: ["905904"], play: [{ code: "ally", seat: 0 }] }, effects);
    const out = planning(made, played(made.state, 0, "ally"));
    expect([threatOf(out, 0), threatOf(out, 1)]).toEqual([threatOf(made.state, 0) + 1, threatOf(made.state, 1)]);
    const both = planning(made, played(played(made.state, 0, "ally"), 1, "ally"));
    expect([threatOf(both, 0), threatOf(both, 1)], "each player who played one").toEqual([threatOf(made.state, 0) + 1, threatOf(made.state, 1) + 1]);
  });
  lineSpec("905904:A:1", "an ally put into play by an effect or an event played is not an ally played, and it is only the end of the planning phase", (effects) => {
    const made = make({ seats: 2, phase: "Planning", staging: ["905904"], play: [{ code: "ally", seat: 0 }] }, effects);
    expect(threatOf(planning(made, played(made.state, 0, "ally")), 0), "an ally played in the planning phase, for contrast").toBe(threatOf(made.state, 0) + 1);
    const out = planning(made, played(played(made.state, 0, "event"), 1, "ally", "Quest"));
    expect([threatOf(out, 0), threatOf(out, 1)], "an event, and an ally played in another phase").toEqual([threatOf(made.state, 0), threatOf(made.state, 1)]);
    const other = announceAndDrive({ ...made, state: played(made.state, 0, "ally") }, { trigger: "endOfPhase", phase: "Quest", seat: null } as Partial<GameEvent> & Pick<GameEvent, "trigger">).state;
    expect(threatOf(other, 0), "the end of the quest phase").toBe(threatOf(made.state, 0));
  });
  lineSpec("905904:A:2", "Shadow: the attacking enemy gets +2 Attack, and a character this attack destroys makes each player raise his threat by 3", (effects) => {
    const hurt = fightEnemy((layout) => make(layout, effects), "905904", "f0", { seats: 2 as const }, { tweak: (state, made) => updateCard(state, made.hero, { damage: 5 }) });
    expect(zoneOf(hurt.run.state, "dh1"), "1 Attack +2 against 2 Defense deals 1 damage to a hero with 5: destroyed").not.toBe("heroes");
    expect([threatOf(hurt.run.state, 0), threatOf(hurt.run.state, 1)], "each player +3").toEqual([threatOf(hurt.start, 0) + 3, threatOf(hurt.start, 1) + 3]);
    const safe = fightEnemy((layout) => make(layout, effects), "905904", "f0", { seats: 2 as const });
    expect(safe.run.state.cards[safe.made.hero]?.damage, "+2 Attack: 3 against 2 Defense").toBe(1);
    expect(threatOf(safe.run.state, 0), "no character destroyed, no threat").toBe(threatOf(safe.start, 0));
  });
});

// ---- 905905 The Front Gate ----
describe("905905:A:1 The Front Gate: when it is explored each Dragon enemy in play attacks the first player", () => {
  const explored = (id: string): Partial<GameEvent> & Pick<GameEvent, "trigger"> => ({ trigger: "leftPlay", cardId: id, explored: true });
  lineSpec("905905:A:1", "an explored Front Gate makes the Dragon in the staging area attack the first player, with a shadow card", (effects) => {
    const made = make({ phase: "Quest", active: "905905", staging: ["132041"], deck: ["f0", "f0", "f0"] }, effects);
    const run = announceAndDrive(made, explored(idOf(made.state, "905905")), {}, ["defense"]);
    expect(run.state.window?.kind).toBe("defense");
    expect(run.state.pendingAttack, "from the staging area at the first player").toMatchObject({ seat: 0, fromStaging: true });
    expect(run.state.cards[run.state.pendingAttack?.enemyId ?? ""]?.code).toBe("132041");
  });
  lineSpec("905905:A:1", "with no Dragon in play, or when it leaves play unexplored, nobody attacks", (effects) => {
    const bare = make({ phase: "Quest", active: "905905", staging: ["f0"], deck: ["f0", "f0"] }, effects);
    expect(announceAndDrive(bare, explored(idOf(bare.state, "905905")), {}, ["defense"]).state.window?.kind, "no Dragon").not.toBe("defense");
    const dragon = make({ phase: "Quest", active: "905905", staging: ["132041"], deck: ["f0", "f0"] }, effects);
    const out = announceAndDrive(dragon, { trigger: "leftPlay", cardId: idOf(dragon.state, "905905"), explored: false }, {}, ["defense"]);
    expect(out.state.window?.kind, "unexplored").not.toBe("defense");
    const hit = announceAndDrive(dragon, explored(idOf(dragon.state, "905905")), {}, ["defense"]);
    expect(hit.state.window?.kind, "explored").toBe("defense");
  });
});

// ---- 905906 The Dragon's Ire ----
describe("905906:A:2 The Dragon's Ire: the Dragon attacks each player in turn with no shadow card", () => {
  const ire = (effects: readonly Effect[], seats: 1 | 2 = 1) => make({ seats, phase: "Quest", staging: ["132041"], deck: ["f0", "f0", "f0"], hand: ["filler"] }, effects);
  lineSpec("905906:A:2", "When Revealed: the Dragon in play makes an immediate attack against the first player from the staging area, dealt no shadow card", (effects) => {
    const made = ire(effects);
    const run = resolveAndDrive(made, "905906", "whenRevealed", {}, ["defense"]);
    expect(run.state.window?.kind).toBe("defense");
    expect(run.state.cards[run.state.pendingAttack?.enemyId ?? ""]?.code).toBe("132041");
    expect(run.state.encounterDeck.length, "no shadow card dealt from the encounter deck").toBe(made.state.encounterDeck.length);
  });
  lineSpec("905906:A:2", "each character the attacks destroy puts 1 progress on each Dragon in play", (effects) => {
    const made = ire(effects);
    const doomed = { ...made, state: updateCard(made.state, made.hero, { damage: 5 }) };
    const run = resolveAndDrive(doomed, "905906", "whenRevealed", {}, ["defense"]);
    const undefended = send(run, { type: "Undefended", heroId: made.hero }, made.ctx);
    const done = drive(undefended, made);
    expect(zoneOf(done.state, "dh1"), "the hero is destroyed").not.toBe("heroes");
    expect(done.state.cards[idOf(done.state, "132041")]?.progress, "1 progress on the Dragon").toBe(1);
  });
});

// ---- 905907 Lust for Treasure ----
describe("905907:A:2 Lust for Treasure: each player raises his threat by 1 for each attachment attached to a character he controls", () => {
  lineSpec("905907:A:2", "the attachments on the characters of each player are counted for that player, those on a card he does not control are not", (effects) => {
    const made = make({ seats: 2, play: [{ code: "ally", seat: 0 }], attached: [{ code: "attachment", to: "dh1" }, { code: "attachment", to: "ally" }], deck: ["f0"] }, effects);
    const out = resolveAndDrive(made, "905907", "whenRevealed").state;
    expect(threatOf(out, 0), "2 attachments on his characters").toBe(threatOf(made.state, 0) + 2);
    expect(threatOf(out, 1), "none on his characters").toBe(threatOf(made.state, 1));
    const bare = make({ seats: 2, deck: ["f0"] }, effects);
    expect(threatOf(resolveAndDrive(bare, "905907", "whenRevealed").state, 0), "no attachment").toBe(threatOf(bare.state, 0));
  });
});
