// Rules: rr.forced, rr.lasting-effects, rr.travel, rr.active-location, mec108.time-x, alep.bree-landers-deck, alep.bree-landers-player (data/rules/entries.json). The clock, the three quest stages and Girdley Island of Fangs in
// the Dark, each from its printed line; a scene is read with the line's records and without them (`holds`).
import { beforeAll, describe, expect, it } from "vitest";

import type { Instruction } from "../../../catalog/boundary.ts";

import { bree, card, effect, give, go, holds, id, ids, jack, JACK, printed, type Game } from "../../../../test/scenarios/fangs-in-the-dark/table.ts";
import { fangsStart, fangsWorld } from "../../../../test/scenarios/fangs-in-the-dark/game.ts";
import { opening } from "../../../../test/harness/scene-kit.ts";
import { pileOf } from "../../../rules/core/piles.ts";
import { printedOf } from "../../../rules/core/printed.ts";
import { flagged, heldAmount, type ScenarioState } from "../../../rules/core/state.ts";
import { reduce, startScenario, type ReduceContext } from "../../../rules/engine/reduce.ts";
import { sideBCode } from "../../../rules/families/fellsummer/side-b.ts";

const TRAIL = "309059";
const GIRDLEY = "309060";
const ORC = sideBCode(GIRDLEY);
const MATRIARCH = "309061";
const WOLF = "309062";
const POST = "309063";
// 10 progress on the active location, which explores Girdley Island (10 quest points).
const EXPLORE: Instruction[] = [{ verb: "Pick", pick: { type: "location", control: "any" } }, { verb: "PlaceProgressOn", amount: 10, target: "picked" }];

let world: ReduceContext;
beforeAll(async () => {
  world = (await fangsWorld("strong")).ctx;
});

const codesOf = (state: ScenarioState, list: readonly string[]) => list.map((entry) => state.cards[entry]!.code).sort();
const counters = (game: Game) => card(game.state, TRAIL).resources;

// The dealt game past its mulligans.
function dealt(seatCount: 1 | 2, ctx: ReduceContext = world): ScenarioState {
  let state = startScenario(fangsStart(seatCount, 11, "Normal"), ctx);
  while (state.window?.kind === "mulligan") {
    const result = reduce(state, { type: "Keep" }, ctx);
    if (!result.ok) throw new Error(result.reason);
    state = result.state;
  }
  return state;
}

describe("Setup (309071) and Follow the Trail (309059)", () => {
  it("309071:A:1 makes the Bree-landers deck and play area, puts Follow the Trail in the staging area and each player's Stalking Wolf, Girdley Island and Pack Matriarch aside", () => {
    for (const seats of [1, 2] as const) {
      holds("309071:A:1", { deck: 10, wolves: seats + 1, aside: [GIRDLEY, MATRIARCH].sort(), jack: "heroes" }, (effects) => {
        const state = dealt(seats, { ...world, effects });
        const staged = codesOf(state, state.staging);
        return { deck: pileOf(state, "breeLandersDeck").length, wolves: staged.filter((code) => code === WOLF).length, aside: codesOf(state, state.setAside).filter((code) => code === GIRDLEY || code === MATRIARCH), jack: card(state, JACK).zone };
      });
    }
  });

  it("309059:A:1 starts with 3 time counters and loses one at the end of each refresh phase", () => {
    holds("309059:A:1", 3, (effects) => card(dealt(1, { ...world, effects }), TRAIL).resources);
    const made = bree({ staging: [{ code: TRAIL, resources: 3 }] });
    const round = go({ ...made, state: { ...made.state, ...opening("Combat") } }, (state) => state.round > made.state.round && state.phase === "Planning");
    expect(counters(round)).toBe(2);
  });

  it("309059:A:2 is lost when the last time counter is removed", () => {
    holds("309059:A:2", "The last time counter was removed from Follow the Trail", (effects) => {
      const made = bree({ staging: [{ code: TRAIL, resources: 1 }] }, { effects });
      return go({ ...made, state: { ...made.state, ...opening("Combat") } }, (state) => state.round > made.state.round).state.lossReason;
    });
  });
});

// A quest phase played from the planning phase, nobody committing (no progress) unless the layout gives the players willpower to spare.
function questPhase(game: Game, from: "Planning" | "Quest" = "Planning", done: (state: ScenarioState) => boolean = (state) => (state.phase === "Travel" || state.phase === "Encounter") && state.window?.kind !== "choose"): Game {
  return go({ ...game, state: { ...game.state, ...opening(from) } }, done);
}
// A quest phase the players win: every hero commits.
function questWon(game: Game, seats: 1 | 2): Game {
  let next = go({ ...game, state: { ...game.state, ...opening("Planning") } }, (state) => state.mode === "questCommit");
  for (let seat = 0; seat < seats; seat += 1) {
    next = go(next, (state) => state.activeSeat === seat && state.mode === "questCommit");
    const result = reduce(next.state, { type: "Commit", cardIds: next.state.seats[seat]!.heroes }, next.ctx);
    if (!result.ok) throw new Error(result.reason);
    next = { ...next, state: result.state };
  }
  return go(next, (state) => (state.phase === "Travel" || state.phase === "Encounter") && state.window?.kind !== "choose");
}
// The table notes the progress placed on the quest card, as the Setup of stage 1 sets it.
const noting = (game: Game): Game => ({ ...game, state: { ...game.state, modifiers: [...game.state.modifiers, { instanceId: "table", sourceId: "table", stat: "noteQuestProgress", amount: 1, until: "endOfGame" }] } });
const damageTaken = (state: ScenarioState) => Object.values(state.cards).filter((entry) => ["heroes", "play"].includes(entry.zone)).reduce((sum, entry) => sum + entry.damage, 0);
const exhaustedCharacters = (state: ScenarioState) => Object.values(state.cards).filter((entry) => ["heroes", "play"].includes(entry.zone) && entry.exhausted).length;

describe("stage 1, The Hunt Begins (309071)", () => {
  it("309071:B:1 has each player, the Bree-landers too, exhaust a character and deal it 1 damage when no progress was placed", () => {
    for (const seats of [1, 2] as const) {
      holds("309071:B:1", [seats + 1, seats + 1], (effects) => {
        const end = questPhase(noting(bree({ seats, stage: "309071", deck: [POST, POST, POST] }, { effects })));
        return [damageTaken(end.state), exhaustedCharacters(end.state)];
      });
    }
  });

  it("309071:B:1 lets the first player choose a Bree-landers ally rather than Wolfsbane Jack", () => {
    const made = noting(bree({ stage: "309071", deck: [POST, POST] }, { play: ["309054"] }));
    const ally = id(made.state, "309054");
    const end = go({ ...made, state: { ...made.state, ...opening("Planning") } }, (state) => (state.phase === "Travel" || state.phase === "Encounter") && state.window?.kind !== "choose", (state) => (state.window?.kind === "choose" && state.window.options.includes(ally) ? ally : undefined));
    expect([card(end.state, "309054").damage, jack(end.state).damage, jack(end.state).exhausted]).toEqual([1, 0, false]);
  });

  it("309071:B:1 does nothing when progress was placed", () => {
    const won = questWon(noting(printed(bree({ stage: "309071", deck: [POST, POST] }), "dh1", { willpower: 5 })), 1);
    expect(won.state.cards[won.state.questStage!]!.progress).toBeGreaterThan(0);
    expect(damageTaken(won.state)).toBe(0);
  });

  it("309071:B:2 raises each player's threat by 1 for each enemy in the staging area at the end of the round", () => {
    holds("309071:B:2", [31, 31], (effects) => {
      const made = bree({ seats: 2, stage: "309071", staging: [WOLF, MATRIARCH] }, { effects });
      const end = go({ ...made, state: { ...made.state, ...opening("Combat") } }, (state) => state.round > made.state.round);
      // 28, then 1 for the refresh phase and 1 for each of the 2 enemies.
      return [end.state.seats[0].threat, end.state.seats[1].threat];
    });
  });
});

describe("stage 2, Thrown to the Wolves (309072)", () => {
  const stage2 = (effects?: Game["ctx"]["effects"]) => noting(bree({ seats: 2, stage: "309072", deck: [POST, POST, POST], play: [{ code: "ally", seat: 1 }, { code: "ally", seat: 0 }] }, { play: ["309054", "309057"], ...(effects ? { effects } : {}) }));
  const allies = (state: ScenarioState) => ids(state, "ally").concat(ids(state, "309054")).filter((entry) => state.cards[entry]!.zone === "play").length;

  it("309072:A:1 adds 4 time counters, shuffles the discard pile back and has each player add an enemy to the staging area", () => {
    for (const seats of [1, 2] as const) {
      holds("309072:A:1", [6, seats + 1], (effects) => {
        const made = bree({ seats, stage: "309072", staging: [{ code: TRAIL, resources: 2 }], deck: [POST, WOLF, POST, MATRIARCH, WOLF], discard: [POST] }, { effects });
        const stage = made.state.questStage!;
        const after = effect(made, made.ctx.effects.filter((record) => record.id === "309072:whenRevealed:1").flatMap((record) => record.instructions), stage);
        const end = go(after, (state) => state.stack.length === 0);
        return [counters(end), codesOf(end.state, end.state.staging).filter((code) => code !== TRAIL).length];
      });
    }
  });

  it("309072:B:1 has each player discard an ally after a whole quest phase with no progress; the Bree-landers' Item is no ally", () => {
    holds("309072:B:1", [0, "attached"], (effects) => {
      const end = questPhase(stage2(effects));
      return [allies(end.state), card(end.state, "309057").zone];
    });
  });

  it("309072:B:1 punishes no phase the stage was not in play for from its start, and none with progress", () => {
    const late = questPhase(stage2(), "Quest");
    expect(allies(late.state)).toBe(3);
    const won = questWon(printed(stage2(), "dh1", { willpower: 8 }), 2);
    expect(won.state.cards[won.state.questStage!]!.progress).toBeGreaterThan(0);
    expect(allies(won.state)).toBe(3);
  });

  it("309072:B:2 raises each player's threat by 1 for each enemy in the staging area at the end of the round", () => {
    holds("309072:B:2", 31, (effects) => {
      const made = bree({ stage: "309072", staging: [WOLF, MATRIARCH] }, { effects });
      return go({ ...made, state: { ...made.state, ...opening("Combat") } }, (state) => state.round > made.state.round).state.seats[0].threat;
    });
  });
});

describe("stage 3, Caught in the Trap (309073)", () => {
  // Stage 3 is revealed at the end of stage 2: its When Revealed run in the stage's own name.
  function revealed(seats: 1 | 2, effects?: Game["ctx"]["effects"]): Game & { old: string } {
    const made = printed(bree({ seats, stage: "309073", staging: [{ code: TRAIL, resources: 1 }], active: POST, setAside: [GIRDLEY, MATRIARCH], deck: [WOLF, POST, POST], discard: [WOLF] }, effects ? { effects } : {}), JACK, { health: 100 });
    const records = made.ctx.effects.filter((record) => record.id === "309073:whenRevealed:1").flatMap((record) => record.instructions);
    const after = effect(made, records, made.state.questStage!);
    return { ...go(after, (state) => state.window?.kind === "defense" || state.stack.length === 0), old: made.state.activeLocation! };
  }

  // Ancient Dwarven Post prints Victory 1, but a discard is not a defeat or an exploring, so it goes to the discard pile (rr.victory).
  it("309073:A:1 adds 3 counters, discards the active location, makes Girdley Island active, stages Pack Matriarch and an enemy for each other player, and the enemy attacks the Bree-landers", () => {
    for (const seats of [1, 2] as const) {
      holds("309073:A:1", { counters: 4, active: GIRDLEY, old: "encounterDiscard", staged: seats === 1 ? [MATRIARCH, WOLF] : [MATRIARCH, WOLF, WOLF], attacked: true }, (effects) => {
        const game = revealed(seats, effects);
        return { counters: counters(game), active: game.state.cards[game.state.activeLocation!]!.code, old: game.state.cards[game.old]!.zone, staged: codesOf(game.state, game.state.staging).filter((code) => code !== TRAIL), attacked: game.state.pendingAttack?.seat === game.state.ally };
      });
    }
  });

  it("309073:B:1 lets no other location become the active one, by travel, by a player card or by an encounter card", () => {
    holds("309073:B:1", ["staging", "staging", "staging"], (effects) => {
      const made = bree({ stage: "309073", staging: [POST] }, { effects, play: ["309054"], phase: "Travel" });
      const post = id(made.state, POST);
      const traveled = reduce(made.state, { type: "Travel", locationId: post }, made.ctx);
      const byTravel = traveled.ok ? traveled.state : made.state;
      // A player card's effect (the Response of the player's own Stalking Wolf stands in) and an encounter card's: the verbs both kinds use.
      const byPlayer = effect(made, [{ verb: "Pick", pick: { type: "location", control: "any", staging: true } }, { verb: "MakeActive" }], id(made.state, "309054"));
      const byEncounter = effect(made, [{ verb: "Pick", pick: { type: "location", control: "any", staging: true } }, { verb: "MoveEncounterCard", to: "activeLocation" }], made.state.questStage!);
      return [byTravel.cards[post]!.zone, byPlayer.state.cards[post]!.zone, byEncounter.state.cards[post]!.zone];
    });
  });

  it("309073:B:1 still lets Girdley Island be the active location", () => {
    const game = revealed(1);
    expect(game.state.cards[game.state.activeLocation!]!.code).toBe(GIRDLEY);
    expect(heldAmount(game.state, "table", "cannotBecomeActive")).toBe(1);
  });

  it("309073:B:2 removes a time counter after a whole quest phase with no progress here, progress on Girdley Island not counting", () => {
    holds("309073:B:2", 2, (effects) => {
      const made = noting(bree({ stage: "309073", staging: [{ code: TRAIL, resources: 3 }], active: GIRDLEY, deck: [POST, POST, POST] }, { effects }));
      return counters(questPhase(made));
    });
    const late = questPhase(noting(bree({ stage: "309073", staging: [{ code: TRAIL, resources: 3 }], deck: [POST, POST] })), "Quest");
    expect(counters(late)).toBe(3);
    const onGirdley = questWon(noting(printed(bree({ stage: "309073", staging: [{ code: TRAIL, resources: 3 }], active: GIRDLEY, deck: [POST, POST] }), "dh1", { willpower: 6 })), 1);
    expect(card(onGirdley.state, GIRDLEY).progress).toBeGreaterThan(0);
    expect(counters(onGirdley)).toBe(2);
  });

  it("309073:B:3 is won with Orc-eyes and Pack Matriarch in the victory display, and with neither alone", () => {
    holds("309073:B:3", [true, false, false], (effects) => {
      const clear = (victory: string[], orc: boolean) => {
        const made = bree({ stage: "309073", victory: [...victory, ...(orc ? [GIRDLEY] : [])] }, { effects });
        const state = orc ? give(made, GIRDLEY, { code: ORC, face: "B" }).state : made.state;
        return go({ ...made, state: { ...state, ...opening("Planning") } }, (next) => next.phase === "Quest").state.stageCleared === true;
      };
      return [clear([MATRIARCH], true), clear([MATRIARCH], false), clear([], true)];
    });
  });
});

describe("Girdley Island and Orc-eyes (309060)", () => {
  function explored(effects?: Game["ctx"]["effects"]): Game {
    const made = printed(bree({ active: GIRDLEY, deck: [MATRIARCH, POST] }, effects ? { effects } : {}), JACK, { health: 100 });
    const after = effect(made, EXPLORE, made.state.questStage);
    return go(after, (state) => state.window?.kind === "defense" || state.stack.length === 0);
  }

  it("309060:A:2 turns over into the staging area as Orc-eyes when Girdley Island is explored", () => {
    holds("309060:A:2", ["staging", "B"], (effects) => {
      const game = explored(effects);
      const turned = Object.values(game.state.cards).find((entry) => entry.code === ORC || entry.code === GIRDLEY)!;
      return [turned.zone, turned.face === "B" ? "B" : "A"];
    });
  });

  it("309060:B:2 has Orc-eyes make an immediate attack against the Bree-landers as he is revealed", () => {
    holds("309060:B:2", true, (effects) => {
      const game = explored(effects);
      return game.state.pendingAttack?.seat === game.state.ally;
    });
    expect(printedOf(explored().ctx.cards, ORC).attack).toBe(6);
  });

  it("309060:B:1 gives Orc-eyes the bar on attachments", () => {
    holds("309060:B:1", true, (effects) => {
      const made = bree({ staging: [GIRDLEY] }, { effects });
      const orc = effect(give(made, GIRDLEY, { code: ORC, face: "B" }), []);
      return flagged(orc.state, id(orc.state, ORC), "cannotHaveAttachments");
    });
  });

  // Orc-eyes attacks the Bree-landers once from the reveal; the shadow card on top decides whether he attacks again.
  const attacks = (effects: Game["ctx"]["effects"] | undefined, shadow: string): number => {
    let game = printed(bree({ active: GIRDLEY, deck: [shadow, POST, POST] }, effects ? { effects } : {}), JACK, { health: 100 });
    game = effect(game, EXPLORE, game.state.questStage);
    let count = 0;
    for (let guard = 0; guard < 30 && game.state.window; guard += 1) {
      const window = game.state.window;
      if (window.kind === "defense") count += 1;
      const result = reduce(game.state, window.kind === "defense" ? { type: "Undefended", heroId: jack(game.state).id } : window.kind === "choose" ? { type: "Choose", optionId: window.options[0]! } : { type: "Pass" }, game.ctx);
      if (!result.ok) break;
      game = { ...game, state: result.state };
      if (game.state.pendingAttack == null && game.state.stack.length === 0) break;
    }
    return count;
  };

  it("309060:B:3 attacks again after a shadow card with no shadow effect, and not after one with an effect", () => {
    // Pack Matriarch prints no shadow effect; Stalking Wolf's is an exhaust.
    holds("309060:B:3", [2, 1], (effects) => [attacks(effects, MATRIARCH), attacks(effects, WOLF)]);
  });
});
