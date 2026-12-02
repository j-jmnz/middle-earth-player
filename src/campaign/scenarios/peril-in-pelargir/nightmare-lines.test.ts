// Rules: rr.forced, rr.engagement-check, rr.optional-engagement, rr.travel, rr.attachment-cards, rr.then, rr.first-player, rr.cost, rr.lasting-effects (data/rules/entries.json).
// The lines of the Peril in Pelargir Nightmare deck that a card-spec row cannot show (nightmare.test.ts holds the rest): 901901:A:2, 901902:A:2, 901905:A:1, 901905:A:2, 901906:A:1, 901908:A:2, 901909:A:2.
// Each test builds its moment with the scene kit. The stand-in heroes have 2 Willpower, 2 Attack, 2 Defense and 6 hit points. The Scroll is put on a hero or an enemy with the layout's `claimed` and `attached`.
import { describe, expect, it } from "vitest";

import type { EngineStep } from "../../../rules/core/intents.ts";
import { expireModifiers, flagged, type GameEvent } from "../../../rules/core/state.ts";
import { spawn } from "../../../rules/core/zones.ts";
import { settle } from "../../../rules/engine/machine.ts";
import { syncConstants } from "../../../rules/interpret/constants.ts";
import { fireForced } from "../../../rules/windows/triggers.ts";
import type { PlayerIntent } from "../../../rules/engine/reduce.ts";
import { reduce } from "../../../rules/engine/reduce.ts";
import { modifiedStat } from "../../../rules/core/keywords.ts";
import { engagedCodes, finish, idOf, legalIntents, resolveRecords, send, start, tableFromLayout, type Layout } from "../../../../test/harness/scene-kit.ts";
import { SCENARIO, SCROLL } from "../../../../test/scenarios/peril-in-pelargir/scroll.ts";

const BANDIT = "05043";
const THUG = "05020";
const ON_HERO = [{ code: SCROLL, by: "dh1" }] as const;
const SETUP = "901901";

// The engagement checks of the encounter phase with every optional engagement declined.
function checked(layout: Layout): string[] {
  const table = tableFromLayout(SCENARIO, { phase: "Encounter", ...layout });
  const run = finish(send(start(table.state), { type: "DeclineEngage" }, table.ctx), table.ctx);
  return engagedCodes(run.state);
}

describe("901902 Cunning Informant", () => {
  it("901902:A:2 counts 10 more Threat in the engagement check of the hero's controller: a threat of 15 engages the Bandit (24) while the Scroll is on a hero", () => {
    expect(checked({ staging: [BANDIT, "901902"], claimed: ON_HERO, threat: [15, 15] })).toContain(BANDIT);
  });

  it("901902:A:2 counts nothing while the Scroll is on an enemy, and nothing without the Informant in play", () => {
    expect(checked({ staging: [BANDIT, "901902", THUG], attached: [{ code: SCROLL, to: THUG }], threat: [15, 15] })).not.toContain(BANDIT);
    expect(checked({ staging: [BANDIT], claimed: ON_HERO, threat: [15, 15] })).not.toContain(BANDIT);
  });

  it("901902:A:2 does not change the Threat itself: the players' threat stays 15 and the optional engagement takes any enemy", () => {
    const table = tableFromLayout(SCENARIO, { phase: "Encounter", staging: [BANDIT, "901902"], claimed: ON_HERO, threat: [15, 15] });
    expect(start(table.state).state.seats[0]?.threat).toBe(15);
    const run = finish(send(start(table.state), { type: "Engage", enemyId: idOf(table.state, BANDIT) }, table.ctx), table.ctx);
    expect(engagedCodes(run.state)).toContain(BANDIT);
  });
});

describe("901905 Dockside Street", () => {
  it("901905:A:1 holds for the enemies of the staging area only while Dockside Street is there: the active location gives them nothing", () => {
    const active = tableFromLayout(SCENARIO, { active: "901905", staging: [THUG] });
    expect(flagged(active.state, idOf(active.state, THUG), "cannotTakeDamage")).toBe(false);
    const staged = tableFromLayout(SCENARIO, { staging: ["901905", THUG], engaged: [{ code: BANDIT, seat: 0 }] });
    expect(flagged(staged.state, idOf(staged.state, THUG), "cannotTakeDamage")).toBe(true);
    // An engaged enemy is not in the staging area.
    expect(flagged(staged.state, idOf(staged.state, BANDIT), "cannotTakeDamage")).toBe(false);
  });

  const travelTo = (layout: Layout) => {
    const table = tableFromLayout(SCENARIO, { staging: ["901905"], phase: "Travel", ...layout });
    return { table, outcome: reduce(start(table.state).state, { type: "Travel", locationId: idOf(table.state, "901905") } as PlayerIntent, table.ctx) };
  };

  it("901905:A:2 the players travel here by exhausting the hero with the Scroll: the travel is made when he is ready", () => {
    const { table, outcome } = travelTo({ claimed: ON_HERO });
    expect(outcome.ok).toBe(true);
    expect(legalIntents(start(table.state).state, table.ctx).some((intent) => intent.type === "Travel")).toBe(true);
  });

  it("901905:A:2 the players cannot travel here when the hero with the Scroll is exhausted", () => {
    const { outcome } = travelTo({ claimed: ON_HERO, exhaustedCards: ["dh1"] });
    expect(outcome.ok).toBe(false);
  });

  it("901905:A:2 the players cannot travel here when the Scroll is on an enemy: no hero has it", () => {
    const { outcome } = travelTo({ staging: ["901905", THUG], attached: [{ code: SCROLL, to: THUG }] });
    expect(outcome.ok).toBe(false);
  });
});

describe("901906 Pelargir Alley", () => {
  it("901906:A:1 gets +3 Threat only while the Scroll is not on a hero: on a hero it keeps its printed 2", () => {
    const off = tableFromLayout(SCENARIO, { staging: ["901906"] });
    expect(modifiedStat(off.state, off.state.cards[idOf(off.state, "901906")]!, "threat", off.ctx.cards)).toBe(5);
    const on = tableFromLayout(SCENARIO, { staging: ["901906"], claimed: ON_HERO });
    expect(modifiedStat(on.state, on.state.cards[idOf(on.state, "901906")]!, "threat", on.ctx.cards)).toBe(2);
  });
});

describe("901901 Peril in Pelargir Nightmare", () => {
  // The end of the combat phase is announced to the Forced effects, as a step of the game does.
  const combatEnds = (layout: Layout) => {
    const table = tableFromLayout(SCENARIO, { phase: "Combat", nightmare: SETUP, ...layout });
    const steps: EngineStep[] = [];
    const event = { trigger: "endOfPhase", seat: null, phase: "Combat" } as GameEvent;
    return { table, state: settle(fireForced({ ...table.state, window: null }, event, table.ctx, steps), table.ctx, steps), steps };
  };

  it("901901:A:2 the first player chooses among the enemies tied for the highest Defense, and the Scroll goes to the one he names", () => {
    const { table, state } = combatEnds({ staging: [SCROLL, BANDIT, BANDIT] });
    expect(state.window?.kind).toBe("choose");
    const options = state.window?.kind === "choose" ? state.window.options : [];
    expect(options).toHaveLength(2);
    const second = options[1] ?? "";
    const done = finish({ state, steps: [] }, table.ctx, () => second).state;
    expect(done.cards[idOf(done, SCROLL)]?.host).toBe(second);
  });

  it("901901:A:2 stays in the staging area when no enemy is in play: nothing is chosen and nothing attaches", () => {
    const { state } = combatEnds({ staging: [SCROLL] });
    expect(state.window?.kind).not.toBe("choose");
    expect(state.cards[idOf(state, SCROLL)]?.zone).toBe("staging");
  });

  it("901901:A:2 reads only the Scroll in the staging area: one on a hero stays there at the end of the combat phase", () => {
    const { state } = combatEnds({ staging: [BANDIT], claimed: ON_HERO });
    expect(state.cards[idOf(state, SCROLL)]?.host).toBe(idOf(state, "dh1"));
  });

  it("901901:A:3 and A:4 place nothing at the beginning of the refresh phase when the Scroll is on a hero, and two progress tokens do not lose the game", () => {
    const table = tableFromLayout(SCENARIO, { phase: "Refresh", nightmare: SETUP, staging: [{ code: THUG, progress: 2 }], claimed: ON_HERO });
    const steps: EngineStep[] = [];
    const event = { trigger: "beginningOfPhase", seat: null, phase: "Refresh" } as GameEvent;
    const state = settle(fireForced({ ...table.state, window: null }, event, table.ctx, steps), table.ctx, steps);
    expect(state.cards[idOf(state, THUG)]?.progress).toBe(2);
    expect(state.lost).toBeFalsy();
  });
});

describe("901908 The Thieves' Ploy", () => {
  it("901908:A:2 adds no progress when the Scroll is on a hero and no enemy is engaged with its controller: it stays on the hero", () => {
    const table = tableFromLayout(SCENARIO, { staging: [THUG], claimed: ON_HERO, deck: ["f0"] });
    const done = resolveRecords(table.state, table.ctx, "901908", "whenRevealed").state;
    expect(done.cards[idOf(done, THUG)]?.progress).toBe(0);
    expect(done.cards[idOf(done, SCROLL)]?.host).toBe(idOf(done, "dh1"));
  });

  it("901908:A:2 does nothing while the Scroll is on an enemy", () => {
    const table = tableFromLayout(SCENARIO, { engaged: [{ code: THUG, seat: 0 }], attached: [{ code: SCROLL, to: THUG }], deck: ["f0"] });
    const done = resolveRecords(table.state, table.ctx, "901908", "whenRevealed").state;
    expect(done.cards[idOf(done, THUG)]?.progress).toBe(0);
  });
});

describe("901909 They're Getting Away!", () => {
  it("901909:A:2 the +2 Threat lasts until the end of the phase: a card that enters the staging area later in the phase gets it too, and it is gone in the next phase", () => {
    const table = tableFromLayout(SCENARIO, { phase: "Quest", staging: [THUG], attached: [{ code: SCROLL, to: THUG }], deck: ["f0"] });
    const done = finish(resolveRecords(table.state, table.ctx, "901909", "whenRevealed", undefined, () => "threat"), table.ctx, () => "threat").state;
    const late = spawn(done, BANDIT, { zone: "staging" });
    const synced = syncConstants(late.state, table.ctx);
    expect(modifiedStat(synced, synced.cards[late.id]!, "threat", table.ctx.cards)).toBe(5);
    const after = syncConstants(expireModifiers(synced, ["endOfPhase"]), table.ctx);
    expect(modifiedStat(after, after.cards[late.id]!, "threat", table.ctx.cards)).toBe(3);
  });
});
