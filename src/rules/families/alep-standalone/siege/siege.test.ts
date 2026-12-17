// Rules: alep.multiple-stages, alep.west-and-east, alep.moves-west-or-east, alep.abandoning-a-main-quest (data/rules/entries.json); ledger lines 502001:A:1, 502001:B:1, 502002:A:1, 502003:A:1, 502004:A:1, 502005:A:1. The stages of The Siege of Erebor on the game its Setup deals: the four stages,
// the cards at them, the stage choice of a round and the verbs that move, damage and abandon.
import { beforeAll, describe, expect, it } from "vitest";

import type { Instruction } from "../../../../catalog/boundary.ts";
import { ereborStart, ereborWorld } from "../../../../../test/scenarios/the-siege-of-erebor/game.ts";
import { drive, finish, idOf, legalIntents, revealFromTop, send, start } from "../../../../../test/harness/scene-kit.ts";
import type { ScenarioState } from "../../../core/state.ts";
import type { PlayerIntent } from "../../../engine/reduce.ts";
import { startScenario } from "../../../engine/reduce.ts";
import { modifiedStat } from "../../../core/keywords.ts";
import { syncConstants } from "../../../interpret/constants.ts";
import type { ReduceContext } from "../../../interpret/interpret.ts";
import { settle } from "../../../engine/machine.ts";
import { archeryTotal } from "../../../combat/archery.ts";
import { committedWillpower } from "../../../quest/quest.ts";
import { pushEffectFrame } from "../../../interpret/effect-frames.ts";
import { withSeat } from "../../../core/state.ts";
import { stageHead, stageIndexes } from "./areas.ts";
import { damageLimit } from "./hooks.ts";
import { siegeRevealSeats } from "./choose.ts";
import { neighborStage } from "./move.ts";

let ctx: ReduceContext;
let kept: ScenarioState;
beforeAll(async () => {
  const world = await ereborWorld("strong");
  ctx = world.ctx;
  kept = send(start(startScenario(ereborStart(1, 1, "Normal"), ctx)), { type: "Keep" }, ctx).state;
});

const codesAt = (state: ScenarioState, index: number): string[] => (state.siege?.stages[index]?.staging ?? []).map((id) => state.cards[id]?.code ?? "");
// The instructions resolve as a frame of a card on the unviewed table, as an effect of that card does.
const play = (state: ScenarioState, sourceId: string, instructions: Instruction[]): ScenarioState => {
  const steps: never[] = [];
  return settle(pushEffectFrame({ ...state, window: null, mode: "stopped" }, { frame: "whenRevealed", sourceId, actor: 0, peril: false, effectId: "test", instructions, cancel: null, blockCancel: null }, steps), ctx, steps);
};

describe("the four stages the Setup builds (502001:A:1)", () => {
  it("lists them west to east as the main quests 5, 4, 3 and 2, each at its own quest card, side B up", () => {
    expect(kept.siege?.stages.map((stage) => stage.num)).toEqual([5, 4, 3, 2]);
    expect(kept.siege?.stages.map((stage) => kept.cards[stage.quest ?? ""]?.code)).toEqual(["502005", "502004", "502003", "502002"]);
    expect(kept.siege?.stages.map((stage) => kept.cards[stage.quest ?? ""]?.face)).toEqual(["B", "B", "B", "B"]);
    expect(kept.separate).toBe(true);
  });

  it("puts Iron Hills Reinforcements at Dale (1 player) and at Erebor (1 or 2 players), and The Desolation of Smaug as the active location of The Riverlands", () => {
    expect(codesAt(kept, 0)).toContain("502008");
    expect(codesAt(kept, 1)).toContain("502008");
    expect(kept.cards[kept.siege?.stages[2]?.active ?? ""]?.code).toBe("502023");
  });

  it("puts Hold the North and Eastern Assault into their own area, outside the stages, and 1B reveals 1 card for the player before the first stage choice", () => {
    expect(kept.cards[idOf(kept, "502006")]?.zone).toBe("modeCard");
    expect(kept.cards[idOf(kept, "502007")]?.zone).toBe("modeCard");
    expect(kept.encounterDeck.length).toBeLessThan(52);
  });
});

describe("a card revealed at its stage (alep.revealing-the-siege-of-erebor)", () => {
  it("lies in the staging area of the stage its mark names, and one with no stage in play is discarded", () => {
    const made = revealed(kept, "502010");
    expect(made.state.cards[made.id]?.zone).toBe("staging");
    // The mark names Dale, the second stage of the line: the card lies in its staging area and in no other.
    expect(made.state.siege?.stages[1]?.staging).toContain(made.id);
    expect(made.state.siege?.stages.filter((stage) => stage.staging.includes(made.id))).toHaveLength(1);
  });
});

// The card revealed from the top of the encounter deck by the first player, its effects resolved.
const revealed = (state: ScenarioState, code: string): { state: ScenarioState; id: string } => {
  const steps: never[] = [];
  const made = revealFromTop(state, ctx, code, steps);
  return { state: finish({ state: made.state, steps }, ctx).state, id: made.id };
};

describe("the stage mark of a revealed card (502010 to 502027)", () => {
  it("puts an enemy at the stage its mark names and Rhûn Rearguard, marked Eastmost, at the eastern stage with X the number of its main quest", () => {
    const besieger = revealed(kept, "502010");
    expect(besieger.state.siege?.stages[1]?.staging).toContain(besieger.id);
    const rearguard = revealed(kept, "502014");
    expect(rearguard.state.siege?.stages[3]?.staging).toContain(rearguard.id);
    const synced = syncConstants(rearguard.state, ctx);
    const card = synced.cards[rearguard.id] as NonNullable<(typeof synced.cards)[string]>;
    expect(modifiedStat(synced, card, "attack", ctx.cards)).toBe(2);
    expect(modifiedStat(synced, card, "threat", ctx.cards)).toBe(2);
  });

  it("discards a card whose stage is not in play and deals 2 damage to the eastmost main quest", () => {
    const gone = play(kept, idOf(kept, "502006"), [{ verb: "AbandonMainQuest", quest: { code: "502004" } }]);
    const before = gone.cards[idOf(gone, "502002")]?.damage ?? 0;
    const besieger = revealed(gone, "502010");
    expect(besieger.state.cards[besieger.id]?.zone).toBe("encounterDiscard");
    expect(besieger.state.cards[idOf(besieger.state, "502002")]?.damage).toBe(before + 2);
  });
});

describe("Wainriders and the Besiegers (502013:A:1, 502010:A:3)", () => {
  it("deals 1 damage to the main quest of its stage when it enters a staging area", () => {
    const wain = revealed(kept, "502013");
    expect(wain.state.cards[idOf(wain.state, "502002")]?.damage).toBe(1);
  });

  it("heals 1 damage from the main quest of its stage when a Besieger is destroyed, and removes it from the game", () => {
    const besieger = revealed(kept, "502010");
    const hurt = { ...besieger.state, cards: { ...besieger.state.cards, [idOf(besieger.state, "502004")]: { ...besieger.state.cards[idOf(besieger.state, "502004")]!, damage: 3 } } };
    const killed = play(hurt, besieger.id, [{ verb: "DamageCard", amount: 20, target: "self" }]);
    const offered = legalIntents(killed, ctx).filter((intent) => intent.type === "Trigger");
    const answered = finish(send({ state: killed, steps: [] }, offered[0] as PlayerIntent, ctx), ctx).state;
    expect(answered.cards[besieger.id]?.zone).toBe("removed");
    expect(answered.cards[idOf(answered, "502004")]?.damage).toBe(2);
  });
});

describe("the six steps of an abandon (alep.abandoning-a-main-quest)", () => {
  it("moves its enemies west, discards its locations and raises threat, moves its players west and removes its objectives, then the quest goes to the victory display", () => {
    const besieger = revealed(kept, "502010");
    const stage = revealed(besieger.state, "502024");
    // Dale (index 1) is abandoned: Dale Besieger there moves to Erebor, the objective Iron Hills Reinforcements of Dale leaves, the player at Erebor stays.
    const threatBefore = kept.seats[0]?.threat ?? 0;
    const dale = stage.state.siege?.stages[1];
    const places = [...(dale?.staging ?? []), ...(dale?.active ? [dale.active] : [])].filter((id) => ctx.cards.get(stage.state.cards[id]?.code ?? "")?.type === "location");
    const after = play(stage.state, idOf(kept, "502006"), [{ verb: "AbandonMainQuest", quest: { code: "502004" } }]);
    expect(after.siege?.stages[1]?.gone).toBe(true);
    expect(after.siege?.stages[0]?.staging).toContain(besieger.id);
    expect(after.cards[idOf(after, "502004")]?.zone).toBe("victory");
    expect(places.length).toBeGreaterThan(0);
    expect(places.every((id) => after.cards[id]?.zone === "encounterDiscard")).toBe(true);
    expect(after.seats[0]?.threat).toBe(threatBefore + places.length);
    expect(after.siege?.stages[1]?.staging).toEqual([]);
  });

  it("moves the players of an abandoned stage to the stage west of it", () => {
    const east = { ...kept, siege: { ...kept.siege!, at: [3, 3] as const } };
    const after = play(east, idOf(kept, "502006"), [{ verb: "AbandonMainQuest", quest: { code: "502002" } }]);
    expect(after.siege?.at[0]).toBe(2);
  });
});

describe("an abandon while characters are committed (decision 7 of the Build task)", () => {
  it("keeps them committed and reads the willpower of the stage they stand at after the move", () => {
    const chosen = send({ state: kept, steps: [] }, { type: "Choose", optionId: idOf(kept, "502003") }, ctx);
    const atCommit = drive({ ctx }, chosen, (state) => state.phase === "Quest" && state.mode === "questCommit");
    const hero = atCommit.state.seats[0]?.heroes[0] ?? "";
    const committed = send(atCommit, { type: "Commit", cardIds: [hero] } as PlayerIntent, ctx);
    const before = committedWillpower(committed.state, ctx.cards, 0);
    const after = play(committed.state, idOf(kept, "502006"), [{ verb: "AbandonMainQuest", quest: { code: "502003" } }]);
    expect(before).toBeGreaterThan(0);
    expect(after.cards[hero]?.committed).toBe(true);
    expect(after.siege?.at[0]).toBe(1);
    // At Dale (Battle) the committed hero counts its Attack, 12 printed and +1 from Dale (502004:B:2), in place of its 20 Willpower.
    expect(before).toBe(20);
    expect(committedWillpower(after, ctx.cards, 0)).toBe(13);
    expect(committedWillpower(after, ctx.cards, 1 + after.seatCount)).toBe(0);
  });
});

describe("Hold the North and the Gate of Erebor (502006:A:2, 502009:A:2)", () => {
  it("wins the game with 8 progress tokens on Hold the North and fewer enemies in play than stages", () => {
    const hold = idOf(kept, "502006");
    const full = { ...kept, cards: { ...kept.cards, [hold]: { ...kept.cards[hold]!, progress: 8 } } };
    const won = settle({ ...full, window: null }, ctx, []);
    expect(won.stageCleared).toBeTruthy();
    const held = settle({ ...full, window: null, mode: "stopped", cards: { ...full.cards, [hold]: { ...full.cards[hold]!, progress: 7 } } }, ctx, []);
    expect(held.stageCleared).toBeFalsy();
  });

  it("offers the Gate's Response when damage lands on Erebor, and moves the damage to a hero", () => {
    const gate = play(kept, idOf(kept, "502005"), [{ verb: "AddSetAsideToStaging", code: "502009" }]);
    const hit = play(gate, idOf(kept, "502006"), [{ verb: "DamageMainQuest", amount: 2, quest: { code: "502005" } }]);
    const offered = legalIntents(hit, ctx).filter((intent) => intent.type === "Trigger");
    expect(offered.map((intent) => (intent as { effectId: string }).effectId)).toContain("502009:response:2");
    const answered = finish(send({ state: hit, steps: [] }, offered.find((intent) => (intent as { effectId: string }).effectId === "502009:response:2") as PlayerIntent, ctx), ctx).state;
    expect(answered.cards[idOf(answered, "502005")]?.damage).toBe(0);
    expect(answered.seats[0]?.heroes.map((hero) => answered.cards[hero]?.damage).reduce((total, damage) => total + (damage ?? 0), 0)).toBe(2);
  });
});

describe("two players at two stages (alep.west-and-east)", () => {
  it("quests at each stage on its own: the Response of a stage is offered once, to the stage that quested successfully", () => {
    const two = send(start(startScenario(ereborStart(2, 1, "Normal"), ctx)), { type: "Keep" }, ctx);
    const kept2 = send(two, { type: "Keep" }, ctx);
    const erebor = send(kept2, { type: "Choose", optionId: idOf(kept2.state, "502005") }, ctx);
    const dale = send(erebor, { type: "Choose", optionId: idOf(kept2.state, "502004") }, ctx);
    expect(dale.state.siege?.at).toEqual([0, 1]);
    const atCommit = drive({ ctx }, dale, (state) => state.phase === "Quest" && state.mode === "questCommit");
    const first = send(atCommit, { type: "Commit", cardIds: atCommit.state.seats[0]?.heroes ?? [] } as PlayerIntent, ctx);
    const second = send(send(first, { type: "Pass" }, ctx), { type: "Pass" }, ctx);
    const done = drive({ ctx }, second, (state) => state.phase !== "Quest" || state.window?.kind === "response");
    // P1 committed at Erebor; P2 committed nobody at Dale, so Dale does not quest successfully (a stage with no committed Willpower never succeeds).
    const offered = legalIntents(done.state, ctx).filter((intent) => intent.type === "Trigger").map((intent) => (intent as { effectId: string }).effectId);
    expect(offered.some((id) => id.startsWith("502005"))).toBe(true);
    expect(offered.some((id) => id.startsWith("502004:response"))).toBe(false);
  });
});

describe("Archery X of the Easterling Archer (502016:A:1)", () => {
  it("is the stage number of the main quest, totaled at the stage the archer lies at and nowhere else", () => {
    const archer = revealed(kept, "502016");
    const synced = syncConstants(archer.state, ctx);
    expect(archer.state.siege?.stages[3]?.staging).toContain(archer.id);
    expect(archeryTotal({ ...synced, siege: { ...synced.siege!, at: [3, 3] as const } }, ctx.cards, 0)).toBe(2);
    expect(archeryTotal(synced, ctx.cards, 0)).toBe(0);
  });
});

describe("MoveWestOrEast (alep.moves-west-or-east)", () => {
  it("moves the card to the nearest stage in play on that side and does nothing at the end of the line", () => {
    expect(neighborStage(kept, 2, "west")).toBe(1);
    expect(neighborStage(kept, 0, "west")).toBeNull();
    expect(neighborStage(kept, 3, "east")).toBeNull();
    expect(stageIndexes(kept)).toEqual([0, 1, 2, 3]);
    expect(stageHead(kept, 3)).toBe(kept.seatCount + 3);
  });
});

describe("the damage verbs and the abandon check (502007:A:2, alep.abandoning-a-main-quest)", () => {
  it("deals damage to the main quest of a stage and abandons it at 8 plus 1 Per Player: the stage is gone and the quest card lies in the victory display", () => {
    const eastern = idOf(kept, "502002");
    const hit = play(kept, idOf(kept, "502006"), [{ verb: "DamageMainQuest", amount: 9, quest: { code: "502002" } }]);
    expect(hit.cards[eastern]?.zone).toBe("victory");
    expect(hit.siege?.stages[3]?.gone).toBe(true);
    expect(stageIndexes(hit)).toEqual([0, 1, 2]);
  });

  it("deals damage that does not abandon: 8 on a 1 player game stays", () => {
    const eastern = idOf(kept, "502002");
    const hit = play(kept, idOf(kept, "502006"), [{ verb: "DamageMainQuest", amount: 8, quest: { code: "502002" } }]);
    expect(hit.cards[eastern]?.damage).toBe(8);
    expect(hit.cards[eastern]?.zone).toBe("questStage");
  });

  it("loses the game when Erebor is abandoned (502005:B:4)", () => {
    const lost = play(kept, idOf(kept, "502006"), [{ verb: "DamageMainQuest", amount: 9, quest: { code: "502005" } }]);
    expect(lost.lost).toBeTruthy();
  });
});


describe("damage from a card with no stage (502007:A:2, alep.revealing-the-siege-of-erebor)", () => {
  it("reaches Eastern Assault's abandon check: the 2 damage of a Dale card revealed with Dale gone abandons the Eastern Defenses at 8 damage", () => {
    const gone = play(kept, idOf(kept, "502006"), [{ verb: "AbandonMainQuest", quest: { code: "502004" } }]);
    const east = idOf(gone, "502002");
    const primed = { ...gone, cards: { ...gone.cards, [east]: { ...gone.cards[east]!, damage: 8 } } };
    const besieger = revealed(primed, "502010");
    expect(besieger.state.cards[besieger.id]?.zone).toBe("encounterDiscard");
    expect(besieger.state.siege?.stages[3]?.gone).toBe(true);
    expect(besieger.state.cards[east]?.zone).toBe("victory");
  });
});

describe("Eastern Assault's reveal count (502007:A:2)", () => {
  it("is 1 plus the players in the game: an eliminated seat does not count", () => {
    const two = send(send(start(startScenario(ereborStart(2, 1, "Normal"), ctx)), { type: "Keep" }, ctx), { type: "Keep" }, ctx).state;
    expect(siegeRevealSeats(two)).toHaveLength(3);
    const alone = withSeat(two, 1, { ...two.seats[1], eliminated: true });
    expect(siegeRevealSeats(alone)).toHaveLength(2);
  });
});

describe("Iron Hills Reinforcements offers only what can happen (502008:A:2)", () => {
  // The Iron Hills of the stage (0 Erebor, 1 Dale) in the quest commit window where its Action may be played, after `change` on the game at the stage choice; the options its Choose asks.
  const options = (change: (state: ScenarioState) => ScenarioState, stage: number): { options: readonly string[]; at: number } => {
    const base = change(kept);
    const quest = base.siege?.stages[stage]?.quest ?? "";
    const chosen = send({ state: base, steps: [] }, { type: "Choose", optionId: quest }, ctx);
    const atCommit = drive({ ctx }, chosen, (state) => state.phase === "Quest" && state.mode === "questCommit");
    const iron = atCommit.state.siege?.stages[stage]?.staging.find((id) => atCommit.state.cards[id]?.code === "502008") ?? "";
    const offered = legalIntents(atCommit.state, ctx).filter((intent) => intent.type === "Trigger" && intent.cardId === iron && intent.effectId === "502008:action:1");
    const next = send(atCommit, offered[0] as PlayerIntent, ctx).state;
    return { options: next.window?.kind === "choose" ? next.window.options : [], at: next.siege?.stages.findIndex((entry) => entry.staging.includes(iron)) ?? -1 };
  };
  const hurt = (state: ScenarioState): ScenarioState => {
    const id = idOf(state, "502005");
    return { ...state, cards: { ...state.cards, [id]: { ...state.cards[id]!, damage: 2 } } };
  };

  it("moves it east when nothing else can happen at the westmost stage: west and healing are not offered", () => {
    // Erebor holds no damage and no location: east is the only option, taken without asking.
    const atErebor = options((state) => state, 0);
    expect(atErebor.options).toEqual([]);
    expect(atErebor.at).toBe(1);
  });

  it("offers healing once the main quest of its stage holds damage, and west once a stage lies west", () => {
    expect(options(hurt, 0).options).toContain("heal");
    expect(options(hurt, 0).options).not.toContain("west");
    expect(options((state) => state, 1).options).toContain("west");
  });

  it("moves it west when nothing else can happen at the eastmost stage: east is not offered", () => {
    const eastmost = (state: ScenarioState): ScenarioState => ({ ...state, siege: { ...state.siege!, stages: state.siege!.stages.map((stage, index) => (index >= 2 ? { ...stage, gone: true as const } : stage)) } });
    const atDale = options(eastmost, 1);
    expect(atDale.options).toEqual([]);
    expect(atDale.at).toBe(0);
  });
});

describe("the damage limit the table shows (502007:A:2, 502007:B:2)", () => {
  it("is the damage that abandons a main quest: 8 plus 1 per player on Normal, 10 plus 1 on Easy", () => {
    expect(damageLimit(kept, ctx.effects)).toBe(9);
    const easy = send(start(startScenario(ereborStart(1, 1, "Easy"), ctx)), { type: "Keep" }, ctx).state;
    expect(damageLimit(easy, ctx.effects)).toBe(11);
    const eastern = idOf(easy, "502002");
    const edge = play(easy, idOf(easy, "502006"), [{ verb: "DamageMainQuest", amount: 10, quest: { code: "502002" } }]);
    expect(edge.cards[eastern]?.zone).toBe("questStage");
    const over = play(easy, idOf(easy, "502006"), [{ verb: "DamageMainQuest", amount: 11, quest: { code: "502002" } }]);
    expect(over.cards[eastern]?.zone).toBe("victory");
  });
});
