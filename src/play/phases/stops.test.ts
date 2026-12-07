// Rules: rr.action-windows, rr.framework-steps, rr.response (data/rules/entries.json). The table passes a step window for
// the player only where the player's own settings say so, never a pick, the commit or planning; it asks again where Undo
// went back; and the run to the next pause ends at the next stop. Over whole starter games, the default stops save most passes.
import { describe, expect, it } from "vitest";

import { nextEnemyGroup } from "../../rules/combat/combat.ts";
import { EFFECTS } from "../../effects/index.ts";
import { expectOk } from "../../rules/core/test-fixture.ts";
import { legalIntents, reduce, startScenario, type LegalIntent, type ScenarioState } from "../../rules/engine/reduce.ts";
import { nextIntent } from "../../../test/harness/auto-player.ts";
import { RING_BEARER, starterStart, starterWorld } from "../../../test/scenarios/a-shadow-of-the-past/game.ts";

import { windowSheet } from "../choice/bar-sheets.ts";
import { pointTitle, windowPoint } from "./rail.ts";
import { turnReference } from "./reference.ts";
import type { SheetNames } from "../choice/sheet-types.ts";
import { twoHanded } from "../store/seat-fixture.ts";
import { sheetFor } from "../choice/sheets.ts";
import { createTableStore } from "../store/store.ts";
import { syncConstants } from "../../rules/interpret/constants.ts";
import { DOORS, loadSouthWorld, southTable } from "../../../test/scenarios/the-ring-goes-south/scene.ts";
import { followAnswers, isFreeResponse, nextSeatHere, noEnemyEngaged, nextStopPoint, nextStopTitle, passableWindow, stopDecision, tableAnswer, usableIds, windowKey } from "./stops.ts";
import { starterBase } from "../../../test/scenarios/a-shadow-of-the-past/starter-scene.ts";
import { begin, buildTable, idsOf, send } from "../../../test/harness/scene.ts";
import { DEFAULT_SETTINGS, parseSettings, STOP_POINTS, toggleAlways, toggleStop } from "../../ui/table-settings.ts";

const names: SheetNames = { card: (id) => id, line: () => null };

describe("table settings", () => {
  it("parses what is stored, defaulting anything missing or of the wrong type", () => {
    expect(parseSettings(null)).toEqual(DEFAULT_SETTINGS);
    expect(parseSettings({ stopsOn: true, stops: ["3.3", "nonsense"], largeCards: "yes", guideSeen: { "3.3": 2, x: "1" } })).toEqual({
      ...DEFAULT_SETTINGS,
      stopsOn: true,
      stops: ["3.3"],
      guideSeen: { "3.3": 2 },
    });
    expect(DEFAULT_SETTINGS.stops).toEqual(["3.3", "shadow"]);
  });

  it("stores the animation speed: Normal by default, Quick when chosen, anything else back to Normal", () => {
    expect(DEFAULT_SETTINGS.animationSpeed).toBe("normal");
    expect(parseSettings({ animationSpeed: "quick" }).animationSpeed).toBe("quick");
    expect(parseSettings({ animationSpeed: "slow" }).animationSpeed).toBe("slow");
    expect(parseSettings({ animationSpeed: "fast" }).animationSpeed).toBe("normal");
    expect(parseSettings({ animationSpeed: 2 }).animationSpeed).toBe("normal");
  });

  it("stores the combat spotlight switch: on by default, off when chosen, anything else back to on", () => {
    expect(DEFAULT_SETTINGS.spotlight).toBe(true);
    expect(parseSettings({ spotlight: false }).spotlight).toBe(false);
    expect(parseSettings({ spotlight: "no" }).spotlight).toBe(true);
    expect(parseSettings(null).spotlight).toBe(true);
  });

  it("keeps stops in round order, and toggles a Response to Always and back", () => {
    expect(toggleStop(["shadow"], "3.3")).toEqual(["3.3", "shadow"]);
    expect(toggleStop(["3.3", "shadow"], "3.3")).toEqual(["shadow"]);
    expect(toggleAlways([], "141004:response:1")).toEqual(["141004:response:1"]);
    expect(toggleAlways(["141004:response:1"], "141004:response:1")).toEqual([]);
    expect(STOP_POINTS.every((point) => pointTitle(point) != null)).toBe(true);
  });
});

describe("free Responses", () => {
  it("are those with no cost and nothing to choose", () => {
    const byId = (id: string) => EFFECTS.find((effect) => effect.id === id);
    // Sam Gamgee readies and gains stats; Pippin draws; Glóin gains resources for damage.
    expect(isFreeResponse(byId("141002:response:1"))).toBe(true);
    expect(isFreeResponse(byId("141004:response:1"))).toBe(true);
    expect(isFreeResponse(byId("01003:response:1"))).toBe(true);
    // Théodred picks a hero and Merry a character: the one question is a target, which the engine then asks. Aragorn pays a resource.
    expect(isFreeResponse(byId("01002:response:1"))).toBe(true);
    expect(isFreeResponse(byId("141003:response:1"))).toBe(true);
    expect(isFreeResponse(byId("01001:response:1"))).toBe(false);
    // A Pick that searches a pile, plays a card or waits on a condition is more than a target.
    expect(isFreeResponse(byId("12115:response:1"))).toBe(false);
  });

  it("with a target are used for the player, and the engine then asks which hero (Théodred, Always)", async () => {
    const base = await starterBase();
    const tab = buildTable(base, { ring: "none", start: "quest", heroes: [{ code: "01001", seat: 0 }, { code: "01002", seat: 0 }] });
    const committed = send(begin(tab.state), { type: "Commit", cardIds: [idsOf(tab, "01001"), idsOf(tab, "01002")] }, tab.ctx);
    const legal = legalIntents(committed.state, tab.ctx);
    const sheet = sheetFor(committed.state, tab.ctx, legal, names);
    if (sheet?.kind !== "trigger") throw new Error("expected the Response window");
    const always = { ...DEFAULT_SETTINGS, alwaysUse: ["01002:response:1"] };
    const answer = tableAnswer(committed.state, sheet, legal, tab.ctx, always, false, false, new Set());
    expect(answer).toEqual({ type: "Trigger", cardId: idsOf(tab, "01002"), effectId: "01002:response:1" });
    // Not set to Always, or Undo came back to it: the table asks.
    expect(tableAnswer(committed.state, sheet, legal, tab.ctx, DEFAULT_SETTINGS, false, false, new Set())).toBeNull();
    expect(tableAnswer(committed.state, sheet, legal, tab.ctx, always, false, true, new Set())).toBeNull();
    // After the Trigger the window asks which hero; nothing in it is answered for the player.
    if (!answer) throw new Error("no answer");
    const after = send(committed, answer, tab.ctx);
    expect(after.state.window?.kind).toBe("choose");
    const next = legalIntents(after.state, tab.ctx);
    const asks = sheetFor(after.state, tab.ctx, next, names);
    if (!asks) throw new Error("expected a sheet");
    expect(next.every((intent) => intent.type === "Choose")).toBe(true);
    expect(tableAnswer(after.state, asks, next, tab.ctx, always, true, false, new Set())).toBeNull();
  });
});

// A scene in the middle of the encounter phase with an Action ally in play, passed to the step window at `point`.
async function atPoint(point: string, engaged: boolean, staging: readonly string[] = []) {
  const base = await starterBase();
  const tab = buildTable(base, { start: "encounter", ring: "none", heroes: [{ code: "01001", seat: 0 }], allies: [{ code: "01014", seat: 0 }], ...(engaged ? { engaged: [{ code: "141039", seat: 0 }] } : {}), ...(staging.length > 0 ? { staging } : {}) });
  let run = begin(tab.state);
  for (let guard = 0; guard < 8 && windowPoint(run.state)?.id !== point; guard += 1) run = send(run, { type: guard === 0 ? "DeclineEngage" : "Pass" }, tab.ctx);
  const legal = legalIntents(run.state, tab.ctx);
  const sheet = sheetFor(run.state, tab.ctx, legal, names) ?? windowSheet(run.state, tab.ctx, legal, names);
  const seen = new Set(usableIds(sheet));
  return { game: run.state, ctx: tab.ctx, legal, sheet, seen };
}

describe("the combat windows with no enemy engaged", () => {
  const settings = (over: Partial<typeof DEFAULT_SETTINGS>) => ({ ...DEFAULT_SETTINGS, ...over });

  it.each(["5.3", "6.2"])("passes %s with Stops on or off once its cards were seen, unless Undo came back or the player made it a stop", async (point) => {
    const { game, sheet, legal, seen, ctx } = await atPoint(point, false);
    expect(usableIds(sheet).length).toBeGreaterThan(0);
    const decide = (over: Partial<typeof DEFAULT_SETTINGS>, held: boolean, known: ReadonlySet<string>, running = false) => stopDecision({ game, sheet, legal, settings: settings(over), running, held, seen: known });
    expect(decide({ stopsOn: false }, false, seen)).toBe("pass");
    expect(decide({ stopsOn: true, stops: ["3.3"] }, false, seen)).toBe("pass");
    // A stop the player made holds only while Stops are on.
    expect(decide({ stopsOn: true, stops: [point] }, false, seen)).toBe("ask");
    expect(decide({ stopsOn: false, stops: [point] }, false, seen)).toBe("pass");
    // Undo came back here, or a usable card is new since the player was asked: ask.
    expect(decide({ stopsOn: false }, true, seen)).toBe("ask");
    expect(decide({ stopsOn: false }, false, new Set())).toBe("ask");
    // The answer is an ordinary Pass.
    expect(tableAnswer(game, sheet, legal, ctx, settings({ stopsOn: false }), false, false, seen)).toEqual({ type: "Pass" });
  });

  it.each(["5.3", "6.2"])("still asks at %s with Stops off when an enemy is engaged", async (point) => {
    const { game, sheet, legal, seen } = await atPoint(point, true);
    expect(stopDecision({ game, sheet, legal, settings: { ...DEFAULT_SETTINGS, stopsOn: false }, running: false, held: false, seen })).toBe("ask");
  });
});

describe("the combat windows with an enemy in the staging area", () => {
  const off = { ...DEFAULT_SETTINGS, stopsOn: false };

  it("counts a staging enemy engaged with every player (the Watcher attacks from staging) as an enemy that will attack", async () => {
    const made = southTable(await loadSouthWorld(), { stage: "142023", seats: 2, captive: true, active: DOORS, phase: "Combat" });
    const state = syncConstants(made.state, made.ctx);
    expect(Object.values(state.cards).some((card) => card.zone === "engaged")).toBe(false);
    expect(nextEnemyGroup(state)).not.toBeNull();
    expect(noEnemyEngaged(state)).toBe(false);
  });

  it.each(["5.3", "6.2"])("passes %s when the only staging enemy is an ordinary one, and noEnemyEngaged reads true", async (point) => {
    const { game, sheet, legal, seen } = await atPoint(point, false, ["141039"]);
    expect(noEnemyEngaged(game)).toBe(true);
    expect(stopDecision({ game, sheet, legal, settings: off, running: false, held: false, seen })).toBe("pass");
  });
});

describe("stops over whole games", () => {
  it("passes only step windows that are not stops, asks at every other moment, and saves most passes", async () => {
    const deckId = "wisdom-and-wizardry";
    const { ctx } = await starterWorld(deckId);
    const settings = { ...DEFAULT_SETTINGS, stopsOn: true };
    let windows = 0;
    let passedForPlayer = 0;
    let titled = "";
    for (const seed of [1, 2, 4]) {
      let state: ScenarioState = expectOk(reduce(startScenario(starterStart(deckId, seed), ctx), { type: "Keep" }, ctx)).state;
      const memory = new Set<string>();
      const seen = new Set<string>();
      for (let turn = 0; turn < 3000 && !state.lost && !(state.stageCleared && state.window == null); turn += 1) {
        const legal = legalIntents(state, ctx);
        const sheet = sheetFor(state, ctx, legal, names) ?? windowSheet(state, ctx, legal, names);
        const decision = stopDecision({ game: state, sheet, legal, settings, running: false, held: false, seen });
        if (decision === "pass") {
          // Only a step window the player has not set as a stop, and never planning, the commit or a pick.
          expect(passableWindow(state, sheet, legal)).toBe(true);
          expect(settings.stops).not.toContain(windowPoint(state)?.id);
          passedForPlayer += 1;
          state = expectOk(reduce(state, { type: "Pass" }, ctx)).state;
          continue;
        }
        if (passableWindow(state, sheet, legal)) {
          windows += 1;
          titled = nextStopTitle(state, settings, pointTitle);
          if (sheet.kind === "window") for (const id of [...sheet.plays, ...sheet.triggers.map((item) => item.cardId)]) seen.add(id);
        }
        state = expectOk(reduce(state, nextIntent(state, ctx, { scout: "", prefer: "141035", protect: RING_BEARER, play: true, act: true }, memory), ctx)).state;
      }
    }
    expect(passedForPlayer).toBeGreaterThan(windows);
    expect(["before the quest resolves", "before the shadow card turns", "planning"]).toContain(titled);
  }, 120_000);

  it("asks where Undo went back, and runs to the next stop on request", async () => {
    const { ctx } = await starterWorld("wisdom-and-wizardry");
    let state: ScenarioState = expectOk(reduce(startScenario(starterStart("wisdom-and-wizardry", 1), ctx), { type: "Keep" }, ctx)).state;
    const memory = new Set<string>();
    const settings = { ...DEFAULT_SETTINGS, stopsOn: false };
    for (let turn = 0; turn < 3000 && !state.lost; turn += 1) {
      const legal = legalIntents(state, ctx);
      const sheet = sheetFor(state, ctx, legal, names) ?? windowSheet(state, ctx, legal, names);
      if (passableWindow(state, sheet, legal) && !settings.stops.includes(windowPoint(state)?.id ?? "")) {
        // Stops off: the table asks; a run to the next stop passes; Undo's window asks even while running.
        expect(stopDecision({ game: state, sheet, legal, settings, running: false, held: false, seen: new Set() })).toBe("ask");
        expect(stopDecision({ game: state, sheet, legal, settings, running: true, held: false, seen: new Set() })).toBe("pass");
        expect(stopDecision({ game: state, sheet, legal, settings, running: true, held: true, seen: new Set() })).toBe("ask");
        return;
      }
      state = expectOk(reduce(state, nextIntent(state, ctx, { scout: "", prefer: "141035", protect: RING_BEARER, play: true, act: true }, memory), ctx)).state;
    }
    throw new Error("no passable window was reached");
  }, 120_000);
});

describe("the turn reference", () => {
  it("lays out the round with the current step marked and every stop under its step", async () => {
    const { ctx } = await starterWorld("wisdom-and-wizardry");
    const state: ScenarioState = expectOk(reduce(startScenario(starterStart("wisdom-and-wizardry", 1), ctx), { type: "Keep" }, ctx)).state;
    const phases = turnReference(state, () => null);
    expect(phases.map((phase) => phase.phase)).toEqual(["Beginning", "Resource", "Planning", "Quest", "Travel", "Encounter", "Combat", "Refresh"]);
    const windows = phases.flatMap((phase) => phase.steps.flatMap((step) => step.windows.map((window) => window.id)));
    expect([...windows].sort()).toEqual([...STOP_POINTS].sort());
    expect(phases.flatMap((phase) => phase.steps).filter((step) => step.current)).toHaveLength(1);
  });
});

describe("the table's answers after a send", () => {
  it("passes the other seat's step window in the same send, so the table never draws it (two-handed)", () => {
    const { state, ctx } = twoHanded();
    const game: ScenarioState = { ...state, phase: "Resource", mode: "resourceActions", window: { kind: "pass" }, activeSeat: 0, passed: [] };
    const store = createTableStore({ ctx, game });
    const sheetOf = (at: ScenarioState, legal: readonly LegalIntent[]) => sheetFor(at, ctx, legal, names) ?? windowSheet(at, ctx, legal, names);
    const settings = { stopsOn: true, stops: [], alwaysUse: [] };
    const seen = new Set<string>();
    expect(store.getState().dispatch({ type: "Pass" })).toBe(true);
    expect(store.getState().game.activeSeat).toBe(1);
    // One window was passed, and the count says so (pause-trail.ts).
    expect(followAnswers(store, ctx, sheetOf, settings, false, seen)).toHaveLength(1);
    // Seat 1's resource window was passed for it, and planning, which always asks, is seat 0's.
    expect(store.getState().game.mode).toBe("planning");
    expect(store.getState().game.activeSeat).toBe(0);
    // Planning asks: nothing more is sent.
    const at = store.getState().game;
    expect(followAnswers(store, ctx, sheetOf, settings, false, seen)).toEqual([]);
    expect(store.getState().game).toBe(at);
  });

  it("sends nothing while stops are off", () => {
    const { state, ctx } = twoHanded();
    const game: ScenarioState = { ...state, phase: "Resource", mode: "resourceActions", window: { kind: "pass" }, activeSeat: 0, passed: [] };
    const store = createTableStore({ ctx, game });
    const sheetOf = (at: ScenarioState, legal: readonly LegalIntent[]) => sheetFor(at, ctx, legal, names) ?? windowSheet(at, ctx, legal, names);
    store.getState().dispatch({ type: "Pass" });
    const at = store.getState().game;
    followAnswers(store, ctx, sheetOf, { stopsOn: false, stops: [], alwaysUse: [] }, false, new Set());
    expect(store.getState().game).toBe(at);
  });
});

describe("the seat a run ends at", () => {
  it("is the next seat that has not passed a window the player made a pause, and no seat anywhere else", () => {
    const { state } = twoHanded();
    const game: ScenarioState = { ...state, phase: "Resource", mode: "resourceActions", window: { kind: "pass" }, activeSeat: 0, passed: [] };
    const here = windowPoint(game)?.id ?? "";
    expect(here).not.toBe("");
    const pause = { stopsOn: true, stops: [here], alwaysUse: [] };
    expect(nextSeatHere(game, pause)).toBe(1);
    // The other seat passed already: the run goes on to the next pause.
    expect(nextSeatHere({ ...game, passed: [1] }, pause)).toBeNull();
    // Seat 1 is asked last: no seat is left after it.
    expect(nextSeatHere({ ...game, activeSeat: 1, passed: [0] }, pause)).toBeNull();
    // Not a pause, or Pauses off: the table passes the other seat's window in the same run.
    expect(nextSeatHere(game, { ...pause, stops: [] })).toBeNull();
    expect(nextSeatHere(game, { ...pause, stopsOn: false })).toBeNull();
  });
});

describe("the next pause", () => {
  // The game at a step's action window, with no attack open.
  const at = (state: ScenarioState, point: string): ScenarioState => ({ ...state, window: { kind: "frameAction" }, stepWindows: [`${state.round}:${point}`], pendingAttack: null, pendingStrike: null }) as unknown as ScenarioState;

  it("is the player's next stop in round order, the next round's first window, or planning", () => {
    const { state } = twoHanded();
    const key = { stopsOn: true, stops: ["3.3", "shadow"], alwaysUse: [] };
    expect(windowPoint(at(state, "3.3"))?.id).toBe("3.3");
    expect(nextStopPoint(at(state, "3.3"), key)).toBe("shadow");
    expect(nextStopPoint(at(state, "strike"), key)).toBeNull();
    expect(nextStopPoint(at(state, "5.2"), { ...key, stops: ["resourceActions", "3.3"] })).toBe("resourceActions");
    expect(nextStopTitle(at(state, "3.3"), key, pointTitle)).toBe("before the shadow card turns");
  });

  it("takes a later step of the same attack first, then an earlier step only while another attack is to come", () => {
    const { state } = twoHanded();
    const earlier = { stopsOn: true, stops: ["defense", "7.4"], alwaysUse: [] };
    const combat = { ...at(state, "shadow"), phase: "Combat" } as ScenarioState;
    expect(nextStopPoint(combat, { ...earlier, stops: ["defense", "damage", "7.4"] })).toBe("damage");
    // An enemy is engaged and has not attacked: its attack brings the defender's window again.
    expect(noEnemyEngaged(state)).toBe(false);
    expect(nextStopPoint(combat, earlier)).toBe("defense");
    // Every engaged enemy has attacked: the run goes on to the later windows.
    const done = { ...combat, resolvedAttacks: state.seats.flatMap((seat) => seat?.engaged ?? []) };
    expect(nextStopPoint(done, earlier)).toBe("7.4");
  });

  it("counts the attack being made as made: the other seat's enemy brings the steps again, the last attack does not", () => {
    const { state } = twoHanded();
    const earlier = { stopsOn: true, stops: ["defense", "7.4"], alwaysUse: [] };
    // Seat 1 has the fixture's enemy; a twin of it is engaged with seat 0 and attacks now.
    const wolf = state.seats[1]!.engaged[0]!;
    const twin = `${wolf}-twin`;
    const both = { ...state, cards: { ...state.cards, [twin]: { ...state.cards[wolf], id: twin, seat: 0 } }, seats: state.seats.map((seat, index) => (index === 0 ? { ...seat, engaged: [twin] } : seat)) } as unknown as ScenarioState;
    const attacking = (resolved: readonly string[]): ScenarioState => ({ ...at(both, "shadow"), phase: "Combat", pendingAttack: { enemyId: twin, seat: 0 }, resolvedAttacks: resolved }) as unknown as ScenarioState;
    // Seat 1's enemy has not attacked: the defender's window comes again.
    expect(nextStopPoint(attacking([]), earlier)).toBe("defense");
    // The enemy attacking now is the last one: its own attack is not counted as one to come.
    expect(nextStopPoint(attacking([wolf]), earlier)).toBe("7.4");
    // An attack an effect makes outside the combat phase is followed by no other.
    expect(nextStopPoint({ ...attacking([]), phase: "Quest" }, earlier)).toBe("7.4");
  });

  it("names a window the same for each seat that passes it", () => {
    const { state } = twoHanded();
    expect(windowKey({ ...at(state, "3.3"), activeSeat: 0 })).toBe(windowKey({ ...at(state, "3.3"), activeSeat: 1 }));
    expect(windowKey(at(state, "3.3"))).not.toBe(windowKey(at(state, "3.4")));
  });
});
