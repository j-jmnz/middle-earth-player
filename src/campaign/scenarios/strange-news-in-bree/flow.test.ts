// Rules: rr.forced, rr.quest-advancement, rr.winning-the-game, rr.response, alep.turncoat-characters (data/rules/entries.json). The quest cards' lines, and the way from stage 2 to the win: the Town turns over at 3A, Tribute to Gaur turns into Wolfsbane Jack, and Bree's side comes back up.
import { describe, expect } from "vitest";

import { lineSpec } from "../../../../test/harness/line-spec.ts";
import { codesIn, finish, idOf, legalIntents, opened, opening, resolveRecords, run as step, send, zoneOf, type Run } from "../../../../test/harness/scene-kit.ts";
import { updateCard } from "../../../rules/core/state.ts";
import { announce, bree, card, TOWN, threatOf, type Made } from "./kit.ts";

const SCHEMES = ["308012", "308013", "308014", "308015", "308016", "308017"];
const town = (progress = 8) => ({ code: TOWN, progress });
const stageOf = (state: Parameters<typeof card>[0]) => (state.questStage ? state.cards[state.questStage]?.code : undefined);

/** Stage 2B with 2 Scheme quests in the victory display and Thieves in the Night about to be defeated. */
const lastScheme = (effects: Parameters<typeof bree>[0], victory = ["308012", "308013"], progress = 8) => bree(effects, { stage: "308035", victory, staging: ["308017", town(progress), "308022", "308019"], setAside: ["308020"] });
const defeatScheme = (made: Made, state = made.state): Run => finish({ state: step(made, state, { verb: "PlaceProgressOnNamed", name: "Thieves in the Night", amount: 8 }), steps: [] }, made.ctx);

describe("308035 Creeping Shadow", () => {
  lineSpec("308035:A:1", "a Scheme quest, Orc-eyes, and each player lowers their threat or heals while Bree holds the town", (effects) => {
    const made = bree(effects, { stage: "308035", staging: [town(8)], setAside: ["308019", ...SCHEMES] });
    const piled = resolveRecords(made.state, made.ctx, "308034", "setup", idOf(made.state, "308019")).state;
    const after = resolveRecords(piled, made.ctx, "308035", "whenRevealed", idOf(piled, "308035"), () => "threat").state;
    expect([zoneOf(after, "308019"), codesIn(after, "staging").filter((code) => SCHEMES.includes(code)).length, threatOf(after)]).toEqual(["staging", 1, 25]);
    const hurt = updateCard(piled, idOf(piled, "dh1"), { damage: 3 });
    const healed = resolveRecords(hurt, made.ctx, "308035", "whenRevealed", idOf(hurt, "308035"), (state) => (state.window?.kind === "choose" ? (state.window.options.includes("heal") ? "heal" : state.window.options[0]!) : "")).state;
    expect([card(healed, "dh1").damage, threatOf(healed)]).toEqual([0, 28]);
  });

  lineSpec("308035:B:1", "each combat, the first player takes Orc-eyes' attack or each player raises their threat by 2", (effects) => {
    const made = bree(effects, { stage: "308035", seats: 2, staging: ["308019"] });
    const combat = (option: string) => {
      let run: Run = { state: { ...made.state, ...opening("Encounter") }, steps: [] };
      for (let guard = 0; guard < 3 && run.state.window?.kind === "optionalEngage"; guard += 1) run = send(run, { type: "DeclineEngage" }, made.ctx);
      for (let guard = 0; guard < 8 && run.state.window?.kind !== "choose"; guard += 1) run = send(run, legalIntents(run.state, made.ctx).find((intent) => intent.type === "Pass") ?? { type: "Pass" }, made.ctx);
      return send(run, { type: "Choose", optionId: option }, made.ctx).state;
    };
    const taken = combat("threat");
    // No enemy is engaged, so the round goes on to the refresh, which adds 1.
    expect([threatOf(taken, 0), threatOf(taken, 1)]).toEqual([31, 31]);
    const attacked = combat("attack");
    expect([attacked.pendingAttack?.seat, attacked.pendingAttack?.enemyId]).toEqual([0, idOf(attacked, "308019")]);
  });

  lineSpec("308035:B:2", "a defeated Scheme quest brings the next, and the third brings stage 3", (effects) => {
    const dealt = bree(effects, { stage: "308035", victory: ["308012"], staging: ["308017", town(5)], setAside: ["308014", "308015", "308016", "308013"] });
    const piled = step(dealt, dealt.state, { verb: "FormPile", pile: "sideQuests", codes: ["308013", "308014", "308015", "308016"] });
    const next = defeatScheme(dealt, piled).state;
    expect([stageOf(next), codesIn(next, "sideQuestDeck").length]).toEqual(["308035", 3]);
    const third = lastScheme(effects);
    expect(stageOf(defeatScheme(third).state)).toBe("308036");
  });
});

describe("308036 The Final Plot", () => {
  lineSpec("308036:A:1", "the Bree side loses all its progress and turns over before Tribute to Gaur arrives", (effects) => {
    const made = bree(effects, { stage: "308036", staging: [town(8), "308022"], setAside: ["308020"] });
    const after = resolveRecords(made.state, made.ctx, "308036", "whenRevealed", idOf(made.state, "308036")).state;
    expect([card(after, TOWN).face, card(after, TOWN).progress, zoneOf(after, "308020")]).toEqual(["B", 4, "staging"]);
    expect(codesIn(after, "staging")).toContain("308022~back");
  });

  lineSpec("308036:B:2", "a player with no non-unique enemy gets a Wolf-cult enemy, and a turned ally counts", (effects) => {
    const made = bree(effects, { stage: "308036", seats: 2, staging: [], engaged: [{ code: "308019", seat: 0 }], deck: ["308024", "307041", "307040"] });
    const after = announce(made, made.state, "endOfRound").state;
    expect([after.seats[0]?.engaged.length, after.seats[1]?.engaged.map((id) => after.cards[id]?.code)]).toEqual([2, ["307040"]]);
    const turned = bree(effects, { stage: "308036", engaged: [{ code: "01013", seat: 0 }], deck: ["307041"] }, ["01013"]);
    const kept = opened(turned, updateCard(turned.state, idOf(turned.state, "01013"), { code: "01013~turned" })).state;
    expect(announce(turned, kept, "endOfRound").state.seats[0]?.engaged).toHaveLength(1);
  });

  lineSpec("308036:B:3", "Bree's side up at stage 3 wins the game", (effects) => {
    const made = bree(effects, { stage: "308036", staging: [{ code: TOWN, progress: 8, upgraded: true }] });
    const before = made.state;
    expect(before.stageCleared).toBeFalsy();
    const after = step(made, before, { verb: "BreeFlipTown" }, { sourceId: idOf(before, TOWN) });
    expect(after.stageCleared).toBe(true);
  });
});

describe("the way from stage 2 to the win", () => {
  lineSpec("308036:B:3", "third Scheme, 3A, Tribute, Jack, the Town filled and its Response", (effects) => {
    const made = lastScheme(effects);
    // The third Scheme quest is defeated: stage 3, the Bree side empties and turns over, Tribute arrives.
    let run = defeatScheme(made);
    expect([stageOf(run.state), card(run.state, TOWN).face, card(run.state, TOWN).progress, zoneOf(run.state, "308020")]).toEqual(["308036", "B", 4, "staging"]);
    // The Town fills but cannot turn over while Tribute to Gaur is in play.
    run = { state: step(made, run.state, { verb: "PlaceProgressOnNamed", name: "Control the Town", amount: 20 }), steps: [] };
    expect(legalIntents(run.state, made.ctx).some((intent) => intent.type === "Trigger")).toBe(false);
    expect([card(run.state, TOWN).face, card(run.state, TOWN).progress]).toEqual(["B", 24]);
    run = finish({ state: step(made, run.state, { verb: "PlaceProgressOnNamed", name: "Tribute to Gaur", amount: 8 }), steps: [] }, made.ctx);
    expect([card(run.state, "308020~back").zone, card(run.state, "308020~back").controller, run.state.stageCleared ?? false]).toEqual(["play", 0, false]);
    run = { state: step(made, run.state, { verb: "PlaceProgressOnNamed", name: "Control the Town", amount: 1 }), steps: [] };
    const response = legalIntents(run.state, made.ctx).filter((intent) => intent.type === "Trigger");
    expect(response).toHaveLength(1);
    const won = finish(send(run, response[0]!, made.ctx), made.ctx).state;
    expect([card(won, TOWN).face, card(won, TOWN).progress, won.stageCleared, won.lost ?? false]).toEqual(["A", 6, true, false]);
  });
});
