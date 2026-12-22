// Rules: rr.response, rr.first-player, rr.ownership-and-control, rr.staging, rr.destroy, rr.step-3-4, alep.sharkey-deck (data/rules/entries.json); docs/scenarios/alep-standalone-scenarios/the-scouring-of-the-shire.md (Readings).
// The lines a card-spec row cannot express (spec.test.ts holds the rest): the Responses that need a combat or staging window (Frodo's defence, the first player's kill, the staging step), and the damage of Gang of Ruffians.
import { describe, expect, it } from "vitest";

import { settle } from "../../../rules/engine/machine.ts";
import { flagged } from "../../../rules/core/state.ts";
import { flaggedByClass } from "../../../rules/core/holder-classes.ts";
import { printedOf } from "../../../rules/core/printed.ts";
import { modifiedStat } from "../../../rules/core/modified-stat.ts";
import type { ScenarioState } from "../../../rules/core/state.ts";
import type { PlayerIntent } from "../../../rules/core/intents.ts";
import { finish, first, opening, legalIntents, legalTargets, resolveRecords, send, start, tableFromLayout, type Layout, type Run, type ScenePhase } from "../../../../test/harness/scene-kit.ts";

const table = (layout: Layout) => tableFromLayout("the-scouring-of-the-shire", layout);
const trigger = (run: Run, made: ReturnType<typeof table>, code: string): PlayerIntent | undefined => legalIntents(run.state, made.ctx).find((i) => i.type === "Trigger" && i.cardId === first(run.state, code)) as PlayerIntent | undefined;

// The encounter phase played to the first defense window, with the first Pass of each earlier window.
function toDefense(made: ReturnType<typeof table>): Run {
  let run = send(start(made.state), { type: "DeclineEngage" }, made.ctx);
  for (let guard = 0; guard < 40 && run.state.window?.kind !== "defense"; guard += 1) {
    const pass = legalIntents(run.state, made.ctx).find((i) => i.type === "Pass" || i.type === "DeclineAttack");
    if (!pass) break;
    run = send(run, pass as PlayerIntent, made.ctx);
  }
  return run;
}

describe("500006:A:1 and 500006:A:2 Frodo Baggins", () => {
  const frodo = (resources: number, seats: 1 | 2 = 1) => table({ phase: "Encounter", seats, sagaHero: { resources }, threat: [30, 30], engaged: [{ code: "500024", seat: 0 }], deck: ["filler", "f0"] } as Layout);

  it("500006:A:1 is controlled by the first player, and by the other player when the first player passes to him", () => {
    const made = table({ seats: 2, sagaHero: { resources: 0 } } as Layout);
    const id = first(made.state, "500006");
    const control = (firstPlayer: 0 | 1) => settle({ ...made.state, firstPlayer }, made.ctx, []).cards[id]?.controller;
    expect(control(0)).toBe(0);
    expect(control(1)).toBe(1);
  });

  it("500006:A:2 is offered after Frodo is declared as a defender, and 1 Fellowship resource lowers the threat by the attacker's Threat and keeps the attacker from taking damage", () => {
    const made = frodo(1);
    let run = toDefense(made);
    run = send(run, { type: "DeclareDefender", defenderId: first(run.state, "500006") }, made.ctx);
    const offered = trigger(run, made, "500006");
    expect(offered).toBeDefined();
    const used = send(run, { ...(offered as Extract<PlayerIntent, { type: "Trigger" }>), payments: [{ heroId: first(run.state, "500006"), amount: 1 }] }, made.ctx);
    // The Thieving Ruffian has Threat 2.
    expect(used.state.seats[0]?.threat).toBe(28);
    expect(used.state.cards[first(used.state, "500006")]?.resources).toBe(0);
    expect(flagged(used.state, first(used.state, "500024"), "cannotTakeDamage")).toBe(true);
  });

  it("500006:A:2 is not offered with no resource on Frodo", () => {
    const made = frodo(0);
    let run = toDefense(made);
    run = send(run, { type: "DeclareDefender", defenderId: first(run.state, "500006") }, made.ctx);
    expect(trigger(run, made, "500006")).toBeUndefined();
  });
});

describe("500026:A:1 Gang of Ruffians distributes its damage", () => {
  it("500026:A:1 is offered when its attack would deal damage, and the defending player puts the damage on the characters he chooses", () => {
    const made = table({ phase: "Encounter", play: ["ally"], engaged: [{ code: "500026", seat: 0 }], deck: ["filler", "f0"] } as Layout);
    let run = toDefense(made);
    run = send(run, { type: "DeclareDefender", defenderId: made.hero }, made.ctx);
    const offered = trigger(run, made, "500026");
    expect(offered).toBeDefined();
    run = send(run, offered as PlayerIntent, made.ctx);
    // The Attack of 8 less the Defense of 2: 6 damage, each point put on the second hero.
    for (let guard = 0; guard < 10 && run.state.window?.kind === "choose"; guard += 1) run = send(run, { type: "Choose", optionId: made.hero2 }, made.ctx);
    expect(run.state.cards[made.hero2]?.damage).toBe(6);
    expect(run.state.cards[made.hero]?.damage).toBe(0);
  });
});

describe("500017:A:2 Awake! Fire, Foes! Awake!", () => {
  // `holder` is the seat that holds the first player token; the enemy is engaged with seat 0 and seat 0 destroys it.
  const kill = (holder: 0 | 1) => {
    const made = table({ seats: 2, firstPlayer: holder, phase: "PlayerAttacks", staging: ["500017"], engaged: [{ code: "f3", damage: 100, seat: 0 }] } as Layout);
    const run = finish(send(start({ ...made.state, activeSeat: 0 }), { type: "DeclareAttackers", enemyId: first(made.state, "f3"), attackerIds: [made.hero] }, made.ctx), made.ctx);
    return { made, run };
  };

  it("500017:A:2 offers the Response after the first player destroys an enemy, and places 2 progress here", () => {
    const { made, run } = kill(0);
    const offered = trigger(run, made, "500017");
    expect(offered).toBeDefined();
    const used = finish(send(run, offered as PlayerIntent, made.ctx), made.ctx);
    expect(used.state.cards[first(used.state, "500017")]?.progress).toBe(2);
  });

  it("500017:A:2 is not offered when a player other than the first player destroys it", () => {
    const { made, run } = kill(1);
    expect(trigger(run, made, "500017")).toBeUndefined();
  });
});

describe("500022:A:2 Watch the East Road", () => {
  // The quest phase to the Response at the beginning of the staging step; `amount` is the number the first player chooses.
  const staging = (amount: "1" | "2") => {
    const made = table({ phase: "Quest", staging: ["500022"], deck: ["f0", "f0", "f0", "f0", "f0"] } as Layout);
    let run = send(start(made.state), { type: "Commit", cardIds: [made.hero] }, made.ctx);
    for (let guard = 0; guard < 4 && trigger(run, made, "500022") == null; guard += 1) run = send(run, { type: "Pass" }, made.ctx);
    const offered = trigger(run, made, "500022");
    expect(offered).toBeDefined();
    run = send(send(run, offered as PlayerIntent, made.ctx), { type: "Choose", optionId: amount }, made.ctx);
    const deck = (state: ScenarioState) => Object.values(state.cards).filter((card) => card.zone === "encounterDeck").length;
    return { progress: run.state.cards[first(run.state, "500022")]?.progress, revealed: deck(made.state) - deck(run.state) };
  };

  it("500022:A:2 places the chosen number of progress here and reveals as many encounter cards, besides the card of the staging step", () => {
    const one = staging("1");
    const two = staging("2");
    expect(one.progress).toBe(1);
    // Two progress fill the one-player quest (2 quest points): it is defeated and flips, so no progress lies on it any more.
    expect(two.progress).toBe(0);
    expect(two.revealed - one.revealed).toBe(1);
  });
});

describe("500010:A:1 Hidden Blade", () => {
  it("500010:A:1 makes Saruman attack the player at once, and an ally cannot be declared as the defender", () => {
    const made = table({ phase: "Quest", staging: ["500007"], play: ["ally"] } as Layout);
    const run = resolveRecords(made.state, made.ctx, "500010", "whenRevealed", undefined, undefined, false);
    expect(run.state.window).toMatchObject({ kind: "defense", enemyId: first(run.state, "500007") });
    const defenders = legalTargets(run.state, { type: "DeclareDefender" }, made.ctx);
    expect(defenders).toContain(made.hero);
    expect(defenders).not.toContain(first(run.state, "ally"));
    const hit = send(run, { type: "Undefended", heroId: made.hero }, made.ctx);
    expect(hit.state.cards[made.hero]?.damage).toBeGreaterThan(0);
  });
});

describe("500002:B:2 counts the progress that questing placed on the stage", () => {
  // The quest phase of stage 2B, played to its end with `commit` committed, (500002:B:3 is the stage, whose constant record marks the table to note the progress questing places).
  const quested = (commit: readonly string[], engaged: number) => {
    const made = table({ stage: "500002", phase: "Quest", threat: [30, 30], play: ["ally", "ally", "ally", "ally"], engaged: Array.from({ length: engaged }, () => ({ code: "500023", seat: 0 })), deck: ["f0", "f0", "f0"] } as Layout);
    let run = send(start(made.state), { type: "Commit", cardIds: commit.map((code) => first(made.state, code)).concat(commit.includes("ally") ? idsOfCode(made.state, "ally") : []) }, made.ctx);
    for (let guard = 0; guard < 12 && run.state.window?.kind !== "choose" && run.state.phase === "Quest"; guard += 1) run = send(run, { type: "Pass" }, made.ctx);
    return { made, run };
  };
  const idsOfCode = (state: ScenarioState, code: string): string[] => Object.values(state.cards).filter((card) => card.code === code && card.zone === "play").map((card) => card.id).slice(1);

  it("500002:B:2 raises no threat when questing placed progress, and offers no discard for 3 progress or fewer", () => {
    const { run } = quested(["dh1"], 2);
    expect(run.state.seats[0]?.threat).toBe(30);
    expect(run.state.window?.kind).not.toBe("choose");
  });

  it("500002:B:2 lets a player engaged with 2 Shirriff enemies discard 1 of them when more than 3 progress was placed", () => {
    const { made, run } = quested(["dh1", "dh2", "ally"], 2);
    expect(run.state.window?.kind).toBe("choose");
    let done = send(run, { type: "Choose", optionId: "discard" }, made.ctx);
    for (let guard = 0; guard < 4 && (done.state.window?.kind === "choose" || done.state.window?.kind === "chooseEnemy"); guard += 1) {
      done = send(done, done.state.window.kind === "chooseEnemy" ? { type: "ChooseEnemy", enemyId: done.state.window.options[0] ?? "" } : { type: "Choose", optionId: done.state.window.options[0] ?? "" }, made.ctx);
    }
    expect(Object.values(done.state.cards).filter((card) => card.code === "500023" && card.zone === "encounterDiscard")).toHaveLength(1);
    expect(done.state.seats[0]?.threat).toBe(30);
  });
});

describe("what lasts until the end of the round ends with the round", () => {
  // Passes every window of the table, answering a choice with its first option, until the next round begins.
  const nextRound = (made: ReturnType<typeof table>, from: Run): Run => {
    // A table an effect left between windows opens the window of its phase again.
    let run = from.state.mode === "stopped" && !from.state.window ? { ...from, state: { ...from.state, ...opening(from.state.phase as ScenePhase) } } : from;
    for (let guard = 0; guard < 200 && run.state.round === from.state.round; guard += 1) {
      const window = run.state.window;
      const intent: PlayerIntent | undefined = window?.kind === "choose" ? { type: "Choose", optionId: window.options[0] ?? "" } : window?.kind === "chooseEnemy" ? { type: "ChooseEnemy", enemyId: window.options[0] ?? "" } : (legalIntents(run.state, made.ctx).find((i) => ["Pass", "DeclineAttack", "DeclineEngage", "DeclineTravel", "Keep", "Undefended"].includes(i.type)) as PlayerIntent | undefined);
      if (!intent) break;
      run = send(run, intent.type === "Undefended" ? { type: "Undefended", heroId: made.hero } : intent, made.ctx);
    }
    return run;
  };
  const stat = (run: Run, made: ReturnType<typeof table>, code: string, name: "threat" | "attack") => modifiedStat(run.state, run.state.cards[first(run.state, code)]!, name, made.ctx.cards);

  it("500011:A:1 characters cannot be healed until the end of the round, then they can", () => {
    const made = table({ exhaustedCards: ["dh1"], play: ["ally"] });
    const run = resolveRecords(made.state, made.ctx, "500011", "whenRevealed");
    const healed = (at: Run) => flaggedByClass(at.state, at.state.cards[first(at.state, "ally")]!, printedOf(made.ctx.cards, "ally"), "cannotBeHealed");
    expect(healed(run)).toBe(true);
    expect(healed(nextRound(made, run))).toBe(false);
  });

  it("500033:A:2 gives each location +1 Threat until the end of the round, and the Threat is printed again after it", () => {
    const made = table({ deck: ["f0", "place", "f0"] });
    const run = resolveRecords(made.state, made.ctx, "500033", "whenRevealed");
    // The stand-in location has a Threat of 2.
    expect(stat(run, made, "place", "threat")).toBe(3);
    expect(stat(nextRound(made, run), made, "place", "threat")).toBe(2);
  });

  it("500036:A:1 gives each enemy +1 Attack until the end of the round, and the Attack is printed again after it", () => {
    const made = table({ staging: ["f3"], deck: ["f0", "500024", "f0"] });
    const run = resolveRecords(made.state, made.ctx, "500036", "whenRevealed");
    // The stand-in enemy has an Attack of 1.
    expect(stat(run, made, "f3", "attack")).toBe(2);
    expect(stat(nextRound(made, run), made, "f3", "attack")).toBe(1);
  });

  it("500006:A:2 keeps the attacker from taking damage until the end of the round, then it takes damage again", () => {
    const made = table({ phase: "Encounter", sagaHero: { resources: 1 }, threat: [30, 30], engaged: [{ code: "500024", seat: 0 }], deck: ["filler", "f0"] } as Layout);
    let run = toDefense(made);
    run = send(run, { type: "DeclareDefender", defenderId: first(run.state, "500006") }, made.ctx);
    run = send(run, { ...(trigger(run, made, "500006") as Extract<PlayerIntent, { type: "Trigger" }>), payments: [{ heroId: first(run.state, "500006"), amount: 1 }] }, made.ctx);
    const enemy = first(run.state, "500024");
    expect(flagged(run.state, enemy, "cannotTakeDamage")).toBe(true);
    expect(flagged(nextRound(made, run).state, enemy, "cannotTakeDamage")).toBe(false);
  });
});

describe("500004:A:1 counts the encounter side quests in play for X", () => {
  const stagedEnemies = (state: ScenarioState): number => Object.values(state.cards).filter((card) => card.zone === "staging" && ["500024", "500025"].includes(card.code)).length;

  it("500004:A:1 does not count a Roused Hobbits (an attachment on side B) as an encounter side quest", () => {
    const made = table({ stage: "500004", staging: ["500016", "500023"], attached: [{ code: "500017", to: "dh1", encounter: true }], victory: ["500026"], deck: ["500024", "f0", "f0"], discard: ["500025"] } as Layout);
    const hobbits = first(made.state, "500017");
    const turned = { ...made.state, cards: { ...made.state.cards, [hobbits]: { ...made.state.cards[hobbits]!, face: "B" as const } } };
    expect(printedOf(made.ctx.cards, "500017").type).toBe("encounter-side-quest");
    // One side quest in play (Rouse the Cottons) and the attached Roused Hobbits: X is 1, so one enemy is discarded and added to the staging area.
    expect(stagedEnemies(resolveRecords(turned, made.ctx, "500004", "whenRevealed").state)).toBe(1);
  });
});

describe("500015:A:1 follows the quest points of The Very Last Stroke after an elimination", () => {
  it("500015:A:1 holds the bar while the stage has fewer progress than 6 for each player still in the game", () => {
    const made = table({ seats: 2, stage: "500005", progress: 6, staging: ["500015"] } as Layout);
    const barred = (state: ScenarioState): boolean => flagged(settle(state, made.ctx, []), first(state, "500015"), "cannotBeCurrentQuest");
    // Two players in the game: 12 quest points, 6 progress: the bar holds.
    expect(barred(made.state)).toBe(true);
    // One player eliminated: 6 quest points, 6 progress: the stage has none left, so the bar is lifted.
    const [one, two] = made.state.seats;
    const out = { ...made.state, seats: [one!, { ...two!, eliminated: true }] as const };
    expect(barred(out)).toBe(false);
  });
});
