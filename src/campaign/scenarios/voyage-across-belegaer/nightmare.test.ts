// Rules: dcce.heading, dcce.sailing-tests, dcce.ship-objectives, dcce.ship-enemies, rr.search, rr.forced, rr.after, rr.travel, rr.cost, rr.effects, rr.modifiers, rr.shadow-effects, rr.cancel, rr.quest-advancement, faq.additional-attacks, faq.enemy-attacks-outside-combat (data/rules/entries.json).
import { beforeAll, describe, expect } from "vitest";

import type { Effect } from "../../../catalog/boundary.ts";
import { stageOf } from "../../../catalog/scenario-data.ts";
import { EFFECTS } from "../../../effects/index.ts";
import { modifiedStat } from "../../../rules/core/keywords.ts";
import { definePrinted } from "../../../rules/core/printed.ts";
import { flagged, type ScenarioState } from "../../../rules/core/state.ts";
import { moveCard, spawn } from "../../../rules/core/zones.ts";
import { legalTargets } from "../../../rules/engine/reduce.ts";
import { settle } from "../../../rules/engine/machine.ts";
import { runInstruction } from "../../../rules/interpret/interpret.ts";
import { syncConstants } from "../../../rules/interpret/constants.ts";
import type { EngineStep } from "../../../rules/core/intents.ts";
import { pushCardEffects } from "../../../rules/interpret/effect-frames.ts";
import { fireForced } from "../../../rules/windows/triggers.ts";
import { loadPrinted } from "../../../../test/harness/catalog.ts";
import { lineSpec } from "../../../../test/harness/line-spec.ts";
import { first, send, start, type Run } from "../../../../test/harness/scene-kit.ts";
import { CORSAIR_WARSHIP, SHIPS, loadVoyageWorld, resolveReveal, voyageFight, voyageTable, type VoyageLayout, type VoyageWorld } from "../../../../test/scenarios/voyage-across-belegaer/scene.ts";

// The Voyage Across Belegaer Nightmare deck (9046): a test for each record whose behaviour needs a game moment, each title starting with its line id. `lineSpec` runs the check on every record and again without the records of the line, which must fail it.
// The table is the scenario's (test/scenarios/voyage-across-belegaer/scene.ts) with the Nightmare cards loaded beside it.
const STAGE_2 = "904602";
const LOST = "904603";
const BRASH = "904604";
const PURSUER = "904605";
const WATERS = "904606";
const SHATTERED = "904607";
const WAVE = "904608";
const DREAMS = "904609";
const SQUALL = "904610";
const NIGHTMARE_CODES = [STAGE_2, LOST, BRASH, PURSUER, WATERS, SHATTERED, WAVE, DREAMS, SQUALL];

let world: VoyageWorld;
beforeAll(async () => {
  world = await loadVoyageWorld();
  for (const [code, card] of await loadPrinted(NIGHTMARE_CODES)) world.cards.set(code, card);
  // A card of one Sailing success symbol and one of none, for the test that looks at the encounter deck.
  world.cards.set("sym", definePrinted({ code: "sym", name: "sym", type: "treachery", keywords: { sailingSuccess: 1 } }));
  world.cards.set("blank", definePrinted({ code: "blank", name: "blank", type: "treachery" }));
});

// The ledger lines of the records a check runs without.
const removed = (effects: readonly Effect[]): string[] => EFFECTS.filter((effect) => !effects.includes(effect)).flatMap((effect) => effect.lines);

function make(effects: readonly Effect[], layout: VoyageLayout = {}) {
  const made = voyageTable(world, { heading: "Sun", ships: [{ code: SHIPS.dreamChaser, seat: 0 }], phase: "Encounter", ...layout, without: removed(effects) });
  return { ...made, state: syncConstants(made.state, made.ctx) };
}
type Table = ReturnType<typeof make>;

// The Nightmare quest card is the current stage 2; the stage 2 cards that followed it stay in the quest deck.
function onStage(made: Table, effects: readonly Effect[], code: string): Table {
  let state = made.state;
  if (state.questStage) state = moveCard(state, state.questStage, { zone: "setAside" });
  const spawned = spawn(state, code, { zone: "questStage" }, "B");
  state = { ...spawned.state, stages: [...spawned.state.stages.filter((stage) => stage.code !== code), stageOf(code, effects)] };
  return { ...made, state: syncConstants(state, made.ctx) };
}

const codeOf = (state: ScenarioState, id: string | null | undefined): string | undefined => (id ? state.cards[id]?.code : undefined);
const deckCodes = (state: ScenarioState): (string | undefined)[] => state.questDeck.map((id) => codeOf(state, id));
const heading = (state: ScenarioState) => state.sea?.heading;
const idOfCode = (state: ScenarioState, code: string): string => first(state, code);

// The stage is defeated now: the quest advances, or asks the first player.
function defeat(made: Table): Run {
  const stage = made.state.questStage ?? "";
  const next = runInstruction({ ...made.state, window: null }, { verb: "AdvanceStage" }, { seat: 0, sourceId: stage }, made.ctx, []);
  return start(settle(syncConstants(next, made.ctx), made.ctx, []));
}

describe("Corsair Confrontation (904602)", () => {
  lineSpec("904602:A:1", "When Revealed: the first player searches the encounter deck, discard pile and victory display for a Corsair Warship and adds it to the staging area", (effects) => {
    const made = onStage(make(effects, { stage: "11017", discard: [CORSAIR_WARSHIP], deck: ["blank"] }), effects, STAGE_2);
    const run = resolveReveal(made.state, made.ctx, STAGE_2);
    expect(run.state.cards[idOfCode(run.state, CORSAIR_WARSHIP)]?.zone).toBe("staging");
    const fromVictory = resolveReveal(make(effects, { stage: "11017", victory: [CORSAIR_WARSHIP] }).state, made.ctx, STAGE_2);
    expect(fromVictory.state.cards[idOfCode(fromVictory.state, CORSAIR_WARSHIP)]?.zone).toBe("staging");
  });

  lineSpec("904602:B:2", "Forced: at the end of the quest phase with no Corsair Warship in play, the stage is defeated", (effects) => {
    const advance = (layout: VoyageLayout) => {
      const made = onStage(make(effects, { stage: "11017", phase: "Quest", ...layout }), effects, STAGE_2);
      const state = made.state;
      const settled = settle(fireForced({ ...made.state, window: null }, { trigger: "endOfPhase", seat: null, phase: "Quest" }, made.ctx, []), made.ctx, []);
      // Defeated on-course, the stage asks the first player which of the top 2 stages to advance to.
      return settled.window?.kind === "choose" && settled.window.options.every((id) => state.questDeck.includes(id));
    };
    expect(advance({})).toBe(true);
    expect(advance({ staging: [CORSAIR_WARSHIP] })).toBe(false);
  });

  lineSpec("904602:B:3", "When defeated on-course the first player looks at the top 2 stages, advances to one and the other goes to the bottom; off-course the quest advances to the top stage", (effects) => {
    const sun = onStage(make(effects, { stage: "11017" }), effects, STAGE_2);
    const top = deckCodes(sun.state);
    const asked = defeat(sun);
    expect(asked.state.window?.kind).toBe("choose");
    const second = asked.state.window?.kind === "choose" ? asked.state.window.options[1] ?? "" : "";
    const chose = send(asked, { type: "Choose", optionId: second }, sun.ctx);
    expect(codeOf(chose.state, chose.state.questStage)).toBe(top[1]);
    expect(deckCodes(chose.state).at(-1)).toBe(top[0]);
    const rain = onStage(make(effects, { stage: "11017", heading: "Rain" }), effects, STAGE_2);
    expect(codeOf(defeat(rain).state, defeat(rain).state.questStage)).toBe(deckCodes(rain.state)[0]);
  });
});

// The first option of each choice the run opens, or the one `pick` names.
function settleChoices(run: Run, made: Table, pick: (options: readonly string[]) => string = (options) => options[0] ?? ""): Run {
  let current = run;
  for (let guard = 0; guard < 30 && current.state.window?.kind === "choose"; guard += 1) current = send(current, { type: "Choose", optionId: pick(current.state.window.options) }, made.ctx);
  return current;
}
// The card's When Revealed records resolve now and nothing else is passed (the scene's `resolveReveal` goes on to the next round, whose refresh phase readies what was exhausted).
function revealNow(made: Table, code: string, pick: (options: readonly string[]) => string = (options) => options[0] ?? ""): Run {
  const spawned = spawn(made.state, code, { zone: "staging" });
  const steps: EngineStep[] = [];
  const effects = made.ctx.effects.filter((effect) => effect.cardCode === code && effect.timing === "whenRevealed");
  const pushed = pushCardEffects(spawned.state, "whenRevealed", spawned.id, spawned.state.firstPlayer, false, effects, made.ctx, steps);
  return settleChoices({ state: settle({ ...pushed, window: null }, made.ctx, steps), steps }, made, pick);
}
const optionsOf = (state: ScenarioState): readonly string[] => (state.window?.kind === "choose" ? state.window.options : []);
const forced = (made: Table, event: Parameters<typeof fireForced>[1]): { state: ScenarioState; steps: Parameters<typeof settle>[2] } => {
  const steps: Parameters<typeof settle>[2] = [];
  return { state: settle(fireForced({ ...made.state, window: null }, event, made.ctx, steps), made.ctx, steps), steps };
};

// The planning phase's pass window, and then the first Sailing test of the quest phase, asking the first player what to commit.
function toSailing(made: Table): Table {
  let state: ScenarioState = { ...made.state, phase: "Planning", mode: "planning", boundaryPhase: "Planning", window: { kind: "pass" }, planningSeat: 0, passed: [], round: 1 };
  let run: Run = start(state);
  while (run.state.mode === "planning") run = send(run, { type: "Pass" }, made.ctx);
  return { ...made, state: syncConstants(run.state, made.ctx) };
}
const commitShip = (made: Table): Run => send(start(made.state), { type: "Commit", cardIds: [made.ships[0] ?? ""] }, made.ctx);
const shiftsLeft = (state: ScenarioState): number => (state.sea?.sailing?.step === "shift" ? state.sea.sailing.left : 0);

describe("Lost at Sea (904603)", () => {
  lineSpec("904603:A:1", "When Revealed: the heading is set to Storm", (effects) => {
    const made = onStage(make(effects, { stage: "11017", heading: "Sun" }), effects, LOST);
    expect(heading(resolveReveal(made.state, made.ctx, LOST).state)).toBe("Storm");
  });

  lineSpec("904603:B:2", "the first Sailing success symbol found during each test is cancelled, once for each test", (effects) => {
    // The Dream-chaser commits alone and looks at 2 cards: one symbol is found, and cancelled; with two symbols, one is left.
    const one = commitShip(toSailing(onStage(make(effects, { stage: "11017", phase: "Planning", deck: ["sym", "blank", "blank", "blank"] }), effects, LOST)));
    expect(shiftsLeft(one.state)).toBe(0);
    const two = commitShip(toSailing(onStage(make(effects, { stage: "11017", phase: "Planning", deck: ["sym", "sym", "blank", "blank"] }), effects, LOST)));
    expect(shiftsLeft(two.state)).toBe(1);
  });

  lineSpec("904603:B:3", "Forced: at the end of the quest phase on-course the stage is defeated, and not off-course", (effects) => {
    const defeated = (at: "Sun" | "Cloud"): boolean => {
      const made = onStage(make(effects, { stage: "11017", phase: "Quest", heading: at }), effects, LOST);
      const settled = forced(made, { trigger: "endOfPhase", seat: null, phase: "Quest" }).state;
      return settled.window?.kind === "choose" && settled.window.options.every((id) => made.state.questDeck.includes(id));
    };
    expect(defeated("Sun")).toBe(true);
    expect(defeated("Cloud")).toBe(false);
  });

  lineSpec("904603:B:4", "When defeated the first player looks at the top 3 stages, whatever the heading, advances to one and orders the other two on the bottom", (effects) => {
    for (const at of ["Sun", "Cloud"] as const) {
      const made = onStage(make(effects, { stage: "11017", heading: at }), effects, LOST);
      const top = deckCodes(made.state);
      const asked = defeat(made);
      expect(optionsOf(asked.state)).toEqual(made.state.questDeck.slice(0, 3));
      // The second stage is chosen; the first player then orders the other two: the third goes to the bottom first, the first lies below it.
      const ordering = send(asked, { type: "Choose", optionId: optionsOf(asked.state)[1] ?? "" }, made.ctx);
      expect(optionsOf(ordering.state)).toEqual([made.state.questDeck[0], made.state.questDeck[2]]);
      const done = send(ordering, { type: "Choose", optionId: made.state.questDeck[2] ?? "" }, made.ctx);
      expect(codeOf(done.state, done.state.questStage)).toBe(top[1]);
      expect(deckCodes(done.state).slice(-2)).toEqual([top[2], top[0]]);
    }
  });
});

describe("Brash Corsair (904604:A:1)", () => {
  lineSpec("904604:A:1", "Forced: when the engaged player exhausts a Ship objective, Brash Corsair makes an immediate attack, only while engaged", (effects) => {
    const attacks = (layout: VoyageLayout): boolean => {
      const made = make(effects, layout);
      const ship = made.ships[0] ?? "";
      // The immediate attack begins at once: the attack in progress is marked `immediate`.
      return forced(made, { trigger: "shipExhausted", seat: 0, cardId: ship }).state.pendingAttack?.immediate === true;
    };
    expect(attacks({ engaged: [{ code: BRASH, seat: 0 }] })).toBe(true);
    expect(attacks({ staging: [BRASH] })).toBe(false);
  });
});

describe("Sahír's Pursuer (904605)", () => {
  lineSpec("904605:A:1", "Boarding 1 and cannot have attachments", (effects) => {
    const made = make(effects, { staging: [PURSUER] });
    expect(flagged(made.state, first(made.state, PURSUER), "cannotHaveAttachments")).toBe(true);
  });

  lineSpec("904605:A:2", "Forced: at the end of the encounter phase in the staging area the first player engages it or shifts the heading off-course, the shift only while it can change the heading", (effects) => {
    const made = make(effects, { staging: [PURSUER] });
    const opened = forced(made, { trigger: "endOfPhase", seat: null, phase: "Encounter" }).state;
    expect(optionsOf(opened)).toEqual(["engage", "shift"]);
    const shifted = settleChoices({ state: opened, steps: [] }, made, () => "shift");
    expect(heading(shifted.state)).toBe("Cloud");
    const engaged = settleChoices({ state: opened, steps: [] }, made, () => "engage");
    expect(engaged.state.cards[first(engaged.state, PURSUER)]?.zone).toBe("engaged");
    // At the worst setting the shift changes nothing, so only engaging is offered (the one option goes without asking).
    const storm = forced(make(effects, { staging: [PURSUER], heading: "Storm" }), { trigger: "endOfPhase", seat: null, phase: "Encounter" }).state;
    expect(optionsOf(storm)).not.toContain("shift");
    expect(storm.cards[first(storm, PURSUER)]?.zone).toBe("engaged");
  });
});

describe("Open Waters (904606)", () => {
  lineSpec("904606:A:1", "while in the staging area each Ship enemy, Sahír's Pursuer too, gets -5 engagement cost and +1 Threat", (effects) => {
    const stat = (staging: string[], which: "engagementCost" | "threat") => {
      const made = make(effects, { staging });
      return modifiedStat(made.state, made.state.cards[first(made.state, PURSUER)]!, which, made.ctx.cards);
    };
    expect(stat([PURSUER], "engagementCost") - stat([PURSUER, WATERS], "engagementCost")).toBe(5);
    expect(stat([PURSUER, WATERS], "threat") - stat([PURSUER], "threat")).toBe(1);
  });

  lineSpec("904606:A:2", "Travel: a ready Ship objective is exhausted to travel here, and the players cannot travel with none", (effects) => {
    // Brash Corsair is engaged, so the exhausted ship brings an immediate attack that holds the game before the refresh phase would ready the ship again.
    const made = make(effects, { staging: [WATERS], phase: "Travel", engaged: [{ code: BRASH, seat: 0 }] });
    const location = first(made.state, WATERS);
    const run = settleChoices(send(start(made.state), { type: "Travel", locationId: location }, made.ctx), made);
    expect(run.state.cards[made.ships[0] ?? ""]?.exhausted).toBe(true);
    const plain = make(effects, { staging: [WATERS], phase: "Travel" });
    const traveled = settleChoices(send(start(plain.state), { type: "Travel", locationId: first(plain.state, WATERS) }, plain.ctx), plain);
    expect(traveled.state.cards[first(traveled.state, WATERS)]?.zone).toBe("activeLocation");
    const stuck = make(effects, { staging: [WATERS], phase: "Travel", exhaustedShips: true });
    expect(legalTargets(stuck.state, { type: "Travel" }, stuck.ctx)).not.toContain(first(stuck.state, WATERS));
  });
});

describe("Shattered Sea (904607)", () => {
  for (const [line, at, bonus] of [["904607:A:1", "Cloud", 2], ["904607:A:2", "Rain", 4], ["904607:A:3", "Storm", 6]] as const) {
    lineSpec(line, `while the heading is ${at} Shattered Sea gets +${bonus} Threat and +${bonus} quest points`, (effects) => {
      const stat = (when: "Sun" | typeof at, which: "threat" | "questPoints") => {
        const made = make(effects, { staging: [SHATTERED], heading: when });
        return modifiedStat(made.state, made.state.cards[first(made.state, SHATTERED)]!, which, made.ctx.cards);
      };
      expect(stat(at, "threat") - stat("Sun", "threat")).toBe(bonus);
      expect(stat(at, "questPoints") - stat("Sun", "questPoints")).toBe(bonus);
    });
  }
});

describe("Rogue Wave (904608)", () => {
  lineSpec("904608:A:1", "When Revealed: each player exhausts a ready Ship objective or distributes 4 damage (6 off-course), the exhaust only with a ready ship", (effects) => {
    // The planning phase holds no phase change after the effect, so what the effect exhausted is not readied by a refresh phase.
    const made = make(effects, { phase: "Planning" });
    const exhausted = revealNow(made, WAVE, (options) => (options.includes("exhaust") ? "exhaust" : options[0] ?? "")).state;
    expect(exhausted.cards[made.ships[0] ?? ""]?.exhausted).toBe(true);
    const damageDealt = (at: "Sun" | "Rain") => {
      const table = make(effects, { heading: at, exhaustedShips: true, phase: "Planning" });
      return revealNow(table, WAVE).steps.reduce((sum, step) => sum + (step.kind === "damage" && step.amount > 0 ? step.amount : 0), 0);
    };
    expect(damageDealt("Sun")).toBe(4);
    expect(damageDealt("Rain")).toBe(6);
  });

  lineSpec("904608:A:2", "Shadow: the attacker gets +1 Attack for each quest card in the victory display", (effects) => {
    const damage = (victory: string[]) => {
      // The raider's 2 Attack meets the hero's 2 Defense: no damage, until the shadow adds 1 Attack for each quest card.
      const fight = voyageFight(world, WAVE, "raider", { victory, without: removed(effects) });
      return fight.run.state.cards[fight.made.hero]?.damage ?? 0;
    };
    expect(damage([])).toBe(0);
    expect(damage(["11016", "11017"])).toBe(2);
  });
});

describe("Dreams of Númenor (904609)", () => {
  lineSpec("904609:A:1", "When Revealed: the first player sets the heading to Storm or exhausts every ally in play, each only when it changes the game", (effects) => {
    const made = make(effects, { heading: "Sun", phase: "Planning" });
    expect(heading(revealNow(made, DREAMS, () => "storm").state)).toBe("Storm");
    expect(revealNow(made, DREAMS, () => "exhaust").state.cards[made.ships[0] ?? ""]?.exhausted).toBe(true);
    // At Storm the heading cannot be set again: with the ships exhausted nothing is offered at all.
    const none = make(effects, { heading: "Storm", exhaustedShips: true, phase: "Planning" });
    expect(heading(revealNow(none, DREAMS).state)).toBe("Storm");
  });

  lineSpec("904609:A:2", "Shadow: off-course the attacker makes an additional attack after this one", (effects) => {
    const attacks = (at: "Sun" | "Cloud") => voyageFight(world, DREAMS, "raider", { heading: at, without: removed(effects) }).run.steps.filter((step) => step.kind === "attack").length;
    expect(attacks("Cloud")).toBe(attacks("Sun") + 1);
  });
});

describe("Raging Squall (904610:A:2)", () => {
  lineSpec("904610:A:2", "Forced: after it is discarded from the encounter deck during a Sailing test, 1 damage to each character committed to that test", (effects) => {
    const made = toSailing(make(effects, { stage: "11016", phase: "Planning", deck: [SQUALL, "blank", "blank", "blank"] }));
    const asked = commitShip(made);
    let run: Run = asked;
    for (let guard = 0; guard < 8 && run.state.window?.kind === "choose"; guard += 1) run = send(run, { type: "Choose", optionId: optionsOf(run.state).includes("done") ? "done" : optionsOf(run.state).includes("keep") ? "keep" : optionsOf(run.state)[0] ?? "" }, made.ctx);
    expect(run.state.cards[made.ships[0] ?? ""]?.damage).toBe(1);
    expect(run.state.cards[made.hero]?.damage).toBe(0);
  });
});
