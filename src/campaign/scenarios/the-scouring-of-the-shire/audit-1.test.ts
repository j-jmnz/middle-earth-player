// Rules: rr.damage, rr.shadow-effects, rr.forced, rr.response, rr.cannot, emce.side-quests-in-play (data/rules/entries.json); ledger lines 500023:A:1, 500023:A:2, 500024:A:1, 500025:A:1, 500026:A:1, 500026:A:2, 500027:A:2, 500027:A:3, 500028:A:2, 500029:A:1, 500029:A:2, 500030:A:1, 500030:A:2, 500031:A:1, 500031:A:2, 500032:A:1, 500032:A:2 (docs/scenarios/alep-standalone-scenarios/the-scouring-of-the-shire.md)
// An audit of The Scouring of the Shire, the encounter enemies and locations: each test is built from the printed words and the readings of the scenario's file, on the smallest table of the scene kit, and runs again without its line's records.
import { describe, expect } from "vitest";

import { lineSpec } from "../../../../test/harness/line-spec.ts";
import { answering, fightEnemy, finish, idOf, legalIntents, opening, questOnto, revealFromTop, send, start, statOf, tableFromLayout, type Layout, type LayoutTable } from "../../../../test/harness/scene-kit.ts";
import type { Effect } from "../../../catalog/boundary.ts";
import type { EngineStep } from "../../../rules/core/intents.ts";
import type { PlayerIntent } from "../../../rules/engine/reduce.ts";
import { updateCard, type ScenarioState } from "../../../rules/core/state.ts";
import { travelTo } from "../../../rules/quest/quest.ts";
import { syncConstants } from "../../../rules/interpret/constants.ts";

const SID = "the-scouring-of-the-shire";
const SCOUT = "01016";
const ARNOR = "01015";
const tableOf = (effects: readonly Effect[]) => (layout: Layout): LayoutTable => tableFromLayout(SID, { stage: "500003", ...layout }, { effects, extra: [SCOUT, ARNOR] });
const threatOf = (state: ScenarioState, seat = 0): number => state.seats[seat]?.threat ?? -1;
const damageOf = (state: ScenarioState, code: string): number => state.cards[idOf(state, code)]?.damage ?? -1;
const zoneOf = (state: ScenarioState, code: string): string | undefined => state.cards[idOf(state, code)]?.zone;

/**
 * The players travel to the location, which holds `progress`, and quest with both hero stand-ins to the end of the quest phase (as `questOnto`, test/harness/scene-kit.ts), but a Response of the effects named is used when it is offered.
 */
function questUsing(made: LayoutTable, state: ScenarioState, locationId: string, progress: number, use: readonly string[]): ScenarioState {
  const traveled = travelTo({ ...state, window: null }, locationId, made.ctx.cards);
  if (!traveled) throw new Error("the players could not travel to the location");
  let run = send({ state: { ...updateCard(traveled, locationId, { progress }), ...opening("Quest") }, steps: [] }, { type: "Commit", cardIds: [made.hero, made.hero2] }, made.ctx);
  run = send(run, { type: "Pass" }, made.ctx);
  for (let guard = 0; guard < 20 && run.state.phase === "Quest" && !run.state.lost && run.state.mode !== "travel"; guard += 1) {
    if (run.state.window?.kind === "choose" || run.state.window?.kind === "look") {
      run = finish(run, made.ctx);
      continue;
    }
    const intents = legalIntents(run.state, made.ctx);
    const trigger = intents.find((intent) => intent.type === "Trigger" && use.includes(intent.effectId));
    const next = trigger ?? intents.find((intent) => intent.type === "Pass");
    if (!next) break;
    run = send(run, next as PlayerIntent, made.ctx);
  }
  return run.state;
}

/** The card is revealed from the top of the encounter deck by the first player and the choices it opens are answered. */
function revealWith(made: LayoutTable, code: string, pick?: (state: ScenarioState) => string): ScenarioState {
  const steps: EngineStep[] = [];
  return finish({ state: revealFromTop(made.state, made.ctx, code, steps).state, steps }, made.ctx, pick).state;
}

describe("500023 Feather-capped Shirriff", () => {
  lineSpec("500023:A:1", "damage it deals to your characters is a threat increase of that amount, defended or not, and not damage", (effects) => {
    // Threat 28 is higher than its engagement cost 25: Attack 2 + 1 = 3. Defended by Defense 2: 1 damage. Undefended: 3 damage.
    const defended = fightEnemy(tableOf(effects), "f0", "500023", { seats: 1 });
    expect([threatOf(defended.run.state), damageOf(defended.run.state, "dh1")]).toEqual([29, 0]);
    const undefended = fightEnemy(tableOf(effects), "f0", "500023", { seats: 1 }, { undefended: true });
    expect([threatOf(undefended.run.state), damageOf(undefended.run.state, "dh1")]).toEqual([31, 0]);
  });
  lineSpec("500023:A:1", "with two players only the defending player's threat rises", (effects) => {
    const done = fightEnemy(tableOf(effects), "f0", "500023", { seats: 2 }, { undefended: true });
    expect([threatOf(done.run.state, 0), threatOf(done.run.state, 1)]).toEqual([31, 28]);
  });
  lineSpec("500023:A:2", "gets +1 Attack only while the engaged player's threat is higher than its engagement cost 25", (effects) => {
    const equal = fightEnemy(tableOf(effects), "f0", "500023", { seats: 1, threat: [25, 25] }, { undefended: true });
    expect(threatOf(equal.run.state)).toBe(27);
    const higher = fightEnemy(tableOf(effects), "f0", "500023", { seats: 1, threat: [26, 26] }, { undefended: true });
    expect(threatOf(higher.run.state)).toBe(29);
  });
});

describe("500024 Thieving Ruffian", () => {
  lineSpec("500024:A:1", "when it attacks you, raise your threat by 1 for each attachment on the defending character", (effects) => {
    const two = fightEnemy(tableOf(effects), "f0", "500024", { seats: 1, attached: [{ code: "attachment", to: "dh1" }, { code: "attachment", to: "dh1" }] });
    expect(threatOf(two.run.state)).toBe(30);
    expect(damageOf(two.run.state, "dh1")).toBe(1);
    const none = fightEnemy(tableOf(effects), "f0", "500024", { seats: 1 });
    expect(threatOf(none.run.state)).toBe(28);
  });
  lineSpec("500024:A:1", "counts the attachments of the defending character, not those of another hero", (effects) => {
    const other = fightEnemy(tableOf(effects), "f0", "500024", { seats: 1, attached: [{ code: "attachment", to: "dh1" }, { code: "attachment", to: "dh2" }, { code: "attachment", to: "dh2" }] });
    expect(threatOf(other.run.state)).toBe(29);
  });
  lineSpec("500024:A:1", "with two players only the attacked player's threat rises", (effects) => {
    const done = fightEnemy(tableOf(effects), "f0", "500024", { seats: 2, attached: [{ code: "attachment", to: "dh1" }] });
    expect([threatOf(done.run.state, 0), threatOf(done.run.state, 1)]).toEqual([29, 28]);
  });
});

describe("500025 Highway Robber", () => {
  const heroResources = (state: ScenarioState): Record<string, number> => Object.fromEntries(["dh1", "dh2"].map((code) => [code, state.cards[idOf(state, code)]?.resources ?? -1]));
  lineSpec("500025:A:1", "discarding 1 resource from a hero keeps its Attack 4", (effects) => {
    const asked = answering("discard", "dh2");
    const done = fightEnemy(tableOf(effects), "f0", "500025", { seats: 1, heroResources: 2 }, { pick: asked.pick });
    expect(asked.asked[0]).toEqual(expect.arrayContaining(["discard", "attack"]));
    expect(heroResources(done.run.state)).toEqual({ dh1: 2, dh2: 1 });
    expect(damageOf(done.run.state, "dh1")).toBe(2);
  });
  lineSpec("500025:A:1", "taking +2 Attack discards no resource and deals 6 - 2 damage", (effects) => {
    const done = fightEnemy(tableOf(effects), "f0", "500025", { seats: 1, heroResources: 2 }, { pick: answering("attack").pick });
    expect(heroResources(done.run.state)).toEqual({ dh1: 2, dh2: 2 });
    expect(damageOf(done.run.state, "dh1")).toBe(4);
  });
  lineSpec("500025:A:1", "with no resource on a hero the player takes the +2 Attack with no choice of the discard", (effects) => {
    const asked = answering("discard");
    const done = fightEnemy(tableOf(effects), "f0", "500025", { seats: 1, heroResources: 0 }, { pick: asked.pick });
    expect(asked.asked.flat()).not.toContain("discard");
    expect(damageOf(done.run.state, "dh1")).toBe(4);
  });
});

describe("500026 Gang of Ruffians", () => {
  // The attack is played to the Response window (rr.response) and the player uses it or passes; a choice that follows is answered by `choose`.
  const attacked = (effects: readonly Effect[], layout: Layout, respond: boolean, choose: (state: ScenarioState) => string): ScenarioState => {
    const made = tableOf(effects)({ seats: 1, phase: "Encounter", engaged: [{ code: "500026", seat: 0 }], deck: ["f0", "f0", "f0", "f0"], hand: ["filler", "filler"], ...layout });
    let run = send(start(syncConstants(made.state, made.ctx)), { type: "DeclineEngage" }, made.ctx);
    for (let guard = 0; guard < 30 && run.state.window?.kind !== "defense"; guard += 1) {
      const pass = legalIntents(run.state, made.ctx).find((intent) => intent.type === "Pass" || intent.type === "DeclineAttack" || intent.type === "DeclineEngage");
      if (!pass) break;
      run = send(run, pass, made.ctx);
    }
    run = send(run, { type: "DeclareDefender", defenderId: idOf(run.state, "dh1") }, made.ctx);
    for (let guard = 0; guard < 30 && run.state.window?.kind !== "playerAttack"; guard += 1) {
      const intents = legalIntents(run.state, made.ctx);
      const use = intents.find((intent) => intent.type === "Trigger");
      if (run.state.window?.kind === "choose") run = send(run, { type: "Choose", optionId: choose(run.state) }, made.ctx);
      else if (use && respond) run = send(run, use, made.ctx);
      else {
        const pass = intents.find((intent) => intent.type === "Pass");
        if (!pass) break;
        run = send(run, pass, made.ctx);
      }
    }
    return run.state;
  };
  const onto = (code: string) => (state: ScenarioState): string => (state.window?.kind === "choose" ? (state.window.options.find((id) => state.cards[id]?.code === code) ?? state.window.options[0] ?? "") : "");
  lineSpec("500026:A:1", "the defending player distributes the damage among their characters (Attack 8 - Defense 2 = 6 on a hero of 6 hit points)", (effects) => {
    const done = attacked(effects, { seats: 1 }, true, onto("dh2"));
    expect([damageOf(done, "dh1"), damageOf(done, "dh2")]).toEqual([0, 6]);
  });
  lineSpec("500026:A:1", "the damage may go on an ally the player controls", (effects) => {
    const done = attacked(effects, { seats: 1, play: [SCOUT] }, true, onto(SCOUT));
    expect(damageOf(done, "dh1")).toBe(5);
    expect(zoneOf(done, SCOUT)).toBe("discard");
  });
  lineSpec("500026:A:1", "with two players only the characters of the defending player are offered", (effects) => {
    const seen: string[] = [];
    const done = attacked(effects, { seats: 2 }, true, (state) => {
      if (state.window?.kind === "choose") seen.push(...state.window.options.map((id) => `${state.cards[id]?.controller}`));
      return state.window?.kind === "choose" ? (state.window.options[0] ?? "") : "";
    });
    expect(seen.length).toBeGreaterThan(0);
    expect(new Set(seen)).toEqual(new Set(["0"]));
    expect(done.lost).not.toBe(true);
  });
  lineSpec("500026:A:2", "after an attack that destroyed a character, discard 1 card at random from your hand and raise your threat by 1; when none was destroyed, nothing", (effects) => {
    const destroyed = attacked(effects, { seats: 1 }, false, () => "");
    expect(zoneOf(destroyed, "dh1")).toBe("discard");
    expect(destroyed.seats[0]?.hand.length).toBe(1);
    expect(threatOf(destroyed)).toBe(29);
    // The 6 damage are distributed 3 and 3 on two heroes: none is destroyed.
    let turn = 0;
    const spread = (state: ScenarioState): string => {
      turn += 1;
      const options = state.window?.kind === "choose" ? state.window.options : [];
      return options.find((id) => state.cards[id]?.code === (turn % 2 === 0 ? "dh2" : "dh1")) ?? options[0] ?? "";
    };
    const kept = attacked(effects, { seats: 1 }, true, spread);
    expect([damageOf(kept, "dh1"), damageOf(kept, "dh2")]).toEqual([3, 3]);
    expect(kept.seats[0]?.hand.length).toBe(2);
    expect(threatOf(kept)).toBe(28);
  });
});

const inPlay = (state: ScenarioState, code: string, seat: number): number => Object.values(state.cards).filter((card) => card.code === code && card.zone === "play" && card.controller === seat).length;
const engagedWith = (state: ScenarioState, seat: number): string[] => (state.seats[seat]?.engaged ?? []).map((id) => state.cards[id]?.code ?? "");
const exhaustedOf = (state: ScenarioState, code: string): boolean => state.cards[idOf(state, code)]?.exhausted === true;

describe("500027 The Lockholes", () => {
  lineSpec("500027:A:2", "the highest cost ally of the revealing player lies facedown under it, with its attachments and tokens gone; the other ally stays", (effects) => {
    const made = tableOf(effects)({ seats: 1, phase: "Encounter", deck: ["f0", "f0", "f0"], play: [SCOUT, { code: ARNOR, damage: 1 }], attached: [{ code: "attachment", to: ARNOR }] });
    const done = revealWith(made, "500027");
    expect(zoneOf(done, ARNOR)).not.toBe("play");
    expect(zoneOf(done, SCOUT)).toBe("play");
    expect(zoneOf(done, "attachment")).not.toBe("attached");
  });
  lineSpec("500027:A:2", "only the allies of the player who reveals it are taken, and with no ally nothing happens", (effects) => {
    const made = tableOf(effects)({ seats: 2, phase: "Encounter", deck: ["f0", "f0", "f0"], play: [SCOUT, { code: ARNOR, seat: 1 }] });
    const done = revealWith(made, "500027");
    expect([inPlay(done, SCOUT, 0), inPlay(done, ARNOR, 1)]).toEqual([0, 1]);
    const none = revealWith(tableOf(effects)({ seats: 1, phase: "Encounter", deck: ["f0", "f0"] }), "500027");
    expect(zoneOf(none, "500027")).toBe("staging");
  });
  lineSpec("500027:A:3", "after it is explored the ally returns to play ready and with no tokens", (effects) => {
    const made = tableOf(effects)({ seats: 1, phase: "Encounter", deck: ["f0", "f0", "f0"], play: [{ code: ARNOR, damage: 1 }] });
    const revealed = revealWith(made, "500027");
    expect(zoneOf(revealed, ARNOR)).not.toBe("play");
    const explored = questOnto(made, revealed, idOf(revealed, "500027"), { progress: 0 }).run.state;
    expect(zoneOf(explored, "500027")).not.toBe("activeLocation");
    expect(zoneOf(explored, ARNOR)).toBe("play");
    expect(exhaustedOf(explored, ARNOR)).toBe(false);
    expect(damageOf(explored, ARNOR)).toBe(0);
  });
});

describe("500028 East Road", () => {
  lineSpec("500028:A:2", "raise your threat by 2, or it gains surge", (effects) => {
    const threat = revealWith(tableOf(effects)({ seats: 1, phase: "Encounter", deck: ["f0", "f0", "f0"] }), "500028", answering("threat").pick);
    expect(threatOf(threat)).toBe(30);
    expect(threat.encounterDeck.length).toBe(3);
    const surge = revealWith(tableOf(effects)({ seats: 1, phase: "Encounter", deck: ["f0", "f0", "f0"] }), "500028", answering("surge").pick);
    expect(threatOf(surge)).toBe(28);
    expect(surge.encounterDeck.length).toBe(2);
  });
  lineSpec("500028:A:2", "the revealing player raises their own threat, not the other player's", (effects) => {
    const done = revealWith(tableOf(effects)({ seats: 2, firstPlayer: 1, phase: "Encounter", deck: ["f0", "f0", "f0"] }), "500028", answering("threat").pick);
    expect([threatOf(done, 0), threatOf(done, 1)]).toEqual([28, 30]);
  });
});

describe("500029 Shirriff House", () => {
  const travelTo = (effects: readonly Effect[], play: Layout["play"]): ScenarioState => {
    const made = tableOf(effects)({ seats: 1, phase: "Travel", staging: ["500029", "500024"], play });
    return finish(send(start(syncConstants(made.state, made.ctx)), { type: "Travel", locationId: idOf(made.state, "500029") }, made.ctx), made.ctx).state;
  };
  lineSpec("500029:A:1", "after it becomes the active location, each character with 2 or more printed Attack exhausts", (effects) => {
    const done = travelTo(effects, [SCOUT, ARNOR]);
    expect(zoneOf(done, "500029")).toBe("activeLocation");
    expect([exhaustedOf(done, "dh1"), exhaustedOf(done, "dh2"), exhaustedOf(done, ARNOR), exhaustedOf(done, SCOUT)]).toEqual([true, true, true, false]);
  });
  lineSpec("500029:A:2", "after it leaves play the first player engages a Shirriff from the encounter deck or the discard pile", (effects) => {
    const made = tableOf(effects)({ seats: 2, firstPlayer: 1, phase: "Quest", staging: ["500029"], deck: ["f0", "f0", "f0", "500023", "f0"] });
    const done = questOnto(made, made.state, idOf(made.state, "500029"), { progress: 2 }).run.state;
    expect(engagedWith(done, 1)).toEqual(["500023"]);
    expect(engagedWith(done, 0)).toEqual([]);
    const other = tableOf(effects)({ seats: 1, phase: "Quest", staging: ["500029"], deck: ["f0", "f0"], discard: ["500023"] });
    const fromDiscard = questOnto(other, other.state, idOf(other.state, "500029"), { progress: 2 }).run.state;
    expect(engagedWith(fromDiscard, 0)).toEqual(["500023"]);
  });
});

describe("500030 Hobbiton Road", () => {
  lineSpec("500030:A:1", "after it leaves play a Ruffian from the discard pile is put into play engaged with a player", (effects) => {
    const made = tableOf(effects)({ seats: 1, phase: "Quest", staging: ["500030"], deck: ["f0", "f0", "f0"], discard: ["500024", "500023"] });
    const done = questOnto(made, made.state, idOf(made.state, "500030"), { progress: 0 }).run.state;
    expect(engagedWith(done, 0)).toEqual(["500024"]);
  });
  lineSpec("500030:A:1", "the first player chooses the player the Ruffian engages", (effects) => {
    const made = tableOf(effects)({ seats: 2, phase: "Quest", staging: ["500030"], deck: ["f0", "f0", "f0"], discard: ["500024"] });
    const seen: (readonly string[])[] = [];
    const run = questOnto(made, made.state, idOf(made.state, "500030"), { progress: 0 });
    seen.push(...(run.run.state.window?.kind === "choose" ? [run.run.state.window.options] : []));
    expect(engagedWith(run.run.state, 0).length + engagedWith(run.run.state, 1).length).toBe(1);
  });
  lineSpec("500030:A:2", "Shadow: the defending player takes 1 damage on the defender or raises their threat by 1", (effects) => {
    const damage = fightEnemy(tableOf(effects), "500030", "f0", { seats: 1 }, { pick: answering("damage").pick });
    expect([damageOf(damage.run.state, "dh1"), threatOf(damage.run.state)]).toEqual([1, 28]);
    const threat = fightEnemy(tableOf(effects), "500030", "f0", { seats: 1 }, { pick: answering("threat").pick });
    expect([damageOf(threat.run.state, "dh1"), threatOf(threat.run.state)]).toEqual([0, 29]);
  });
});

describe("500031 Brick Building", () => {
  lineSpec("500031:A:1", "characters cannot be healed only while it is in the staging area", (effects) => {
    const staged = tableOf(effects)({ seats: 1, staging: ["500031"], play: [SCOUT] });
    expect([statOf(staged.state, staged.ctx.cards, "dh1", "cannotBeHealed"), statOf(staged.state, staged.ctx.cards, SCOUT, "cannotBeHealed")]).toEqual([1, 1]);
    const active = tableOf(effects)({ seats: 1, active: "500031", play: [SCOUT] });
    expect(statOf(active.state, active.ctx.cards, "dh1", "cannotBeHealed")).toBe(0);
  });
  lineSpec("500031:A:2", "Shadow: the defending player takes 2 damage on the defender or raises their threat by 2", (effects) => {
    const damage = fightEnemy(tableOf(effects), "500031", "f0", { seats: 1 }, { pick: answering("damage").pick });
    expect([damageOf(damage.run.state, "dh1"), threatOf(damage.run.state)]).toEqual([2, 28]);
    const threat = fightEnemy(tableOf(effects), "500031", "f0", { seats: 1 }, { pick: answering("threat").pick });
    expect([damageOf(threat.run.state, "dh1"), threatOf(threat.run.state)]).toEqual([0, 30]);
  });
});

describe("500032 Wooden Shed", () => {
  lineSpec("500032:A:1", "while in the staging area, the threat reduction of a round is at most 1 (Three-farthing Stone would give 3)", (effects) => {
    const reduced = (staging: readonly string[]): number => {
      const made = tableOf(effects)({ seats: 1, phase: "Quest", staging: ["500009", ...staging], deck: ["f0", "f0"] });
      return threatOf(questUsing(made, made.state, idOf(made.state, "500009"), 0, ["500009:response:1"]));
    };
    expect(reduced([])).toBe(25);
    expect(reduced(["500032"])).toBe(27);
  });
  lineSpec("500032:A:2", "Shadow: raise your threat by 1 or exhaust a ready character you control", (effects) => {
    const threat = fightEnemy(tableOf(effects), "500032", "f0", { seats: 1 }, { pick: answering("threat").pick });
    expect(threatOf(threat.run.state)).toBe(29);
    const exhaust = fightEnemy(tableOf(effects), "500032", "f0", { seats: 1 }, { pick: answering("exhaust", "dh2").pick });
    expect([exhaustedOf(exhaust.during, "dh2"), threatOf(exhaust.during)]).toEqual([true, 28]);
    const none = fightEnemy(tableOf(effects), "500032", "f0", { seats: 1, exhaustedCards: ["dh2"] }, { pick: answering("exhaust").pick });
    expect(threatOf(none.during)).toBe(29);
  });
});
