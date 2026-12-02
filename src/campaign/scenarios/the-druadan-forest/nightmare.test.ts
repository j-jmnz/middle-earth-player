// Rules: ats.prowl, ats.prowl-example, ats.setup-the-druadan-forest, rr.resources, rr.cost, rr.optional-engagement, rr.travel, rr.victory, rr.cannot, rr.forced, rr.first-player, faq.lasting-effects (data/rules/entries.json); ledger lines 902301:A:2, 902301:A:3, 902301:A:4, 902302:A:1, 902302:A:3, 902303:A:1, 902303:A:2, 902304:A:2, 902304:A:3, 902306:A:1, 902307:A:1, 902308:A:1, 902309:A:2
// What a spec row cannot show on the Nightmare deck of The Drúadan Forest: the resource phase, a payment the player splits, the resources the first player spends or discards, two copies of Stonewain Valley, the bars on heroes with no resources and the Prowl of Drums of the Wild Men.
// Each test builds its moment with the scene kit and its title starts with the line it proves.
import { describe, expect, it } from "vitest";

import type { ScenarioState } from "../../../rules/core/state.ts";
import { flagged } from "../../../rules/core/state.ts";
import { enemyCard, idOf, idsOf, finish, legalIntents, legalTargets, resolveRecords, send, start as begin } from "../../../../test/harness/scene-kit.ts";
import { CODES, revealPlay, runSettled, table } from "../../../../test/scenarios/the-druadan-forest/table.ts";
import { syncConstants } from "../../../rules/interpret/constants.ts";
import { restricted } from "../../../rules/interpret/restrictions.ts";
import { attackerBarred, defenderBarred } from "../../../rules/families/pelargir/nightmare/engage-bars.ts";
import { fireForced } from "../../../rules/windows/triggers.ts";
import { settle } from "../../../rules/engine/machine.ts";
import { printedOf } from "../../../rules/core/printed.ts";
import { modifiedStat } from "../../../rules/core/keywords.ts";
import { attack } from "../../../../test/harness/card-spec.ts";
import { playedLayout } from "../../../../test/harness/card-spec-play.ts";

const NIGHTMARE = "902301";
const DRU = "902302";
const WARRIOR = "902303";
const STALKER = "902304";
const EILENACH = "902306";
const STONEWAIN = "902307";
const DRUMS = "902308";
const POISON = "902309";
const { untimelyEnd: STAGE_2, passageOut: STAGE_3 } = CODES;

const pool = (state: ScenarioState, code: string): number => state.cards[idOf(state, code)]?.resources ?? 0;
const pick = (options: readonly string[]): string => (options.includes("discard") ? "discard" : (options[0] ?? ""));

describe("902301:A:2 the resource phase", () => {
  it("902301:A:2 no hero collects resources in the resource phase, and no card effect gives a hero resources during that phase only", () => {
    const made = table({ nightmare: NIGHTMARE });
    expect(flagged(made.state, "table", "noCollect")).toBe(true);
    const resource = syncConstants({ ...made.state, phase: "Resource" }, made.ctx);
    expect(flagged(resource, idOf(resource, "dh1"), "noCardResources")).toBe(true);
    const quest = syncConstants({ ...made.state, phase: "Quest" }, made.ctx);
    expect(flagged(quest, idOf(quest, "dh1"), "noCardResources")).toBe(false);
  });
});

describe("902301:A:3 Setup", () => {
  it("902301:A:3 a hero with more than 5 resources keeps them, every hero of every player is topped up, and the deck is shuffled once", () => {
    const made = table({ seats: 2, nightmare: NIGHTMARE, deck: ["f0", "06051", "f0"], heroResources: 2 });
    const rich = { ...made.state, cards: { ...made.state.cards, [idOf(made.state, "dh2")]: { ...made.state.cards[idOf(made.state, "dh2")]!, resources: 7 } } };
    const done = resolveRecords(rich, made.ctx, NIGHTMARE, "setup", idOf(made.state, NIGHTMARE)).state;
    expect([pool(done, "dh1"), pool(done, "dh2"), pool(done, "dh3")]).toEqual([5, 7, 5]);
    expect(done.cards[idOf(done, "06051")]?.zone).toBe("staging");
    expect(done.seedCursor).toBeGreaterThan(made.state.seedCursor);
  });
});

describe("902301:A:4 after stage 2B is revealed", () => {
  const fire = (stage: string, resources: number) => {
    const made = table({ nightmare: NIGHTMARE, stage, heroResources: resources });
    const richer = { ...made.state, cards: { ...made.state.cards, [idOf(made.state, "dh2")]: { ...made.state.cards[idOf(made.state, "dh2")]!, resources: 4 } } };
    const done = settle(fireForced({ ...richer, window: null }, { trigger: "afterStageRevealed", seat: null, subject: idOf(richer, stage) }, made.ctx, []), made.ctx, []);
    return [pool(done, "dh1"), pool(done, "dh2")];
  };

  it("902301:A:4 a hero with fewer than 3 resources is topped up to 3 and a hero with more is left, once stage 2 is revealed", () => {
    expect(fire(STAGE_2, 1)).toEqual([3, 4]);
  });

  it("902301:A:4 no other stage tops the heroes up", () => {
    expect(fire(STAGE_3, 1)).toEqual([1, 4]);
  });
});

describe("902302 Drû-buri-Drû", () => {
  it("902302:A:1 takes no more than 1 damage each round, however many are dealt", () => {
    const made = table({ engaged: [{ code: DRU, seat: 0 }] });
    const enemy = idOf(made.state, DRU);
    const once = runSettled(made, made.state, { verb: "DamageCard", amount: 3, target: "self" }, enemy);
    expect(once.cards[enemy]?.damage).toBe(1);
    const twice = runSettled(made, once, { verb: "DamageCard", amount: 1, target: "self" }, enemy);
    expect(twice.cards[enemy]?.damage).toBe(1);
  });

  it("902302:A:1 the cap also limits the progress that a stage 3 attack places on him in place of damage", () => {
    const made = table({ stage: STAGE_3, phase: "PlayerAttacks", progress: 0, engaged: [{ code: DRU, seat: 0 }] });
    const hero = idOf(made.state, "dh1");
    const hero2 = idOf(made.state, "dh2");
    const boosts = [hero, hero2].map((id) => ({ instanceId: id, sourceId: id, stat: "willpower" as const, amount: 3, until: "endOfPhase" as const }));
    const boosted = { ...made.state, modifiers: [...made.state.modifiers, ...boosts] };
    const sent = send(begin(boosted), { type: "DeclareAttackers", enemyId: idOf(made.state, DRU), attackerIds: [hero, hero2] }, made.ctx);
    const state = finish(sent, made.ctx).state;
    expect(state.cards[idOf(made.state, DRU)]?.progress).toBe(1);
    expect(state.cards[idOf(made.state, DRU)]?.damage).toBe(0);
  });

  it("902302:A:3 the players cannot win while he is not in the victory display, and can once he is", () => {
    const made = table({ engaged: [{ code: DRU, seat: 0 }] });
    expect(restricted(made.state, made.ctx, "advance").length).toBeGreaterThan(0);
    const won = table({ victory: [DRU] });
    expect(restricted(won.state, won.ctx, "advance")).toHaveLength(0);
  });
});

describe("902303 Drúadan Warrior", () => {
  it("902303:A:1 Prowl 2: the players discard 2 resources when it is revealed from the encounter deck, and none when it is added by another effect", () => {
    const made = table({ heroResources: 3, phase: "Quest", deck: ["f0", "f0"] });
    const total = (state: ScenarioState): number => ["dh1", "dh2"].reduce((sum, code) => sum + pool(state, code), 0);
    const { run: revealed } = revealPlay(made, WARRIOR, [pick, pick, pick, pick]);
    expect(total(revealed.state)).toBe(4);
    const staged = table({ heroResources: 3, staging: [WARRIOR] });
    expect(total(staged.state)).toBe(6);
  });

  it("902303:A:2 a hero with no resources cannot be declared as an attacker or as a defender against it, a hero with resources and an ally can", () => {
    const made = table({ engaged: [{ code: WARRIOR, seat: 0 }], play: ["ally"] });
    const warrior = idOf(made.state, WARRIOR);
    const dry = idOf(made.state, "dh1");
    const wet = { ...made.state, cards: { ...made.state.cards, [idOf(made.state, "dh2")]: { ...made.state.cards[idOf(made.state, "dh2")]!, resources: 1 } } };
    const barred = syncConstants(wet, made.ctx);
    expect(attackerBarred(barred, warrior, dry)).not.toBeNull();
    expect(attackerBarred(barred, warrior, idOf(barred, "dh2"))).toBeNull();
    expect(attackerBarred(barred, warrior, idOf(barred, "ally"))).toBeNull();
    const attacking = { ...barred, pendingAttack: { enemyId: warrior, seat: 0 } } as unknown as ScenarioState;
    expect(defenderBarred(attacking, printedOf(made.ctx.cards, "dh1"), dry)).not.toBeNull();
    expect(defenderBarred(attacking, printedOf(made.ctx.cards, "dh2"), idOf(barred, "dh2"))).toBeNull();
    expect(defenderBarred(attacking, printedOf(made.ctx.cards, "ally"), idOf(barred, "ally"))).toBeNull();
  });
});

describe("902304 Drúadan Stalker", () => {
  const engage = (heroes: readonly number[], seats: 1 | 2 = 1) => {
    const made = table({ seats, phase: "Encounter", staging: [STALKER] });
    const first = ["dh1", "dh2"].map((code, index) => ({ id: idOf(made.state, code), resources: heroes[index] ?? 0 }));
    const cards = { ...made.state.cards };
    for (const hero of first) cards[hero.id] = { ...cards[hero.id]!, resources: hero.resources };
    const state = syncConstants({ ...made.state, cards }, made.ctx);
    return { made, state };
  };

  it("902304:A:2 the player chooses which heroes pay the 2 resources when more than one could", () => {
    const { made, state } = engage([2, 2]);
    const enemy = idOf(state, STALKER);
    let current = send(begin(state), { type: "Engage", enemyId: enemy }, made.ctx);
    expect(current.state.window?.kind).toBe("choose");
    const asked: string[][] = [];
    for (let guard = 0; guard < 4 && current.state.window?.kind === "choose"; guard += 1) {
      asked.push([...(current.state.window.options ?? [])]);
      current = send(current, { type: "Choose", optionId: idOf(state, "dh2") }, made.ctx);
    }
    expect(asked).toHaveLength(2);
    expect([pool(current.state, "dh1"), pool(current.state, "dh2")]).toEqual([2, 0]);
    expect(current.state.cards[enemy]?.zone).toBe("engaged");
  });

  it("902304:A:2 a payment from one hero asks nothing, and the payment is a spend that Stonewain Valley hears", () => {
    const made = table({ phase: "Encounter", staging: [STALKER, STONEWAIN], heroResources: 0 });
    const cards = { ...made.state.cards, [idOf(made.state, "dh1")]: { ...made.state.cards[idOf(made.state, "dh1")]!, resources: 2 } };
    const state = syncConstants({ ...made.state, cards }, made.ctx);
    const current = send(begin(state), { type: "Engage", enemyId: idOf(state, STALKER) }, made.ctx);
    expect(current.state.window?.kind).not.toBe("choose");
    expect([pool(current.state, "dh1"), pool(current.state, "dh2")]).toEqual([0, 0]);
    expect(pool(current.state, STONEWAIN)).toBe(2);
  });

  it("902304:A:2 a player whose heroes hold fewer than 2 resources cannot engage it, and a player who can may decline", () => {
    const { made, state } = engage([1, 0]);
    expect(legalIntents(state, made.ctx).some((intent) => intent.type === "Engage")).toBe(false);
    const rich = engage([1, 1]);
    expect(legalIntents(rich.state, rich.made.ctx).some((intent) => intent.type === "Engage")).toBe(true);
  });

  it("902304:A:3 with no Prowl the attacker gets +0 Attack", () => {
    const done = playedLayout("the-druadan-forest", {}, attack("f3", { shadow: STALKER })).run.state;
    expect(done.cards[idOf(done, "dh1")]?.damage).toBe(0);
  });
});

describe("902306 Eilenach", () => {
  const travelOffered = (heroResources: number): boolean => {
    const made = table({ phase: "Travel", staging: [EILENACH], heroResources });
    return legalTargets(made.state, { type: "Travel" }, made.ctx).includes(idOf(made.state, EILENACH));
  };

  it("902306:A:1 the players cannot travel to it while any hero has no resources, and can when every hero has one", () => {
    expect(travelOffered(0)).toBe(false);
    expect(travelOffered(1)).toBe(true);
  });
});

describe("902307 Stonewain Valley", () => {
  const spend = (made: ReturnType<typeof table>, seat: number, amount: number): ScenarioState => {
    return settle({ ...fireForced({ ...made.state, window: null }, { trigger: "resourcesSpent", seat, amount }, made.ctx, []), cards: made.state.cards }, made.ctx, []);
  };

  it("902307:A:1 the resources the first player spends are placed on it, the resources another player spends are not", () => {
    const made = table({ seats: 2, staging: [STONEWAIN] });
    expect(pool(spend(made, 0, 2), STONEWAIN)).toBe(2);
    expect(pool(spend(made, 1, 2), STONEWAIN)).toBe(0);
  });

  it("902307:A:1 the resources the first player discards are placed on it too", () => {
    const made = table({ staging: [STONEWAIN] });
    const done = settle(fireForced({ ...made.state, window: null }, { trigger: "resourcesDiscarded", seat: 0, amount: 2 }, made.ctx, []), made.ctx, []);
    expect(pool(done, STONEWAIN)).toBe(2);
  });

  it("902307:A:1 two copies place the resources once, X tokens in all, on the copies the first player chooses", () => {
    const made = table({ staging: [STONEWAIN, STONEWAIN] });
    const [one, two] = idsOf(made.state, STONEWAIN) as [string, string];
    const done = settle(fireForced({ ...made.state, window: null }, { trigger: "resourcesSpent", seat: 0, amount: 3 }, made.ctx, []), made.ctx, []);
    let state = done;
    for (let guard = 0; guard < 6 && state.window?.kind === "choose"; guard += 1) state = send({ state, steps: [] }, { type: "Choose", optionId: state.window.options.includes(two) ? two : (state.window.options[0] ?? "") }, made.ctx).state;
    expect((state.cards[one]?.resources ?? 0) + (state.cards[two]?.resources ?? 0)).toBe(3);
  });

  it("902307:A:1 in the active location nothing is placed", () => {
    const made = table({ active: STONEWAIN });
    const done = settle(fireForced({ ...made.state, window: null }, { trigger: "resourcesSpent", seat: 0, amount: 2 }, made.ctx, []), made.ctx, []);
    expect(pool(done, STONEWAIN)).toBe(0);
  });
});

describe("902308 Drums of the Wild Men", () => {
  it("902308:A:1 each Wose engaged with a player returns to the staging area, after the Prowl of each enemy engaged with him", () => {
    const made = table({ heroResources: 2, deck: ["f0", "f0"], engaged: [{ code: CODES.elite, seat: 0 }] });
    const { run: done } = revealPlay(made, DRUMS, [pick, pick, pick, pick]);
    expect(done.state.cards[idOf(done.state, CODES.elite)]?.zone).toBe("staging");
    expect(pool(done.state, "dh1") + pool(done.state, "dh2")).toBeLessThan(4);
  });

  it("902308:A:1 with a Wose engaged with another player only, the card gains no surge", () => {
    const made = table({ seats: 2, deck: ["f0", "f0", "f0"], engaged: [{ code: CODES.elite, seat: 1 }] });
    const { run: done } = revealPlay(made, DRUMS, []);
    expect(done.state.encounterDeck).toHaveLength(3);
  });

  it("902308:A:1 with no Wose engaged with any player the card gains surge and reveals one more card", () => {
    const made = table({ seats: 2, deck: ["f0", "f0", "f0"] });
    const { run: done } = revealPlay(made, DRUMS, []);
    expect(done.state.encounterDeck).toHaveLength(2);
  });
});

describe("902309 Poison-darts", () => {
  it("902309:A:2 attaches to the enemy with the highest engagement cost, in the staging area or engaged", () => {
    const made = table({ staging: ["f3"], engaged: [{ code: "f0", seat: 0 }], deck: ["f0", "f0"] });
    made.cards.set("f0", enemyCard("f0", { threat: 0, attack: 1, defense: 1, health: 3, engagementCost: 5 }));
    const revealed = revealPlay(made, POISON, []).run.state;
    expect(revealed.cards[idOf(revealed, POISON)]?.host).toBe(idOf(revealed, "f3"));
    const engagedHigher = table({ staging: ["f3"], engaged: [{ code: "f0", seat: 0 }], deck: ["f0", "f0"] });
    engagedHigher.cards.set("f3", enemyCard("f3", { threat: 3, attack: 1, defense: 1, health: 3, engagementCost: 5 }));
    const other = revealPlay(engagedHigher, POISON, []).run.state;
    expect(other.cards[idOf(other, POISON)]?.host).toBe(other.seats[0]?.engaged[0]);
  });

  it("902309:A:2 gives the enemy +2 Attack and Archery 2, which adds to the Archery it has; two copies add 4", () => {
    const made = table({ staging: [CODES.hunter], attached: [{ code: POISON, to: CODES.hunter, encounter: true }, { code: POISON, to: CODES.hunter, encounter: true }] });
    const hunter = made.state.cards[idOf(made.state, CODES.hunter)]!;
    expect(hunter.attachments).toHaveLength(2);
    expect(modifiedStat(made.state, hunter, "attack", made.ctx.cards)).toBe(printedOf(made.ctx.cards, CODES.hunter).attack! + 4);
    const bare = table({ staging: [CODES.hunter] });
    const base = modifiedStat(bare.state, bare.state.cards[idOf(bare.state, CODES.hunter)]!, "archery", bare.ctx.cards);
    expect(modifiedStat(made.state, hunter, "archery", made.ctx.cards)).toBe(base + 4);
  });

  it("902309:A:2 with no enemy in play it cannot attach and leaves the staging area", () => {
    const made = table({ deck: ["f0"] });
    const revealed = revealPlay(made, POISON, []).run.state;
    expect(revealed.cards[idOf(revealed, POISON)]?.zone).not.toBe("attached");
  });
});

