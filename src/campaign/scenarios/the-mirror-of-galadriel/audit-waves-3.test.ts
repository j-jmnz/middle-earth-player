import { expect } from "vitest";

import type { Effect } from "../../../catalog/boundary.ts";
import { hasTrait } from "../../../rules/interpret/conditions.ts";
import { syncConstants } from "../../../rules/interpret/constants.ts";
import { flagged, updateCard } from "../../../rules/core/state.ts";
import type { ScenarioState } from "../../../rules/engine/reduce.ts";
import { lineSpec } from "../../../../test/harness/line-spec.ts";
import { addStandIns, enemyCard, fightEnemy, idOf, legalIntents, legalTargets, opened, send, statOf, tableFromLayout, type Layout, type Run } from "../../../../test/harness/scene-kit.ts";

const ID = "the-mirror-of-galadriel";
const ACTIVE = "505049";
const ACTIVE2 = "505052";
// Dol Guldur Orcs, an Orc enemy of the Core Set with an engagement cost of 10.
const ORC = "01089";
const FACE_B = new Set(["505020", "505043", "505044"]);

function build(layout: Layout, effects: readonly Effect[], extra: readonly string[] = []) {
  const made = tableFromLayout(ID, { mirror: {}, ...layout }, { effects, extra });
  made.cards.set("orc", enemyCard("orc", { traits: ["Orc"], threat: 1, engagementCost: 10, attack: 3, defense: 1, health: 20 }));
  addStandIns(made.cards, ["mild"]);
  let state = made.state;
  for (const card of Object.values(state.cards)) if (FACE_B.has(card.code)) state = updateCard(state, card.id, { face: "B" });
  return { ...made, state: syncConstants(state, made.ctx) };
}


const progressOn = (state: ScenarioState, code: string): number => state.cards[idOf(state, code)]?.progress ?? 0;

// Both heroes quest and the quest is played to its end; a response window of the Ring-lord takes `ring` ("exhaust" or "decline") and is answered by it.
function questThrough(made: ReturnType<typeof build>, ring = "decline"): Run {
  let run = send(opened(made), { type: "Commit", cardIds: [made.hero, made.hero2] }, made.ctx);
  run = send(run, { type: "Pass" }, made.ctx);
  for (let guard = 0; guard < 20 && run.state.phase === "Quest"; guard += 1) {
    const intents = legalIntents(run.state, made.ctx);
    const trigger = intents.find((intent) => intent.type === "Trigger");
    if (run.state.window?.kind === "choose") run = send(run, { type: "Choose", optionId: run.state.window.options.includes(ring) ? ring : (run.state.window.options[0] ?? "") }, made.ctx);
    else if (trigger?.type === "Trigger" && ring === "exhaust") run = send(run, { type: "Trigger", cardId: trigger.cardId, effectId: trigger.effectId }, made.ctx);
    else run = send(run, { type: "Pass" }, made.ctx);
  }
  return run;
}

lineSpec("505020:B:1", "The Ring Comes to Gondor: each character gains the Gondor trait; each character with the printed Gondor trait gets +1 hit point", (effects) => {
  const made = build({ staging: ["505020", "mild"], play: ["01029", "01016"] }, effects, ["01029", "01016"]);
  const gondor = (code: string): boolean => hasTrait(made.state, idOf(made.state, code), "Gondor", made.ctx);
  expect(gondor("dh1")).toBe(true);
  expect(gondor("01016")).toBe(true);
  expect(gondor("01029")).toBe(true);
  // An enemy is no character.
  expect(gondor("mild")).toBe(false);
  // Gondorian Spearman prints Gondor: 1 hit point and 1 more; Snowbourn Scout and the heroes print none: no more.
  expect(statOf(made.state, made.cards, "01029", "hitPoints")).toBe(2);
  expect(statOf(made.state, made.cards, "01016", "hitPoints")).toBe(1);
  expect(statOf(made.state, made.cards, "dh1", "hitPoints")).toBe(6);
});

lineSpec("505020:B:2", "The Ring Comes to Gondor: after a Minas Tirith location is explored, X Threat tokens are placed on the card, X the printed Threat of the location", (effects) => {
  const explored = (active: { code: string; progress: number }) => {
    const made = build({ staging: ["505020"], active }, effects);
    const run = questThrough(made);
    return { run, threat: statOf(run.state, made.cards, "505020", "threat") };
  };
  // Barracks (Minas Tirith, Threat 3) with 1 progress to go is explored.
  const barracks = explored({ code: ACTIVE, progress: 3 });
  expect(barracks.run.state.cards[idOf(barracks.run.state, ACTIVE)]?.zone).not.toBe("activeLocation");
  expect(barracks.threat).toBe(3);
  // A location that is no Minas Tirith location (the stand-in place, Threat 2) is explored: no token.
  const place = explored({ code: "place", progress: 1 });
  expect(place.run.state.cards[idOf(place.run.state, "place")]?.zone).not.toBe("activeLocation");
  expect(place.threat).toBe(0);
});

lineSpec("505043:B:1", "The Dark Lord Beckons: after The One Ring exhausts, 1 Threat token is added to the card", (effects) => {
  // Walls of Rammas is explored: its Response lets the Ring-lord exhaust The One Ring.
  const ringed = (answer: string) => {
    const made = build({ staging: ["505043"], active: { code: "505045", progress: 1 }, attached: [{ code: "505044", to: "dh1" }] }, effects);
    const run = questThrough(made, answer);
    return { run, threat: statOf(run.state, made.cards, "505043", "threat"), exhausted: run.state.cards[idOf(run.state, "505044")]?.exhausted };
  };
  const tired = ringed("exhaust");
  expect(tired.exhausted).toBe(true);
  expect(tired.threat).toBe(1);
  const rested = ringed("decline");
  expect(rested.exhausted).toBe(false);
  expect(rested.threat).toBe(0);
});

lineSpec("505044:B:1", "The One Ring, Corrupted side: the attached enemy gains formidable", (effects) => {
  const table = (phase: Layout["phase"]) => build({ phase, staging: [ORC], attached: [{ code: "505044", to: ORC, encounter: true }] }, effects, [ORC]);
  const made = table("Encounter");
  const orc = idOf(made.state, ORC);
  // Immune to player card effects; its shadow cards are too.
  expect(flagged(made.state, orc, "immuneToPlayerCards")).toBe(true);
  expect(flagged(made.state, orc, "shadowsImmune")).toBe(true);
  // Cannot be engaged and cannot leave the staging area: no optional engagement, no engagement check.
  expect(legalTargets(made.state, { type: "Engage" }, made.ctx)).not.toContain(orc);
  const checked = send(opened(made), { type: "DeclineEngage" }, made.ctx);
  expect(checked.state.cards[orc]?.zone).toBe("staging");
  // Considered engaged with each player: a player attacks it in the staging area.
  const attack = table("PlayerAttacks");
  const run = opened(attack);
  const struck = send(run, { type: "DeclareAttackers", enemyId: idOf(run.state, ORC), attackerIds: [idOf(run.state, "dh1")] }, attack.ctx);
  expect(struck.steps.some((step) => step.kind === "attack")).toBe(true);
  // An enemy with no Ring is engaged by the check, so the Ring is what holds this one.
  const free = build({ phase: "Encounter", staging: [ORC] }, effects, [ORC]);
  const engaged = send(opened(free), { type: "DeclineEngage" }, free.ctx);
  expect(engaged.state.cards[idOf(engaged.state, ORC)]?.zone).toBe("engaged");
});

lineSpec("505057:A:1", "Sauron: X is 10 plus 6 Per Player; Ring attachments cannot exhaust; characters with 0 or 1 printed Willpower gain deserter and lose their Traits", (effects) => {
  const one = build({ staging: ["505057"] }, effects);
  expect(statOf(one.state, one.cards, "505057", "hitPoints")).toBe(16);
  const two = build({ seats: 2, staging: ["505057"] }, effects);
  expect(statOf(two.state, two.cards, "505057", "hitPoints")).toBe(22);
  // Walls of Rammas offers the exhaust of The One Ring (505045:A:1); the Ring does not exhaust, so The Dark Lord Beckons gets no token.
  const made = build({ staging: ["505043", "505057"], active: { code: "505045", progress: 1 }, attached: [{ code: "505044", to: "dh1" }] }, effects);
  const run = questThrough(made, "exhaust");
  expect(run.state.cards[idOf(run.state, "505044")]?.exhausted).toBe(false);
  expect(statOf(run.state, made.cards, "505043", "threat")).toBe(0);
  // Gondorian Spearman (0 Willpower) and Beorn (1) lose their Traits; Beravor (2) keeps them.
  const cast = build({ staging: ["505057"], play: ["01029", "01031", "01012"] }, effects, ["01029", "01031", "01012"]);
  const has = (code: string, trait: string): boolean => hasTrait(cast.state, idOf(cast.state, code), trait, cast.ctx);
  expect(has("01029", "Warrior")).toBe(false);
  expect(has("01031", "Warrior")).toBe(false);
  expect(has("01012", "Ranger")).toBe(true);
});

lineSpec("505057:A:3", "Sauron: when Sauron is destroyed, the players win the game", (effects) => {
  const finished = (damage: number) => {
    const made = build({ phase: "Combat", engaged: [{ code: "505057", damage }] }, effects);
    return send(opened(made), { type: "Pass" }, made.ctx).state;
  };
  // 16 hit points with one player: damage 16 destroys Sauron, damage 15 does not.
  const fallen = finished(16);
  expect(fallen.stageCleared).toBe(true);
  expect(finished(15).stageCleared).toBeFalsy();
});

const heroDamage = (state: ScenarioState, heroId: string): number => state.cards[heroId]?.damage ?? 0;
const attachmentsOf = (state: ScenarioState, hostCode: string) => Object.values(state.cards).filter((card) => card.code === "attachment" && card.host === idOf(state, hostCode) && card.zone !== "discard");

lineSpec("505047:A:2", "Old Guesthouse: Shadow: Retreat 2", (effects) => {
  const fight = fightEnemy((layout: Layout) => build(layout, effects), "505047", "mild", { active: ACTIVE });
  expect(progressOn(fight.run.state, ACTIVE)).toBe(2);
  // A shadow card that is not Old Guesthouse retreats nothing.
  const other = fightEnemy((layout: Layout) => build(layout, effects), "f0", "mild", { active: ACTIVE });
  expect(progressOn(other.run.state, ACTIVE)).toBe(0);
  // The defending player retreats, on their own active location.
  const two = fightEnemy((layout: Layout) => build(layout, effects), "505047", "mild", { seats: 2, active: ACTIVE, engaged: [{ code: "mild", seat: 1 }], mirror: { second: ACTIVE2 } }, { defender: (made) => made.seat1Hero ?? "" });
  expect(progressOn(two.run.state, ACTIVE2)).toBe(2);
  expect(progressOn(two.run.state, ACTIVE)).toBe(0);
});

lineSpec("505049:A:2", "Barracks: Shadow: Discard an attachment you control", (effects) => {
  const fight = fightEnemy((layout: Layout) => build(layout, effects), "505049", "mild", { active: ACTIVE2, attached: [{ code: "attachment", to: "dh1" }] });
  expect(attachmentsOf(fight.run.state, "dh1")).toEqual([]);
  expect(Object.values(fight.run.state.cards).filter((card) => card.code === "attachment")[0]?.zone).toBe("discard");
  // No attachment to discard: the attack goes on (the defender takes 1 damage).
  const bare = fightEnemy((layout: Layout) => build(layout, effects), "505049", "mild", { active: ACTIVE2 });
  expect(heroDamage(bare.run.state, bare.made.hero)).toBe(1);
  // The defending player discards their own attachment, not the other player's.
  const two = fightEnemy((layout: Layout) => build(layout, effects), "505049", "mild", { seats: 2, active: ACTIVE2, engaged: [{ code: "mild", seat: 1 }], attached: [{ code: "attachment", to: "dh1" }, { code: "attachment", to: "dh3" }] }, { defender: (made) => made.seat1Hero ?? "", tweak: (state, made) => state.cards[made.seat1Hero ?? ""] ? Object.values(state.cards).reduce((next, card) => (card.code === "attachment" && card.host === made.seat1Hero ? updateCard(next, card.id, { controller: 1 }) : next), state) : state });
  expect(attachmentsOf(two.run.state, "dh3")).toEqual([]);
  expect(attachmentsOf(two.run.state, "dh1").length).toBe(1);
});

lineSpec("505053:A:3", "Clouds Over Pelennor: Shadow: Attacking enemy gets +1 Attack (+3 Attack instead if you do not have an active location)", (effects) => {
  // The enemy has Attack 3 and the defending hero Defense 2: 1 damage, 2 with +1 Attack, 4 with +3 Attack.
  const damaged = (layout: Layout, defendsSeat1 = false) => {
    const fight = fightEnemy((table: Layout) => build(table, effects), "505053", "mild", layout, defendsSeat1 ? { defender: (made) => made.seat1Hero ?? "" } : {});
    return heroDamage(fight.run.state, defendsSeat1 ? (fight.made.seat1Hero ?? "") : fight.made.hero);
  };
  expect(damaged({ active: ACTIVE })).toBe(2);
  expect(damaged({})).toBe(4);
  // Each player has an active location of their own: the second player has none, the first has one.
  expect(damaged({ seats: 2, active: ACTIVE, engaged: [{ code: "mild", seat: 1 }] }, true)).toBe(4);
  expect(damaged({ seats: 2, active: ACTIVE, engaged: [{ code: "mild", seat: 1 }], mirror: { second: ACTIVE2 } }, true)).toBe(2);
});
