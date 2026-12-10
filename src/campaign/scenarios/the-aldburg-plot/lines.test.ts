// Rules: rr.forced, rr.travel, rr.explored, rr.destroy, rr.objective-cards, rr.attachment-cards, rr.first-player, rr.shadow-effects, rr.cost, rr.resource-match, rr.surge, rr.quest-advancement, rr.optional-engagement, rr.attacks-outside-the-combat-phase, rr.limits (data/rules/entries.json); ledger lines of The Aldburg Plot (data/printed/oaths-of-the-rohirrim.json).
import { describe, expect, it } from "vitest";

import type { Effect, Instruction } from "../../../catalog/boundary.ts";
import { lineDefault, lineSpec } from "../../../../test/harness/line-spec.ts";
import { fightEnemy, idOf, legalIntents, opened, opening, resolveRecords, revealedTop, send, statOf, tableFromLayout, type Layout } from "../../../../test/harness/scene-kit.ts";
import { EFFECTS } from "../../../effects/index.ts";
import { ruleCause } from "../../../rules/core/cause.ts";
import { destroyCard } from "../../../rules/core/destroy.ts";
import type { EngineStep, LegalIntent, PlayerIntent } from "../../../rules/core/intents.ts";
import { updateCard, type ScenarioState } from "../../../rules/core/state.ts";
import { settle } from "../../../rules/engine/machine.ts";
import { pushEffectFrame } from "../../../rules/interpret/effect-frames.ts";
import type { ReduceContext } from "../../../rules/interpret/interpret.ts";
import { travelBlocked, travelCostUnpayable } from "../../../rules/interpret/restrictions.ts";
import { costIncrease, distinctHeroesReason, SINGLE_HERO_REASON } from "../../../rules/player/cost-rules.ts";
import { distinctRule } from "../../../rules/families/costs/pay.ts";
import { optionalEnemies } from "../../../rules/quest/quest.ts";
import { cluesOn, isClue } from "../../../rules/families/eorl/clues.ts";
import { titleHeld } from "../../../rules/families/wizards-quest/held.ts";

// What a spec row cannot hold: the false case of a condition, a tie asked of the first player, a limit, a flow over several windows, a card outside the scenario. Each test starts its title with the line id it covers (`lineSpec` runs it on the records and again
// without those of the line, and fails a test that holds both ways; `lineDefault` is for what the engine does with no record at all). The stand-in heroes dh1 and dh2 belong to the first seat, dh3 to the second; `place` is a plain location.
const ID = "the-aldburg-plot";
const table = (layout: Layout, effects: readonly Effect[], extra: readonly string[] = []) => tableFromLayout(ID, { stage: "301035", ...layout }, { effects, extra });
const quiet = (state: ScenarioState): ScenarioState => ({ ...state, window: null, mode: "stopped" });
const settled = (made: { ctx: ReduceContext }, state: ScenarioState, steps: EngineStep[] = []): ScenarioState => settle(quiet(state), made.ctx, steps);
const clue = (code: string, by = "dh1") => ({ code, by, clue: true as const });
const LOOSE = (code: string) => ({ code, upgraded: true as const });
const cardOf = (state: ScenarioState, code: string) => state.cards[idOf(state, code)];

/** The next intent of a walk through the turn: the option `chosen` of a Choose, the commit of every hero once, else the first way to pass. */
function nextIntent(state: ScenarioState, intents: readonly LegalIntent[], chosen?: string): PlayerIntent {
  if (chosen != null && intents.some((intent) => intent.type === "Choose" && intent.optionId === chosen)) return { type: "Choose", optionId: chosen };
  if (!Object.values(state.cards).some((card) => card.committed) && intents.some((intent) => intent.type === "Commit")) return { type: "Commit", cardIds: Object.values(state.cards).filter((card) => card.zone === "heroes").map((card) => card.id) };
  const pass = intents.find((intent) => intent.type === "Pass" || intent.type === "DeclineAttack" || intent.type === "DeclineEngage" || intent.type === "DeclineTravel")?.type;
  if (pass !== "Pass" && pass !== "DeclineAttack" && pass !== "DeclineEngage" && pass !== "DeclineTravel") throw new Error(`no way to pass in phase ${state.phase}`);
  return { type: pass };
}

/** The instructions as one effect frame of the first player (of the card `sourceId` when given), settled: the way a card's own record runs them. */
function inFrame(made: { state: ScenarioState; ctx: ReduceContext }, instructions: readonly Instruction[], sourceId: string | null = null, state: ScenarioState = made.state): ScenarioState {
  const steps: EngineStep[] = [];
  const pushed = pushEffectFrame(quiet(state), { frame: "ResolveEffect", sourceId, actor: 0, peril: false, effectId: "test", instructions: [...instructions], picked: [], cancel: null, blockCancel: null, cause: ruleCause("rr.damage") }, steps);
  return settle(pushed, made.ctx, steps);
}

describe("301013:A:1 and 301015:A:1, the side quests that bar travel and raise the cost of events", () => {
  lineSpec("301013:A:1", "the players cannot travel to any location (The Abandoned Mill too), and a player card effect cannot make a location active while an encounter card effect can", (effects) => {
    const made = table({ phase: "Travel", staging: ["301013", "place", "300032"], play: ["ally"] }, effects);
    for (const code of ["place", "300032"]) expect(travelBlocked(made.state, made.ctx, idOf(made.state, code)), `travel to ${code}`).toBe(true);
    const activate: Instruction[] = [{ verb: "Pick", pick: { type: "location", control: "any", names: ["place"] } }, { verb: "MakeActive" }];
    expect(inFrame(made, activate, idOf(made.state, "ally")).activeLocation, "an ally's effect").toBeFalsy();
    expect(inFrame(made, activate, idOf(made.state, "301013")).activeLocation, "an encounter card's effect").toBeTruthy();
  });

  lineSpec("301015:A:1", "each event costs 1 more to play, and only an event", (effects) => {
    const made = table({ staging: ["301015"], hand: ["event", "ally"] }, effects);
    expect(costIncrease(made.state, idOf(made.state, "event"), 0, made.ctx)).toBe(1);
    expect(costIncrease(made.state, idOf(made.state, "ally"), 0, made.ctx)).toBe(0);
  });
});

describe("the double-sided cards flip where they lie (the A lines)", () => {
  // The flip of each card: how it is defeated or explored, and the cards its side B reveals from the set-aside pile.
  const flips = (code: string, kind: "enemy" | "location", reveals: readonly string[], progress = 0) => (effects: readonly Effect[]) => {
  // The first hero holds a Clue already, so the second holds the fewest and no choice is asked.
  const made = table({ ...(kind === "enemy" ? { engaged: [{ code, seat: 0 }] } : { staging: [progress > 0 ? { code, progress } : code] }), setAside: [...reveals], claimed: [clue("301018")] }, effects);
  const id = idOf(made.state, code);
  const steps: EngineStep[] = [];
  const done = settle(destroyCard(quiet(made.state), id, made.ctx.cards, steps, kind === "location", kind === "enemy"), made.ctx, steps);
  expect(done.cards[id], "the card").toMatchObject({ face: "B", zone: "attached", claimed: true });
  expect(done.cards[id]?.progress, "the progress of the explored location is gone: a Clue holds none").toBe(0);
  expect(done.staging, "it is no longer in the staging area").not.toContain(id);
  expect(done.victory).not.toContain(id);
  expect(done.encounterDiscard).not.toContain(id);
  expect(done.cards[id]?.host, "attached to the hero with the fewest Clues").toBe(idOf(done, "dh2"));
  for (const revealed of reveals) expect(done.cards[idOf(done, revealed)]?.zone, `${revealed} revealed from the set-aside pile`).toBe("staging");
  };
  const WHAT = (kind: string) => `${kind === "enemy" ? "when it is defeated" : "when it is explored"} it flips to its Clue side where it lies, goes to no discard pile or victory display, reveals the cards of its side B and attaches to the hero with the fewest Clues`;
  lineSpec("301019:A:2", WHAT("enemy"), flips("301019", "enemy", ["301016", "301012"]));
  lineSpec("301020:A:2", WHAT("enemy"), flips("301020", "enemy", ["301015", "301013"]));
  lineSpec("301021:A:2", WHAT("enemy"), flips("301021", "enemy", []));
  lineSpec("301022:A:3", WHAT("location"), flips("301022", "location", ["301014"], 4));
  lineSpec("301023:A:3", WHAT("location"), flips("301023", "location", ["301017"]));
  lineSpec("301024:A:3", WHAT("location"), flips("301024", "location", []));
  lineSpec("301025:A:3", WHAT("location"), flips("301025", "location", []));

});

describe("301018:A:3 Spreading Inferno flips when the location it guards is explored", () => {
  lineSpec("301018:A:3", "the players travel to the guard location, quest and explore it, so the Inferno flips over to its Clue side", (effects) => {
    const made = table({ stage: "301037", phase: "Travel", staging: ["301018"], attached: [{ code: "place", to: "301018", guard: true }] }, effects);
    let run = opened(made, settle({ ...made.state, ...opening("Travel") }, made.ctx, []));
    const place = idOf(run.state, "place");
    expect(cardOf(run.state, "301018")?.face).not.toBe("B");
    run = send(run, { type: "Travel", locationId: place }, made.ctx);
    for (let guard = 0; guard < 30 && cardOf(run.state, "place")?.zone !== "encounterDiscard" && cardOf(run.state, "301018")?.face !== "B"; guard += 1) {
      const intents = legalIntents(run.state, made.ctx);
      run = send(run, nextIntent(run.state, intents), made.ctx);
    }
    expect(cardOf(run.state, "place")?.zone, "the location was explored").toBe("encounterDiscard");
    expect(cardOf(run.state, "301018")?.face, "the Inferno flipped").toBe("B");
  });
});

describe("301018:A:3 Spreading Inferno guards a Suspicious location", () => {
  lineSpec("301018:A:3", "the guard is a Suspicious location that flips in place on explore: the Inferno flips and the Clue it became keeps no guard link", (effects) => {
    const made = table({ stage: "301037", phase: "Travel", staging: ["301018"], attached: [{ code: "301024", to: "301018", guard: true }] }, effects);
    let run = opened(made, settle({ ...made.state, ...opening("Travel") }, made.ctx, []));
    run = send(run, { type: "Travel", locationId: idOf(run.state, "301024") }, made.ctx);
    // Two heroes tie for the highest Defense: the first of the options is taken for the Travel cost.
    for (let guard = 0; guard < 30 && cardOf(run.state, "301024")?.face !== "B" && cardOf(run.state, "301024")?.zone !== "encounterDiscard"; guard += 1) {
      const intents = legalIntents(run.state, made.ctx);
      const tie = intents.find((intent) => intent.type === "Choose");
      run = send(run, tie && !intents.some((intent) => intent.type === "Pass") ? tie : nextIntent(run.state, intents), made.ctx);
    }
    expect(cardOf(run.state, "301024")?.face, "the Armoury flipped to its Clue side").toBe("B");
    expect(cardOf(run.state, "301018")?.face, "the Inferno flipped").toBe("B");
    expect(cardOf(run.state, "301024")?.guard, "the Clue guards nothing").toBeFalsy();
    expect(cardOf(run.state, "301024")?.host ?? null, "the Clue has no host").toBeNull();
  });
});

describe("the Clues attach to the hero with the fewest Clues (the B lines)", () => {
  lineSpec("301018:B:1", "with heroes tied for the fewest Clues the first player chooses among them, and the Clue waits in the staging area until then", (effects) => {
    const made = table({ seats: 2, firstPlayer: 1, staging: [LOOSE("301018")], claimed: [clue("301019", "dh1")] }, effects);
    const state = settled(made, made.state);
    // dh2 and dh3 are tied with no Clue: the first player (seat 1) is asked, dh1 holds one and is not offered.
    expect(state.window).toMatchObject({ kind: "choose", seat: 1 });
    const options = state.window?.kind === "choose" ? state.window.options : [];
    expect(options.map((option) => state.cards[option]?.code).sort()).toEqual(["dh2", "dh3"]);
    expect(cardOf(state, "301018")?.zone).toBe("staging");
    const chosen = send({ state, steps: [] }, { type: "Choose", optionId: idOf(state, "dh3") }, made.ctx).state;
    expect(cardOf(chosen, "301018")).toMatchObject({ zone: "attached", host: idOf(chosen, "dh3"), controller: 1 });
  });

  lineSpec("301019:B:2", "a Clue whose host leaves play lies in the staging area again and attaches to another hero", (effects) => {
    const made = table({ claimed: [clue("301019", "dh1")] }, effects);
    const steps: EngineStep[] = [];
    const gone = settle(destroyCard(quiet(made.state), idOf(made.state, "dh1"), made.ctx.cards, steps), made.ctx, steps);
    expect(cardOf(gone, "301019")).toMatchObject({ face: "B", zone: "attached", host: idOf(gone, "dh2") });
  });

  lineDefault("301020:B:2", "a Clue that a card effect discards goes to the encounter discard pile with its side A up, not back to the staging area", (effects) => {
    const made = table({ claimed: [clue("301020", "dh1")], play: ["ally"] }, effects);
    const id = idOf(made.state, "301020");
    const done = inFrame(made, [{ verb: "Pick", pick: { type: "objective", control: "any", clue: true } }, { verb: "DiscardPicked" }], idOf(made.state, "ally"));
    expect(done.cards[id]).toMatchObject({ zone: "encounterDiscard", face: "up" });
  });

  lineDefault("301020:B:2", "a Clue discarded through the Discard verb (the path that destroys the card) also lies in the encounter discard pile with its side A up, so it is no Clue there and a reshuffle returns it as its Suspicious side", (effects) => {
    const made = table({ claimed: [clue("301020", "dh1")], play: ["ally"] }, effects);
    const id = idOf(made.state, "301020");
    const done = inFrame(made, [{ verb: "Pick", pick: { type: "objective", control: "any", clue: true } }, { verb: "Discard", target: { kind: "picked" } }], idOf(made.state, "ally"));
    expect(done.cards[id]).toMatchObject({ zone: "encounterDiscard", face: "up" });
    expect(isClue(done, id)).toBe(false);
  });

  lineSpec("301022:B:2", "a hero that has a Clue is not chosen while another hero holds fewer: the Clues spread over the heroes", (effects) => {
    const made = table({ staging: [LOOSE("301022"), LOOSE("301023")], claimed: [clue("301018", "dh1")] }, effects);
    let state = settled(made, made.state);
    // The first loose Clue goes to dh2 (no Clue), then the second to dh1 or dh2 as both hold one: the first player is asked.
    expect(cluesOn(state, idOf(state, "dh2")).length).toBe(1);
    expect(state.window?.kind === "choose" || cluesOn(state, idOf(state, "dh1")).length === 2).toBe(true);
    state = state.window?.kind === "choose" ? send({ state, steps: [] }, { type: "Choose", optionId: idOf(state, "dh1") }, made.ctx).state : state;
    expect(cluesOn(state, idOf(state, "dh1")).length + cluesOn(state, idOf(state, "dh2")).length).toBe(3);
  });
});

describe("the readings of the Clue count", () => {
  lineSpec("301026:A:1", "a Clue that no hero holds is not controlled by the players: +2 Threat from 2 attached Clues, not from 1 attached and 1 loose", (effects) => {
    const two = table({ staging: ["301026"], claimed: [clue("301018", "dh1"), clue("301019", "dh2")] }, effects);
    expect(statOf(two.state, two.ctx.cards, "301026", "threat"), "two Clues held").toBe(5);
    const loose = table({ staging: ["301026", LOOSE("301019")], claimed: [clue("301018", "dh1")] }, effects);
    expect(statOf(loose.state, loose.ctx.cards, "301026", "threat"), "one held, one loose").toBe(3);
  });

  lineSpec("301021:A:1", "Ossian takes at most X damage each round, X the Clues, and none with no Clue", (effects) => {
    const damaged = (clues: readonly ReturnType<typeof clue>[]) => {
      const made = table({ engaged: [{ code: "301021", seat: 0 }, "f3"], claimed: clues }, effects);
      const done = inFrame(made, [{ verb: "Pick", pick: { type: "enemy", control: "any", names: ["Ossian"] } }, { verb: "DamageCard", amount: 5, target: "picked" }], idOf(made.state, "f3"));
      return cardOf(done, "301021")?.damage ?? 0;
    };
    expect(damaged([clue("301018"), clue("301019", "dh2")]), "two Clues").toBe(2);
    expect(damaged([]), "no Clue").toBe(0);
  });
});

describe("the travel and quest rules of the locations", () => {
  lineSpec("301024:A:2", "a player with no ready character cannot pay the Travel cost, so the players cannot travel", (effects) => {
    const ready = table({ staging: ["301024"] }, effects);
    expect(travelCostUnpayable(ready.state, ready.ctx, idOf(ready.state, "301024"))).toBe(false);
    const tired = table({ staging: ["301024"], exhaustedCards: ["dh1", "dh2"] }, effects);
    expect(travelCostUnpayable(tired.state, tired.ctx, idOf(tired.state, "301024"))).toBe(true);
  });

  lineSpec("301030:A:1", "the cap binds a side quest that is the current quest as it binds the main quest: 8 Willpower of questing places 3 on each", (effects) => {
    const quested = (current: boolean): { side: number; main: number } => {
      const made = table({ stage: "301036", phase: "Planning", staging: ["301030", "301014"], modified: [{ code: "dh1", from: "301030", stats: [["willpower", 8]] }] }, effects);
      let run = opened(made, settle({ ...made.state, ...opening("Planning") }, made.ctx, []));
      for (let guard = 0; guard < 20 && run.state.phase !== "Travel" && run.state.phase !== "Encounter"; guard += 1) {
        const intents = legalIntents(run.state, made.ctx);
        run = send(run, nextIntent(run.state, intents, current ? idOf(run.state, "301014") : "main"), made.ctx);
      }
      return { side: cardOf(run.state, "301014")?.progress ?? 0, main: cardOf(run.state, "301036")?.progress ?? 0 };
    };
    expect(quested(true), "the side quest is current").toEqual({ side: 3, main: 0 });
    expect(quested(false), "the main quest is current").toEqual({ side: 0, main: 3 });
  });

  lineSpec("301030:A:1", "a card effect places all its progress on the main quest and on a side quest that is the current quest: the cap binds only questing", (effects) => {
    const made = table({ stage: "301036", phase: "Planning", staging: ["301030", "301014"], modified: [{ code: "dh1", from: "301030", stats: [["willpower", 8]] }] }, effects);
    expect(made.state.modifiers.some((modifier) => modifier.stat === "questingProgressCap" && modifier.amount === 3)).toBe(true);
    const main = inFrame(made, [{ verb: "ProgressQuest", amount: 5 }]);
    expect(cardOf(main, "301036")?.progress, "an effect places all 5 on the main quest").toBe(5);
    let run = opened(made, settle({ ...made.state, ...opening("Planning") }, made.ctx, []));
    const sideId = idOf(run.state, "301014");
    for (let guard = 0; guard < 20 && !legalIntents(run.state, made.ctx).some((intent) => intent.type === "Choose" && intent.optionId === sideId); guard += 1) run = send(run, nextIntent(run.state, legalIntents(run.state, made.ctx)), made.ctx);
    run = send(run, { type: "Choose", optionId: sideId }, made.ctx);
    const side = inFrame(made, [{ verb: "ProgressQuest", amount: 5 }], null, run.state);
    expect(cardOf(side, "301014")?.progress, "an effect places all 5 on the current side quest").toBe(5);
  });

  lineSpec("301029:A:1", "a tie for the highest printed cost is the first player's choice, and the ally lies under the location with no token or attachment", (effects) => {
    const made = table({ staging: ["301029"], play: [{ code: "300009", damage: 1 }, "300005", "ally"], attached: [{ code: "attachment", to: "300009" }] }, effects, ["300009", "300005"]);
    let offered: string[] = [];
    const frame = resolveRecords(made.state, made.ctx, "301029", "whenRevealed", idOf(made.state, "301029"), (state) => {
      const options = state.window?.kind === "choose" ? state.window.options : [];
      offered = options.map((option) => state.cards[option]?.code ?? option);
      return options.find((option) => state.cards[option]?.code === "300009") ?? options[0] ?? "";
    });
    const chosen = frame.state;
    expect(offered.sort(), "the first player chooses between the tied allies").toEqual(["300005", "300009"]);
    expect(cardOf(chosen, "300009")).toMatchObject({ zone: "under", damage: 0 });
    expect(cardOf(chosen, "attachment")?.zone).not.toBe("play");
    expect(cardOf(chosen, "300005")?.zone).toBe("play");
  });

  lineSpec("301029:A:2", "when Misty Street leaves play the ally returns to its owner's control, faceup, ready and with no token", (effects) => {
    const made = table({ staging: ["301029"], play: [{ code: "300009", damage: 1 }] }, effects, ["300009"]);
    const held = resolveRecords(made.state, made.ctx, "301029", "whenRevealed", idOf(made.state, "301029")).state;
    expect(cardOf(held, "300009")?.zone).toBe("under");
    const steps: EngineStep[] = [];
    const gone = settle(destroyCard(quiet(held), idOf(held, "301029"), made.ctx.cards, steps), made.ctx, steps);
    expect(cardOf(gone, "300009")).toMatchObject({ zone: "play", exhausted: false, damage: 0, controller: 0 });
  });
});

describe("301029:A:1 the held ally and the copies of its title (ltp.unique-cards, rr.unique-cards)", () => {
  const heldBy = (extra: readonly Instruction[]) => {
    const made = table({ staging: ["301029"], play: ["300009"], hand: ["300009"] }, EFFECTS, ["300009"]);
    const state = inFrame(made, [{ verb: "ActAs", who: "firstPlayer" }, { verb: "Pick", pick: { type: "ally", control: "you" } }, ...extra], idOf(made.state, "301029"));
    const copy = Object.keys(state.cards).find((id) => state.cards[id]?.code === "300009" && state.cards[id]?.zone === "hand") ?? "";
    return { made, state, copy };
  };

  it("301029:A:1 a copy of the held ally's title can be played, the held ally being out of play", () => {
    const { made, state, copy } = heldBy([{ verb: "HoldPickedUnder", returnsReady: true, copiesAllowed: true }]);
    expect(Object.values(state.cards).filter((card) => card.zone === "under")).toHaveLength(1);
    expect(titleHeld(state, copy, made.ctx, false)).toBe(false);
    expect(titleHeld(state, copy, made.ctx, true)).toBe(false);
  });

  it("an ally held by a record that does not allow copies still bars a copy of its title (51013:A:1)", () => {
    const { made, state, copy } = heldBy([{ verb: "HoldPickedUnder", returnsReady: true }]);
    expect(titleHeld(state, copy, made.ctx, false)).toBe(true);
  });

  it("301029:A:1 the record of Misty Street allows copies", () => {
    const record = EFFECTS.find((effect) => effect.id === "301029:whenRevealed:1");
    expect(record?.instructions).toContainEqual({ verb: "HoldPickedUnder", returnsReady: true, copiesAllowed: true });
  });
});

describe("the shadow cards and the treacheries", () => {
  lineSpec("301020:A:1", "a shadow card with no shadow effect deals 1 damage to the defender and another shadow card, twice in one attack and not a third time", (effects) => {
    const fight = fightEnemy((layout: Layout) => table(layout, effects), "301033", "301020", {});
    const before = fight.made.state.cards[fight.made.hero]?.damage ?? 0;
    const hurt = fight.run.state.cards[fight.made.hero]?.damage ?? 0;
    expect(hurt - before).toBeGreaterThanOrEqual(2);
    expect(fight.run.state.uses.filter((use) => use.effectId === "301020:forced:2")).toHaveLength(2);
  });

  it("301020:A:1 a shadow card with a shadow effect does not trigger it", () => {
    const fight = fightEnemy((layout: Layout) => table(layout, EFFECTS), "301032", "301020", {});
    expect(fight.run.state.uses.filter((use) => use.effectId === "301020:forced:2")).toHaveLength(0);
  });

  lineSpec("301031:A:1", "an ally card is paid for from the pool of one hero while Decrepit Hovel is in play, a hero of any sphere, and from any pools without it", (effects) => {
    const made = (hovel: boolean) => tableFromLayout(ID, { stage: "301035", heroes: ["300001", "300002"].map((code) => ({ code, seat: 0, resources: 2 })), hand: ["300009"], staging: hovel ? ["301031"] : [], phase: "Planning" } as Layout, { effects, extra: ["300001", "300002", "300009"] });
    const held = made(true);
    const card = idOf(held.state, "300009");
    const split = [{ heroId: idOf(held.state, "300001"), amount: 1 }, { heroId: idOf(held.state, "300002"), amount: 1 }];
    expect(distinctHeroesReason(held.state, card, split, held.ctx)).toBe(SINGLE_HERO_REASON);
    expect(distinctHeroesReason(held.state, card, [{ heroId: idOf(held.state, "300002"), amount: 2 }], held.ctx)).toBeNull();
    expect(distinctRule(held.state, card, held.ctx)).toEqual({ max: 1 });
    const free = made(false);
    expect(distinctHeroesReason(free.state, idOf(free.state, "300009"), split, free.ctx)).toBeNull();
  });

  lineSpec("301032:A:1", "each player discards the lowest printed cost ally, and it gains surge unless an ally of printed cost 2 or more was discarded", (effects) => {
    const reveal = (play: readonly string[]) => {
      const made = table({ play, deck: ["f0", "f3"] }, effects, ["300009", "300010"]);
      return revealedTop(made, "301032");
    };
    const costly = reveal(["300009", "300010"]);
    expect(cardOf(costly, "300009")?.zone, "the lowest cost ally goes").toBe("discard");
    expect(cardOf(costly, "300010")?.zone).toBe("play");
    expect(cardOf(costly, "f0")?.zone, "an ally of cost 2 went: no surge").toBe("encounterDeck");
    const cheap = reveal(["ally", "300009"]);
    expect(cardOf(cheap, "ally")?.zone).toBe("discard");
    expect(cardOf(cheap, "f0")?.zone, "only an ally of cost 1 went: surge").toBe("staging");
    expect(cardOf(reveal([]), "f0")?.zone, "no ally went: surge").toBe("staging");
  });

  lineSpec("301032:A:2", "an enemy that attacks from the staging area gets +2 Attack, one that is engaged gets +1", (effects) => {
    const engaged = fightEnemy((layout: Layout) => table(layout, effects), "301032", "f3", {}, { undefended: true });
    expect(engaged.made.state.cards[engaged.made.hero]?.damage).toBe(0);
    expect(engaged.run.state.cards[engaged.made.hero]?.damage, "f3 attacks for 1 and gets +1").toBe(2);
    const staged = table({ staging: ["301019"], stage: "301036", phase: "Refresh", deck: ["301032", "f0", "f0"] }, effects);
    const begun = resolveRecords(staged.state, staged.ctx, "301019", "forced", idOf(staged.state, "301019"), undefined, true);
    const attack = begun.state.pendingAttack;
    expect(attack?.fromStaging, "an attack from the staging area").toBe(true);
    expect(statOf(begun.state, staged.ctx.cards, "301019", "attack"), "the shadow card is dealt for the attack").toBeGreaterThanOrEqual(5);
  });

  lineSpec("301034:A:1", "the first player raises their threat by 4 or the topmost enemy of the discard pile engages them and attacks at once", (effects) => {
    const made = table({ phase: "Encounter", discard: ["300039", "301028", "301033"] }, effects);
    const frame = resolveRecords(made.state, made.ctx, "301034", "whenRevealed", undefined, (state) => (state.window?.kind === "choose" && state.window.options.includes("attack") ? "attack" : (state.window?.kind === "choose" ? (state.window.options[0] ?? "") : "")));
    const enemy = cardOf(frame.state, "301028");
    expect(enemy, "the topmost enemy of the pile").toMatchObject({ zone: "engaged", controller: 0 });
    expect(frame.state.pendingAttack).toMatchObject({ enemyId: enemy?.id });
    const none = table({ phase: "Encounter", discard: ["301033"] }, effects);
    const only = resolveRecords(none.state, none.ctx, "301034", "whenRevealed");
    expect(only.state.seats[0]?.threat, "no enemy in the pile: only the threat is offered").toBe(32);
  });

  lineSpec("301034:A:2", "as a shadow effect the enemy engages at once and its attack follows the attack in progress", (effects) => {
    const fight = fightEnemy((layout: Layout) => table(layout, effects), "301034", "300040", { discard: ["301028"] }, { tweak: (state) => updateCard(state, idOf(state, "dh2"), { exhausted: true }), pick: (state) => (state.window?.kind === "choose" && state.window.options.includes("attack") ? "attack" : (state.window?.kind === "choose" ? (state.window.options[0] ?? "") : "")) });
    const enemy = fight.run.state.cards[idOf(fight.run.state, "301028")];
    expect(enemy?.zone, "the discarded enemy is engaged with the player").toBe("engaged");
  });
});

describe("the quest cards", () => {
  lineSpec("301035:A:1", "with two players the first player searches for one enemy only, and the searched Recreant Rider attacks at once", (effects) => {
    // "Forced: When Recreant Rider enters the staging area, it makes an immediate attack against the first player." (300039:A:1): the Setup search adds the enemy to the staging area, so it enters it.
    const made = table({ seats: 2, side: "A", deck: ["300039", "f3", "f0"] }, effects);
    const frame = resolveRecords(made.state, made.ctx, "301035", "setup", idOf(made.state, "301035"), (state) => (state.window?.kind === "choose" ? (state.window.options.find((option) => state.cards[option]?.code === "300039") ?? state.window.options[0] ?? "") : ""));
    expect(cardOf(frame.state, "300039")?.zone).toBe("staging");
    // The Recreant Rider enters the staging area by the search, so its Forced effect (300039:A:1) attacks the first player at once; the shadow card it is dealt is the next card of the deck, so only one enemy was searched.
    expect(frame.state.pendingAttack, "the searched Recreant Rider attacks the first player in the Setup").toMatchObject({ enemyId: idOf(frame.state, "300039"), seat: frame.state.firstPlayer });
    expect(frame.state.cards[idOf(frame.state, "f3")]?.zone, "only one enemy is searched; the next card is its shadow card").not.toBe("staging");
  });

  lineSpec("301035:A:1", "with 3 or more players the second search finds another title though the first announced its enemy as added to the staging area", (effects) => {
    // The harness seats two players: the 3 or more players condition (min 3) is lowered to the two seated, so the record's own two searches both run.
    const threeOrMore = effects.map((effect) => (effect.id === "301035:setup:1" ? (JSON.parse(JSON.stringify(effect).replace('"min":3', '"min":2')) as Effect) : effect));
    const made = table({ seats: 2, side: "A", deck: ["f3", "f3", "f0"] }, threeOrMore);
    const frame = resolveRecords(made.state, made.ctx, "301035", "setup", idOf(made.state, "301035"), (state) => (state.window?.kind === "choose" ? (state.window.options[0] ?? "") : ""));
    const staged = ["f3", "f0"].map((code) => Object.values(frame.state.cards).filter((card) => card.code === code && card.zone === "staging").length);
    expect(staged, "two different enemies: one f3 and the f0, not both f3").toEqual([1, 1]);
  });

  lineSpec("301035:B:1", "enemies cannot be optionally engaged", (effects) => {
    const made = table({ phase: "Encounter", staging: [{ code: "f3" }] }, effects);
    expect(optionalEnemies(opened(made).state, made.ctx.cards), "no enemy may be engaged by choice").toEqual([]);
  });

  lineSpec("301036:B:1", "Response: at the end of the round the players may advance with 4 or more Clue objectives, and not with 3", (effects) => {
    // The round is passed from the refresh phase until the Response is offered or the next round begins.
    const offered = (clues: readonly ReturnType<typeof clue>[]): boolean => {
      const made = table({ stage: "301036", phase: "Refresh", claimed: clues }, effects);
      let run = opened(made, settle({ ...made.state, ...opening("Refresh") }, made.ctx, []));
      const round = run.state.round;
      for (let guard = 0; guard < 40 && run.state.round === round; guard += 1) {
        const intents = legalIntents(run.state, made.ctx);
        const id = idOf(run.state, "301036");
        if (intents.some((intent) => intent.type === "Trigger" && intent.cardId === id)) return true;
        const pass = intents.find((intent) => intent.type === "Pass" || intent.type === "DeclineAttack" || intent.type === "DeclineEngage" || intent.type === "DeclineTravel");
        if (!pass) return false;
        run = send(run, pass, made.ctx);
      }
      return false;
    };
    expect(offered([clue("301018"), clue("301019"), clue("301020", "dh2"), clue("301021", "dh2")]), "4 Clue objectives").toBe(true);
    expect(offered([clue("301018"), clue("301019"), clue("301020", "dh2")]), "3 Clue objectives").toBe(false);
  });
});
