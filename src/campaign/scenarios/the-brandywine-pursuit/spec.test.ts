// Rules: alep.river-deck, rr.forced, rr.response, rr.shadow-effects, rr.lasting-effects (data/rules/entries.json).
import { expect } from "vitest";

import { lineSpec } from "../../../../test/harness/line-spec.ts";
import { drive, idOf, opened, resolveRecords, send, tableFromLayout } from "../../../../test/harness/scene-kit.ts";
import { addModifier } from "../../../rules/core/modified-stat.ts";
import { announce, attack, answer, cardSpecs, count, damageOn, endPhase, endRound, exhausted, flag, handCount, progressOn, quest, resolve, resourcesOn, respond, stagingThreat, threat, won, zone, type Row } from "../../../../test/harness/card-spec.ts";

// Card specs for The Brandywine Pursuit (fell-summer part 6): one row for each record whose behaviour needs a game moment. The multi-step lines are in rules.test.ts beside this file.
const DROGO_B = "310086~back";
const raft = (tokens: number) => ({ code: "310085", resources: tokens });
const DROWNING = { staging: [{ code: DROGO_B, upgraded: true as const }], play: [raft(9)] };

const ROWS: readonly Row[] = [
  { line: "310085:A:3", layout: { play: [raft(5)] }, act: endRound, expect: resourcesOn("310085", 4) },
  { line: "310086:B:2", layout: DROWNING, act: endRound, expect: damageOn(DROGO_B, 1) },
  { line: "310087:A:1", layout: { stage: "310110", active: "310087", engaged: ["310097"], phase: "Combat" }, act: endPhase, expect: flag("table", "shadowCardsImmune") },
  { line: "310088:A:1", layout: { active: "310088" }, act: endPhase, expect: flag("310088", "immuneToCardEffects") },
  { line: "310088:A:2", name: "2 tokens on a Raft", layout: { active: { code: "310088", progress: 2 }, play: [raft(5)] }, act: [quest("success"), respond("310088")], expect: resourcesOn("310085", 7) },
  { line: "310089:A:1", layout: { active: "310089", staging: ["310097"] }, act: endPhase, expect: { expect: "stat", code: "310097", name: "engagementCost", value: 0 } },
  { line: "310089:A:2", layout: { deck: ["310106", "310097", "310105"] }, act: resolve("310089", "whenRevealed"), expect: [zone("310097", "staging"), zone("310106", "encounterDiscard")] },
  { line: "310090:A:1", layout: { active: "310090" }, act: endPhase, expect: flag("table", "currentQuestBattle") },
  { line: "310090:A:2", name: "raises threat by 5", act: [resolve("310090", "whenRevealed"), answer("threat")], expect: threat(33) },
  { line: "310091:A:1", layout: { hand: ["filler", "filler"] }, act: resolve("310091", "whenRevealed"), expect: handCount(1) },
  { line: "310091:A:2", name: "adds its Threat", layout: { active: "310091" }, act: [announce("stagingStepBegins"), answer("threat")], expect: stagingThreat(5) },
  { line: "310092:A:1", layout: { active: "310092" }, act: endPhase, expect: [flag("dh1", "loseSentinel"), flag("dh1", "loseRanged")] },
  { line: "310092:A:2", name: "exhausts the character chosen", act: [resolve("310092", "whenRevealed"), answer("exhaust"), answer("dh2")], expect: exhausted("dh2") },
  { line: "310093:A:1", layout: { active: "310093", staging: ["310100"] }, act: endPhase, expect: flag("310100", "cannotTakeDamage") },
  { line: "310093:A:2", layout: { deck: ["310106", "310101", "310105"] }, act: resolve("310093", "whenRevealed"), expect: [zone("310101", "staging"), zone("310106", "encounterDiscard")] },
  { line: "310094:A:1", layout: { deck: ["310103", "310101"] }, act: resolve("310094", "whenRevealed"), expect: [zone("310103", "staging"), zone("310101", "encounterDeck")] },
  { line: "310095:A:1", layout: { active: "310095" }, act: endPhase, expect: flag("table", "brandywineCurrentQuestSiege") },
  { line: "310095:A:2", layout: { play: ["ally"] }, act: resolve("310095", "whenRevealed"), expect: zone("ally", "discard") },
  { line: "310096:A:1", layout: { play: [raft(5)] }, act: resolve("310096", "whenRevealed"), expect: resourcesOn("310085", 4) },
  { line: "310096:A:2", layout: { active: "310096", play: [raft(5)] }, act: announce("beginningOfPhase"), expect: resourcesOn("310085", 4) },
  { line: "310097:A:1", layout: { engaged: ["310097"], phase: "Combat" }, act: endPhase, expect: flag("310097", "needsAttackers") },
  { line: "310097:A:2", layout: { play: [raft(5)] }, act: [attack("310099", { shadow: "310097" }), endPhase], expect: resourcesOn("310085", 4) },
  // 5 Attack on an ally with 1 Defense and 2 hit points: 2 excess.
  { line: "310098:A:1", layout: { play: [raft(9), "ally"] }, act: [attack("310098"), { act: "defend", with: "ally" }], expect: resourcesOn("310085", 7) },
  { line: "310098:A:2", name: "the shadow counts the excess again", layout: { play: [raft(9), "ally"] }, act: [attack("310098", { shadow: "310098" }), { act: "defend", with: "ally" }], expect: resourcesOn("310085", 5) },
  // 1 for the Forced, 1 for the Raft's own at the end of the round.
  { line: "310099:A:1", layout: { play: [raft(5)], engaged: ["310099"] }, act: endRound, expect: resourcesOn("310085", 3) },
  { line: "310099:A:2", name: "a token in place of a character", layout: { play: [raft(5)] }, act: [attack("f0", { shadow: "310099" }), answer("raft")], expect: resourcesOn("310085", 4) },
  { line: "310100:A:1", layout: { engaged: ["310100"], phase: "Combat" }, act: endPhase, expect: flag("310100", "noShadowDealt") },
  { line: "310101:A:1", layout: { engaged: ["310101"], phase: "Encounter" }, act: endPhase, expect: flag("310101", "noShadowDealt") },
  { line: "310101:A:3", act: attack("310099", { shadow: "310101" }), expect: [damageOn("310099", 1), damageOn("dh1", 1)] },
  { line: "310102:A:1", layout: { engaged: ["310102"], phase: "Encounter" }, act: endPhase, expect: flag("310102", "noShadowDealt") },
  { line: "310103:A:2", name: "progress equal to the Attack", layout: { staging: ["310103"] }, act: respond("310103"), expect: [progressOn("310103", 2), exhausted("dh1")] },
  { line: "310104:A:1", name: "damage to each committed character", layout: { committed: ["dh1", "dh2"] }, act: [resolve("310104", "whenRevealed"), answer("damage")], expect: [damageOn("dh1", 1), damageOn("dh2", 1)] },
  { line: "310105:A:2", name: "tokens equal to the active location's Threat", layout: { active: "310096", play: [raft(5)] }, act: [attack("f0", { shadow: "310105" }), answer("raft")], expect: resourcesOn("310085", 3) },
  { line: "310106:A:1", name: "2 tokens", layout: { play: [raft(5)] }, act: [resolve("310106", "whenRevealed"), answer("raft")], expect: resourcesOn("310085", 3) },
  { line: "310106:A:2", layout: { play: [raft(5)] }, act: attack("f0", { shadow: "310106" }), expect: [resourcesOn("310085", 3), zone("f0", "encounterDiscard")] },
  { line: "310107:A:2", layout: { play: [raft(5)], staging: ["310107"] }, act: endRound, expect: resourcesOn("310085", 2) },
  { line: "310108:A:1", layout: { setAside: ["310085", "310086", "310089", "310090", "310091", "310092", "310093", "310094", "310095", "310096"], deck: ["310105", "310097"] }, act: resolve("310108", "setup", "310108"), expect: [zone("310085", "play"), resourcesOn("310085", 15), zone("310086", "play"), count("310097", "staging", 1), zone("310105", "encounterDiscard"), count("310089", "riverDeck", 1)] },
  { line: "310108:B:2", layout: { deck: ["f0", "310097"] }, act: endPhase, expect: zone("310097", "staging") },
  { line: "310109:A:1", layout: { stage: "310109", play: [raft(5)], deck: ["310105", "310097"] }, act: resolve("310109", "whenRevealed", "310109"), expect: [resourcesOn("310085", 7), zone("310097", "staging")] },
  { line: "310109:B:1", layout: { stage: "310109", active: { code: "310096", progress: 4 }, piles: { riverDeck: ["310092"] } }, act: quest("success"), expect: [zone("310096", "victory"), zone("310092", "activeLocation")] },
  { line: "310109:B:2", layout: { stage: "310109", deck: ["f0", "310097"] }, act: endPhase, expect: zone("310097", "staging") },
  { line: "310109:B:3", layout: { stage: "310109", active: { code: "310096", progress: 4 }, victory: ["310089", "310090", "310091", "310092", "310093"], deck: ["310097", "310097", "310097"] }, act: quest("success"), expect: zone("310110", "questStage") },
  { line: "310110:B:2", layout: { stage: "310110", phase: "Combat", engaged: ["310100"], discard: ["310105"] }, act: endPhase, expect: { expect: "deckCount", value: 1 } },
  { line: "310110:B:3", layout: { stage: "310110", phase: "Combat" }, act: endPhase, expect: won },
];

cardSpecs("the-brandywine-pursuit", ROWS);

const PURSUIT = "the-brandywine-pursuit";

// Siege: the quest is made with Defense, which the hero has 5 more of than Willpower. The progress goes on Unmapped Falls, the active location.
lineSpec("310095:A:1", "the heroes quest with Defense while Unmapped Falls is active", (effects) => {
  const made = tableFromLayout(PURSUIT, { stage: "310108", phase: "Quest", active: "310095", play: [raft(9)], deck: ["f0", "f0"] }, { effects });
  const state = opened(made).state;
  const hero = idOf(state, "dh1");
  const stout = addModifier(state, hero, hero, "defense", 1, "endOfRound");
  const committed = send(opened(made, stout), { type: "Commit", cardIds: [hero] }, made.ctx);
  const quested = drive(made, committed, (current) => current.phase !== "Quest");
  const resolved = quested.steps.find((step) => step.kind === "quest");
  expect(resolved?.kind === "quest" ? resolved.willpower : 0).toBe(3);
});

// The shadow card on an engaged enemy, as a player card's effect that discards shadow cards (08143) finds it at Sarn Ford.
lineSpec("310087:A:1", "a player card's effect cannot discard a shadow card", (effects) => {
  const made = tableFromLayout(PURSUIT, { stage: "310110", phase: "Encounter", active: "310087", engaged: ["310099"], deck: ["f0", "f0"] }, { effects, extra: ["08143"] });
  const attacked = drive(made, opened(made), (state) => state.window?.kind === "defense").state;
  const enemy = idOf(attacked, "310099");
  const shadow = attacked.cards[enemy]?.shadowId;
  expect(shadow).toBeTruthy();
  const done = resolveRecords(attacked, made.ctx, "08143", "action").state;
  expect(done.cards[enemy]?.shadowId).toBe(shadow);
});

// Agile Assailant has 2 Defense and 3 hit points: two heroes of 2 Attack do it no damage, a third attacker does.
lineSpec("310097:A:1", "takes combat damage only from 3 or more attackers", (effects) => {
  const struck = (attackers: readonly string[]): number => {
    const made = tableFromLayout(PURSUIT, { stage: "310110", phase: "PlayerAttacks", engaged: ["310097"], play: ["ally"] }, { effects });
    const state = opened(made).state;
    const enemy = idOf(state, "310097");
    const ended = send(opened(made, state), { type: "DeclareAttackers", enemyId: enemy, attackerIds: attackers.map((code) => idOf(state, code)) }, made.ctx);
    const done = drive(made, ended, (current) => current.pendingStrike == null);
    return done.steps.reduce((sum, step) => (step.kind === "damage" && step.targetId === enemy ? sum + step.amount : sum), 0);
  };
  expect(struck(["dh1", "dh2"])).toBe(0);
  expect(struck(["dh1", "dh2", "ally"])).toBeGreaterThan(0);
});
