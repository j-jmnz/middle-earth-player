import { describe, expect, it } from "vitest";

import type { Instruction } from "../../../catalog/boundary.ts";
import { drive, fight, finish, idOf, idsOf, legalIntents, opened, questOnto, revealedTop, run, send, statOf, tableFromLayout, where, type Layout, type Run } from "../../../../test/harness/scene-kit.ts";
import { eliminateSeat } from "../../../rules/core/eliminate.ts";
import { settle } from "../../../rules/engine/machine.ts";
import { flagged, type ScenarioState } from "../../../rules/core/state.ts";
import { currentQuestHas } from "../../../rules/families/quest/conditions.ts";
import { stagingThreat } from "../../../rules/quest/quest.ts";
import type { PlayerIntent } from "../../../rules/engine/reduce.ts";

// Rules: alep.river-deck, rr.response, rr.forced, rr.active-location, rr.restricted, rr.player-elimination, rr.in-player-order, mec108.side-quests-in-play (data/rules/entries.json).
// The lines of The Brandywine Pursuit that take more than one moment; each title starts with its line id. The one-moment records are the rows of spec.test.ts.
const table = (layout: Layout = {}) => tableFromLayout("the-brandywine-pursuit", { stage: "310108", phase: "Quest", ...layout });
type Made = ReturnType<typeof table>;
const raft = (resources: number, seat = 0) => ({ code: "310085", resources, seat });
const DROGO_B = "310086~back";
const act = (made: Made, state: ScenarioState, instruction: Instruction, sourceId: string | null = null, seat = 0) => run(made, state, instruction, { seat, sourceId });
const code = (state: ScenarioState, id: string | null | undefined) => (id ? state.cards[id]?.code : undefined);
const triggers = (made: Made, state: ScenarioState, card: string) => legalIntents(state, made.ctx).filter((intent) => intent.type === "Trigger" && state.cards[intent.cardId]?.code === card);
const chooseBy = (...wanted: string[]) => (state: ScenarioState): string => {
  if (state.window?.kind !== "choose") return "";
  const found = state.window.options.find((option) => wanted.includes(option) || wanted.includes(state.cards[option]?.code ?? ""));
  return found ?? state.window.options[0] ?? "";
};
const tokens = (state: ScenarioState, seat = 0) => Object.values(state.cards).find((card) => card.code === "310085" && card.controller === seat)?.resources;

// Both heroes quest with the location active and one progress short of explored, until `stop` holds (a Response of the explored location or of the stage is then on offer).
function exploreUntil(made: Made, stop: (state: ScenarioState) => boolean, state: ScenarioState = opened(made).state): Run {
  const committed = send({ state, steps: [] }, { type: "Commit", cardIds: [made.hero, made.hero2] }, made.ctx);
  return drive(made, committed, stop, chooseBy("dh2"));
}
const offers = (made: Made, card: string) => (state: ScenarioState) => triggers(made, state, card).length > 0;
const use = (made: Made, from: Run, card: string, ...wanted: string[]) => finish(send(from, triggers(made, from.state, card)[0] as PlayerIntent, made.ctx), made.ctx, chooseBy(...wanted));

// Both heroes of the first seat attack the enemy with `code`, from the player attack step.
function strike(made: Made, from: Run, enemy: string): Run {
  return send(from, { type: "DeclareAttackers", enemyId: idOf(from.state, enemy), attackerIds: [made.hero, made.hero2] }, made.ctx);
}

describe("Makeshift Raft", () => {
  it("310085:A:1 has a player at the limit unable to play an ally, and one over it discard down, Drogo last", () => {
    const made = table({ play: [raft(3), { code: "310086" }] });
    const after = drive(made, { state: act(made, opened(made).state, { verb: "BrandywineRemoveRaftTokens", amount: 1 }), steps: [] }, (state) => state.window?.kind !== "choose" && state.stack.length === 0, chooseBy("dh2", "310086"));
    expect(where(after.state, "dh2")).toBe("discard");
    expect(where(after.state, "310086")).toBe("play");
    expect(after.state.lost).toBeFalsy();
  });

  it("310085:A:2 offers 2 tokens after a Brigand engaged with the player dies, and not for a second one in the round", () => {
    const made = table({ phase: "PlayerAttacks", engaged: [{ code: "310099", damage: 3 }, { code: "310097", damage: 2 }], play: [raft(5), "ally", "ally"] });
    const killed = strike(made, opened(made), "310099");
    expect(triggers(made, killed.state, "310085")).toHaveLength(1);
    const after = use(made, killed, "310085");
    expect(tokens(after.state)).toBe(7);
    const allies = idsOf(after.state, "ally");
    // Agile Assailant takes damage from 3 attackers only; one hero is exhausted by now, so the second kill is made by an effect.
    const second = act(made, after.state, { verb: "DamageCard", amount: 9, target: "self" }, idOf(after.state, "310097"));
    expect(allies).toHaveLength(2);
    expect(where(second, "310097")).toBe("encounterDiscard");
    expect(triggers(made, second, "310085")).toHaveLength(0);
    const rat = table({ phase: "PlayerAttacks", engaged: ["310101"], play: [raft(5)] });
    expect(triggers(rat, strike(rat, opened(rat), "310101").state, "310085")).toHaveLength(0);
  });

  it("310085:A:3 removes 2 tokens in a round in which an active location was explored", () => {
    const made = table({ staging: ["310096"], play: [raft(9)], deck: ["f0"] });
    const explored = questOnto(made, opened(made).state, idOf(made.state, "310096"), { progress: 4 });
    const after = drive(made, explored.run, (state) => state.round > explored.run.state.round);
    expect(tokens(after.state)).toBe(7);
  });
});

describe("Drogo Baggins", () => {
  const river = (riverDeck: readonly string[], layout: Layout = {}) => table({ play: [{ code: "310086" }, raft(9), "ally"], active: { code: "310096", progress: 4 }, piles: { riverDeck: [...riverDeck] }, ...layout });
  it("310086:A:1 cancels a revealed Unmapped Falls before anyone discards, and travels to another River card", () => {
    const made = river(["310095", "310096", "310096", "310096"]);
    const offered = exploreUntil(made, offers(made, "310086"));
    const after = use(made, offered, "310086", "ally");
    expect(where(after.state, "ally")).toBe("play");
    expect(where(after.state, DROGO_B)).toBe("staging");
    expect(code(after.state, after.state.activeLocation)).toBe("310096");
    expect(where(after.state, "310095")).toBe("riverDeck");
  });

  it("310095:A:2 reaches Drogo and the other ally when Drogo does not answer the reveal", () => {
    const made = river(["310095"]);
    const passed = exploreUntil(made, (state) => state.window?.kind === "choose" && state.window.options.some((id) => state.cards[id]?.code === "ally"));
    expect(passed.state.window?.kind === "choose" ? passed.state.window.options.map((id) => passed.state.cards[id]?.code).sort() : []).toEqual(["310086", "ally"]);
  });

  it("310086:B:3 loses the game when he leaves play while drowning", () => {
    const made = table({ staging: [{ code: DROGO_B, upgraded: true, damage: 1 }], play: [raft(9)] });
    const after = act(made, opened(made).state, { verb: "DamageCard", amount: 9, target: "self" }, idOf(made.state, DROGO_B));
    expect(after.lost).toBe(true);
  });

  it("310086:B:1 is offered in the refresh phase and takes him back as he was, exhausted or not", () => {
    const made = table({ phase: "Combat", staging: [{ code: DROGO_B, upgraded: true }], play: [raft(9)], exhaustedCards: [DROGO_B] });
    // The characters ready in step 7.2; the one in the staging area keeps his state under no player.
    const refresh = drive(made, opened(made), (state) => triggers(made, state, DROGO_B).length > 0);
    const before = refresh.state.cards[idOf(refresh.state, DROGO_B)]!.exhausted;
    const after = finish(send(refresh, triggers(made, refresh.state, DROGO_B)[0] as PlayerIntent, made.ctx), made.ctx);
    const drogo = after.state.cards[idOf(after.state, "310086")]!;
    expect(drogo).toMatchObject({ zone: "play", controller: 0, face: "A", exhausted: before });
    expect(after.state.cards[idOf(after.state, "dh1")]?.exhausted).toBe(true);
  });

  it("310086:A:2 loses the game when the player who controls him is eliminated", () => {
    const made = table({ seats: 2, play: [{ code: "310086" }, raft(9), raft(9, 1)] });
    const out = settle(eliminateSeat(opened(made).state, 0, []), made.ctx, []);
    expect(out.lost).toBe(true);
  });
});

describe("Girdley Island Shores", () => {
  it("310088:A:2 lets each player put an ally of cost 3 or lower into play in place of the 2 tokens", () => {
    const made = table({ seats: 2, active: { code: "310088", progress: 2 }, play: [raft(5), raft(5, 1)], hand: [{ code: "ally", seat: 0 }] });
    const after = use(made, exploreUntil(made, offers(made, "310088")), "310088", "ally");
    expect(Object.values(after.state.cards).filter((card) => card.code === "ally" && card.zone === "play")).toHaveLength(1);
    expect([tokens(after.state, 0), tokens(after.state, 1)].sort()).toEqual([5, 7]);
  });

  it("310088:A:2 does not offer the ally to a player whose Raft is full", () => {
    const made = table({ active: { code: "310088", progress: 2 }, play: [raft(2)], hand: ["ally"] });
    const after = use(made, exploreUntil(made, offers(made, "310088")), "310088");
    expect(where(after.state, "ally")).toBe("hand");
    expect(tokens(after.state)).toBe(4);
  });
});

describe("the current quest", () => {
  // The side quest as the choice at the start of the quest phase leaves it (families/sidequests/fixture.ts).
  const sideCurrent = (made: Made): ScenarioState => {
    const state = opened(made).state;
    const id = idOf(state, "310107");
    return { ...state, modifiers: [...state.modifiers, { instanceId: id, sourceId: id, stat: "currentQuest", amount: 1, until: "endOfPhase" }] };
  };

  it("310090:A:1 gives battle to a side quest that is the current quest", () => {
    const made = table({ active: "310090", staging: ["310107"] });
    const state = sideCurrent(made);
    expect(currentQuestHas(state, "battle", made.ctx.cards)).toBe(true);
    expect(flagged(state, "table", "currentQuestBattle")).toBe(true);
    const none = table({ active: "310096", staging: ["310107"] });
    expect(currentQuestHas(sideCurrent(none), "battle", none.ctx.cards)).toBe(false);
  });

  it("310095:A:1 gives siege to a side quest that is the current quest", () => {
    const made = table({ active: "310095", staging: ["310107"] });
    expect(currentQuestHas(sideCurrent(made), "siege", made.ctx.cards)).toBe(true);
    const none = table({ active: "310096", staging: ["310107"] });
    expect(currentQuestHas(sideCurrent(none), "siege", none.ctx.cards)).toBe(false);
  });

  it("310107:A:3 offers 2 tokens to each player when Unravelling Ropes is defeated", () => {
    const made = table({ staging: [{ code: "310107", progress: 9 }], play: [raft(5)] });
    const state = sideCurrent(made);
    const after = use(made, exploreUntil(made, offers(made, "310107"), state), "310107");
    expect(tokens(after.state)).toBe(7);
  });
});

describe("Dangerous Rapids and Tumultuous Waters", () => {
  it("310091:A:2 does not count the Threat twice while the card is in the staging area", () => {
    const made = table({ staging: ["310091"] });
    const state = opened(made).state;
    const before = stagingThreat(state, made.ctx.cards);
    const after = act(made, state, { verb: "Choose", who: "firstPlayer", options: [] });
    expect(stagingThreat(after, made.ctx.cards)).toBe(before);
    const committed = send(opened(made), { type: "Commit", cardIds: [made.hero] }, made.ctx);
    const answered = finish(send(committed, { type: "Pass" }, made.ctx), made.ctx, chooseBy("threat"));
    const quested = answered.steps.find((step) => step.kind === "quest");
    expect(quested?.kind === "quest" ? quested.threat : before).toBe(before);
  });

  it("310091:A:2 finds a treachery and resolves its When Revealed", () => {
    const made = table({ active: "310091", deck: ["f0", "310096", "310104"], play: [raft(5)] });
    const committed = send(opened(made), { type: "Commit", cardIds: [made.hero] }, made.ctx);
    const after = finish(send(committed, { type: "Pass" }, made.ctx), made.ctx, chooseBy("treachery", "progress"));
    expect(flagged(after.state, "table", "brandywineNoLocationProgress")).toBe(true);
  });

  it("310094:A:2 asks for each character that commits: 1 damage or 1 less Willpower", () => {
    const made = table({ active: "310094" });
    const committed = send(opened(made), { type: "Commit", cardIds: [made.hero, made.hero2] }, made.ctx);
    let asked = 0;
    const after = finish(committed, made.ctx, () => (asked++ === 0 ? "damage" : "willpower"));
    expect(asked).toBe(2);
    const heroes = [after.state.cards[made.hero]!, after.state.cards[made.hero2]!];
    expect(heroes.map((hero) => hero.damage).sort()).toEqual([0, 1]);
    expect([made.hero, made.hero2].map((id) => statOf(after.state, made.ctx.cards, after.state.cards[id]!.code, "willpower")).sort()).toEqual([1, 2]);
  });
});

describe("Sandbank", () => {
  // Enough allies to beat the Threat of the two copies.
  const ALLIES = Array.from({ length: 6 }, () => "ally");
  const banks = (progress: number, layout: Layout = {}) => table({ active: "310096", staging: [{ code: "310103", progress }, "310103"], ...layout });
  const onActive = (made: Made, amount: number) => run(made, opened(made).state, { verb: "PlaceProgressOn", target: "activeLocation", amount }, { seat: 0 });
  const bankProgress = (state: ScenarioState) => idsOf(state, "310103").map((id) => state.cards[id]!.progress);

  it("310103:A:1 asks the first player which copy takes the progress when the two differ", () => {
    const made = banks(2);
    const asked = onActive(made, 2);
    expect(asked.window?.kind).toBe("choose");
    const fresh = idsOf(asked, "310103")[1]!;
    const after = finish({ state: asked, steps: [] }, made.ctx, () => fresh);
    expect(bankProgress(after.state)).toEqual([2, 2]);
    expect(after.state.cards[after.state.activeLocation!]?.progress).toBe(0);
  });

  it("310103:A:1 asks nothing when the two copies hold the same", () => {
    const made = banks(0);
    const after = onActive(made, 2);
    expect(after.window?.kind).not.toBe("choose");
    expect(bankProgress(after).sort()).toEqual([0, 2]);
  });

  it("310103:A:1 puts what the chosen copy leaves on the other, then on the active location", () => {
    const made = banks(4);
    const asked = onActive(made, 7);
    const full = idsOf(asked, "310103")[0]!;
    const after = finish({ state: asked, steps: [] }, made.ctx, () => full);
    expect(where(after.state, "310103")).not.toBeUndefined();
    expect(after.state.cards[after.state.activeLocation!]?.progress).toBe(1);
  });

  it("310103:A:1 asks the same of quest progress", () => {
    const made = banks(2, { play: ALLIES });
    const committed = send(opened(made), { type: "Commit", cardIds: [made.hero, made.hero2, ...idsOf(made.state, "ally")] }, made.ctx);
    const quested = drive(made, committed, (state) => state.window?.kind === "choose");
    expect(quested.state.window?.kind).toBe("choose");
    const after = finish(quested, made.ctx, () => idsOf(quested.state, "310103")[1]!);
    expect(bankProgress(after.state)).toEqual([2, 4]);
  });

  it("310103:A:1 bars travel to it and an effect that switches it to active", () => {
    const made = table({ active: "310096", staging: ["310103"], phase: "Travel" });
    const switched = act(made, opened(made).state, { verb: "MakeActive", random: true });
    expect(where(switched, "310103")).toBe("staging");
    expect(code(switched, switched.activeLocation)).toBe("310096");
    const free = table({ staging: ["310103"], phase: "Travel" });
    expect(legalIntents(opened(free).state, free.ctx).some((intent) => intent.type === "Travel")).toBe(false);
  });

  it("310103:A:2 is not offered while Enraged Swans bars progress on locations", () => {
    const made = table({ staging: ["310103"], deck: ["310104"] });
    expect(triggers(made, opened(made).state, "310103")).toHaveLength(1);
    const barred = revealedTop(made, "310104");
    expect(flagged(barred, "table", "brandywineNoLocationProgress")).toBe(true);
    expect(triggers(made, { ...barred, ...{ mode: "questCommit" as const, window: { kind: "pass" as const } } }, "310103")).toHaveLength(0);
  });
});

describe("enemy attacks", () => {
  const combat = (enemy: string, play: Layout["play"], attached: Layout["attached"] = []) => {
    const made = table({ phase: "Encounter", engaged: [enemy], play: [raft(9), ...(play ?? [])], attached, deck: ["f0", "f0", "f0"] });
    const fought = fight(made, opened(made), (state) => state.phase === "Combat" && state.pendingAttack == null && state.window?.kind === "playerAttack", { defender: "dh1" });
    return { made, fought };
  };

  it("310100:A:2 discards an Item from the defending character, or the character when it has none", () => {
    // Skin for Item: Steward of Gondor is an attachment with no Item Trait; Blade of Gondolin (01039) is an Item.
    const made = tableFromLayout("the-brandywine-pursuit", { stage: "310108", phase: "Encounter", engaged: ["310100"], play: [raft(9)], attached: [{ code: "01039", to: "dh1" }] }, { extra: ["01039"] });
    const fought = fight(made, opened(made), (state) => state.phase === "Combat" && state.pendingAttack == null && state.window?.kind === "playerAttack", { defender: "dh1" });
    expect(where(fought.state, "01039")).toBe("discard");
    expect(where(fought.state, "dh1")).toBe("heroes");
    const bare = combat("310100", []);
    expect(where(bare.fought.state, "dh1")).toBe("discard");
  });

  it("310101:A:2 has Withywindle Rats attack two more times in the combat phase, with no shadow card", () => {
    const made = table({ phase: "Encounter", engaged: ["310101"], play: [raft(9)], deck: ["f0", "f0", "f0"] });
    const fought = fight(made, opened(made), (state) => state.phase === "Combat" && state.pendingAttack == null && state.window?.kind === "playerAttack");
    expect(fought.steps.filter((step) => step.kind === "strike")).toHaveLength(3);
    expect(fought.state.encounterDeck).toHaveLength(3);
  });

  it("310102:A:2 takes the Beaver's damage off the Raft and leaves the character unhurt", () => {
    const made = table({ phase: "Encounter", engaged: ["310102"], play: [raft(9)] });
    const fought = fight(made, opened(made), (state) => state.phase === "Combat" && state.pendingAttack == null && state.window?.kind === "playerAttack");
    expect(tokens(fought.state)).toBe(8);
    expect([made.hero, made.hero2].map((id) => fought.state.cards[id]!.damage)).toEqual([0, 0]);
  });
});

describe("shadow cards and treacheries", () => {
  it("310104:A:2 takes the damage from the defending player's Raft, whoever the enemy is engaged with then", () => {
    const made = table({ seats: 2, phase: "Encounter", engaged: [{ code: "310099", seat: 1 }], deck: ["310104", "f0", "f0"], play: [raft(9), raft(9, 1)] });
    const fought = fight(made, opened(made), (state) => state.pendingAttack == null && flagged(state, idOf(state, "310099"), "brandywineDamageCostsRaft"));
    const moved = act(made, fought.state, { verb: "DamageCard", amount: 2, target: "self" }, idOf(fought.state, "310099"));
    expect([tokens(moved, 0), tokens(moved, 1)]).toEqual([9, 7]);
  });

  it("310105:A:1 raises the Threat by 3, sinks the active location and travels to the next River card", () => {
    const made = table({ active: "310096", piles: { riverDeck: ["310092", "310094"] } });
    const after = revealedTop(made, "310105");
    expect(code(after, after.activeLocation)).toBe("310092");
    expect(where(after, "310096")).toBe("riverDeck");
    expect(stagingThreat(after, made.ctx.cards)).toBe(3);
  });

  it("310105:A:1 keeps the 3 Threat until the end of the phase only", () => {
    const made = table({ piles: { riverDeck: ["310092"] } });
    const revealed = revealedTop(made, "310105");
    const next = drive(made, { state: { ...revealed, mode: "questCommit", window: { kind: "pass" } }, steps: [] }, (state) => state.phase !== "Quest");
    expect(stagingThreat(next.state, made.ctx.cards)).toBe(0);
  });

  it("310105:A:1 reveals the next card into the staging area while the immune Girdley Island Shores is active", () => {
    const made = table({ active: "310088", piles: { riverDeck: ["310092"] } });
    const after = revealedTop(made, "310105");
    expect(code(after, after.activeLocation)).toBe("310088");
    expect(where(after, "310092")).toBe("staging");
  });

  it("310102:A:1 lets no player declare a defender against Zealous Beaver", () => {
    const made = table({ phase: "Combat", engaged: ["310102"] });
    const attacked = drive(made, opened(made), (state) => state.window?.kind === "defense");
    expect(() => send(attacked, { type: "DeclareDefender", defenderId: made.hero }, made.ctx)).toThrow();
  });
});

describe("the River in stages 1 and 2", () => {
  it("310108:B:1 travels at once to the next River location when the active one is explored", () => {
    const made = table({ active: { code: "310096", progress: 4 }, play: [raft(9)], piles: { riverDeck: ["310092"] } });
    const after = exploreUntil(made, (state) => code(state, state.activeLocation) === "310092");
    expect(code(after.state, after.state.activeLocation)).toBe("310092");
    expect(where(after.state, "310096")).toBe("victory");
  });
});

describe("the stages that count the victory display", () => {
  const stageAfter = (stage: string, victory: readonly string[]) => {
    const made = table({ stage, staging: ["310096"], victory: [...victory], deck: ["f0", "f0"] });
    const state = opened(made).state;
    const staged = act(made, state, { verb: "PlaceProgressOn", target: "self", amount: 9 }, idOf(state, "310096"));
    const done = drive(made, { state: staged, steps: [] }, (next) => next.stack.length === 0 && (next.pendingEvents ?? []).length === 0);
    return code(done.state, done.state.questStage);
  };

  it("310108:B:3 advances when a location explored in the staging area is the third", () => {
    expect(stageAfter("310108", ["310089", "310090"])).toBe("310109");
    expect(stageAfter("310108", ["310089"])).toBe("310108");
  });

  it("310109:B:3 advances when a location explored in the staging area is the sixth", () => {
    expect(stageAfter("310109", ["310089", "310090", "310091", "310092", "310093"])).toBe("310110");
    expect(stageAfter("310109", ["310089", "310090", "310091", "310092"])).toBe("310109");
  });
});

describe("the Ruffians beside the River", () => {
  it("307044:A:1 gives Sneering Snooper the Threat of the River location that is active", () => {
    const made = table({ active: "310091", staging: ["307044"] });
    expect(statOf(opened(made).state, made.ctx.cards, "307044", "threat")).toBe(5);
  });
});

describe("Battle at Sarn Ford", () => {
  const brigands = ["310097", "310097", "310098", "310098", "310099", "310099"];
  const arrive = (layout: Layout = {}) => {
    const made = table({ stage: "310109", staging: ["310096"], victory: ["310089", "310090", "310091", "310092", "310093"], engaged: ["310099", ...(layout.engaged ?? [])], play: [raft(9), { code: "310086" }], setAside: ["310087"], deck: brigands.slice(0, 5), attached: layout.attached ?? [] });
    const explored = questOnto(made, opened(made).state, idOf(made.state, "310096"), { progress: 4 });
    const done = drive(made, explored.run, (state) => state.window?.kind !== "choose" && state.stack.length === 0 && code(state, state.questStage) === "310110");
    return { made, done };
  };

  it("310110:A:1 ends the phase, clears the table, deals 1 damage for the Brigand discarded and engages 3 Brigands", () => {
    const { done } = arrive();
    const state = done.state;
    expect(state.seats[0]!.engaged).toHaveLength(3);
    expect(code(state, state.activeLocation)).toBe("310087");
    expect(where(state, "310085")).toBe("removed");
    expect(where(state, "310086")).toBe("play");
    expect(["dh1", "dh2", "310086"].reduce((sum, one) => sum + state.cards[idOf(state, one)]!.damage, 0)).toBe(1);
    expect(state.phase).not.toBe("Quest");
  });

  it("310110:A:1 discards Burly Bouncer and its facedown location without revealing it", () => {
    const { done } = arrive({ engaged: ["307047"], attached: [{ code: "310103", to: "307047", encounter: true }] });
    // Both go to the discard pile and back into the encounter deck; the Bouncer, a Brigand, may be dealt again.
    expect(where(done.state, "310103")).toMatch(/encounterDeck|encounterDiscard/);
    expect(done.state.cards[idOf(done.state, "307047")]?.attachments).toEqual([]);
  });

  it("310110:B:1 begins the next round at the encounter phase, with no resource, planning or quest phase", () => {
    const made = table({ stage: "310110", phase: "Combat", staging: ["310101"] });
    const next = drive(made, opened(made), (state) => state.round > made.state.round && state.window != null);
    expect(next.state.phase).toBe("Encounter");
    expect(next.state.seats[0]!.hand).toHaveLength(0);
  });

  it("310087:A:2 turns a Brigand's removal of raft tokens into damage on a hero", () => {
    const made = table({ stage: "310110", phase: "Combat", active: "310087", engaged: ["310099"], deck: ["f0", "f0"] });
    const after = fight(made, opened(made), (state) => state.round > made.state.round, { defender: "dh1" });
    const state = after.state;
    // Torch Wielder's attack of 2 on a Defense of 2 does none; its end of round removal is 1.
    expect(state.seats[0]!.heroes.reduce((sum, id) => sum + state.cards[id]!.damage, 0)).toBe(1);
  });

  it("310110:B:3 is not won while an enemy lies in the staging area", () => {
    const made = table({ stage: "310110", phase: "Combat", staging: ["310101"] });
    const next = drive(made, opened(made), (state) => state.phase !== "Combat");
    expect(next.state.stageCleared).toBeFalsy();
  });
});
