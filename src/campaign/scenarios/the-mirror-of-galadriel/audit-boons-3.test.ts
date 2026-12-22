// Rules: alep.faq-the-mirror-of-galadriel-the-one-ring, alep.the-mirror-of-galadriel-modular, alep.the-mirror-of-galadriel-retreat, alep.the-mirror-of-galadriel-turncoat, alep.turncoat-characters (data/rules/entries.json); ledger lines 505020:A:1, 505043:A:1, 505043:B:2, 505044:A:2, 505044:A:3, 505044:B:2, 505044:B:3, 505057:A:2, 505058:A:1, 505058:A:2, 505059:A:1, 505059:A:2, 505060:A:1, 505060:A:2, 505061:A:1.
// An audit of The Mirror of Galadriel (card-audit), The One Ring, its Setups and Sauron's treacheries: each test is built from the printed words, the rule spans and the scenario's readings (docs/scenarios/alep-standalone-scenarios/the-mirror-of-galadriel.md), on the smallest table of the scene kit. A line's test runs again without the line's records and must fail there (`lineSpec`).
import { describe, expect } from "vitest";
import { lineSpec } from "../../../../test/harness/line-spec.ts";
import { fightEnemy, finish, idOf, legalTargets, opened, opening, resolveRecords, revealFromTop, send } from "../../../../test/harness/scene-kit.ts";
import { pick } from "../../../../test/harness/pick.ts";
import type { ScenarioState } from "../../../rules/core/state.ts";
import { updateCard } from "../../../rules/core/state.ts";
import { RING, STAGE_1, TOWER, runUntil, progressOn, tableOf, triggerAction } from "./audit-boons-kit.ts";

const GONDOR_SET = ["505045", "505046", "505047"];
// The Setup of The Ring Comes to Gondor as the Scenario's Setup leaves the table: the objective is set aside, The One Ring lies in the staging area, the Gondor set lies out of play.
const gondor = (effects: Parameters<typeof tableOf>[0], layout: Parameters<ReturnType<typeof tableOf>>[0], answer?: (state: ScenarioState) => string) => {
  const made = tableOf(effects)({ phase: "Planning", setAside: ["505020", ...GONDOR_SET], staging: [RING], mirror: { log: [[]] }, ...layout });
  const run = resolveRecords(made.state, made.ctx, "505020", "setup", idOf(made.state, "505020"), answer, false);
  return { made, ...run };
};
const ringHost = (state: ScenarioState): string | undefined => {
  const ring = Object.values(state.cards).find((card) => card.code === RING);
  return ring?.host ? state.cards[ring.host]?.code : undefined;
};

describe("505020:A:1 The Ring Comes to Gondor, Setup", () => {
  lineSpec("505020:A:1", "The One Ring is attached to a Gondor hero, Tempting side up, the Gondor set becomes the encounter deck and the objective flips into the staging area", (effects) => {
    const done = gondor(effects, { seats: 1, heroes: ["02095", "01012"] });
    expect(ringHost(done.state)).toBe("02095");
    const ring = done.state.cards[idOf(done.state, RING)]!;
    expect(ring.face).toBe("up");
    expect(ring.zone).toBe("attached");
    expect(Object.values(done.state.cards).filter((card) => card.zone === "encounterDeck").map((card) => card.code).sort()).toEqual(GONDOR_SET);
    const objective = done.state.cards[done.id]!;
    expect([objective.zone, objective.face]).toEqual(["staging", "B"]);
  });
  lineSpec("505020:A:1", "with no Gondor hero the first player chooses any hero; with two Gondor heroes the first player chooses between them", (effects) => {
    const asked: string[][] = [];
    const none = gondor(effects, { seats: 1, heroes: ["01012"] }, (state) => {
      if (state.window?.kind !== "choose") return "";
      asked.push(state.window.options.map((option) => state.cards[option]?.code ?? option));
      return pick("01012")(state);
    });
    expect(asked[0]?.sort()).toEqual(["01012", "dh1", "dh2"]);
    expect(ringHost(none.state)).toBe("01012");
    const two: string[][] = [];
    const both = gondor(effects, { seats: 2, firstPlayer: 1, heroes: ["02095", { code: "02095", seat: 1 }], mirror: { log: [[], []] } }, (state) => {
      if (state.window?.kind !== "choose") return "";
      two.push([String(state.window.seat), ...state.window.options.map((option) => state.cards[option]?.code ?? option)]);
      return state.window.options[0] ?? "";
    });
    expect(two[0]).toEqual(["1", "02095", "02095"]);
    expect(ringHost(both.state)).toBe("02095");
  });
});
describe("505044 The One Ring", () => {
  // The doubling reaches any number of the hero's text box (rr.cost): Boromir's "Raise your threat by 1" is a cost, and 1 chosen is paid as 2 (reading in docs/scenarios, The One Ring).
  lineSpec("505044:A:3", "a number in the hero's cost can be the one doubled: Boromir raises his player's threat by 2 for his Action", (effects) => {
    const raised = (to: string, ring: string): number => {
      const done = gondor(effects, { seats: 1, heroes: ["02095", "01012"] }, (state) => (state.window?.kind === "choose" && state.window.options.includes(ring) ? ring : pick(to)(state)));
      const tired = updateCard(done.state, idOf(done.state, "02095"), { exhausted: true });
      return (triggerAction(done.made, tired, "02095", "02095:action:1").seats[0]?.threat ?? 0) - (tired.seats[0]?.threat ?? 0);
    };
    expect(raised("double1", "double1")).toBe(2);
    expect(raised("double2", "double2")).toBe(1);
  });
  lineSpec("505044:A:3", "when it attaches, a value of the hero's text is doubled while it stays: Beravor draws 4 cards in place of 2", (effects) => {
    const draw = (to: string): number => {
      const done = gondor(effects, { seats: 1, heroes: ["01012"], deckOf: ["01016", "01016", "01016", "01016", "01016", "01016"] }, pick(to));
      const state = triggerAction(done.made, done.state, "01012", "01012:action:1", pick("seat:0"));
      return Object.values(state.cards).filter((card) => card.zone === "hand").length;
    };
    expect(draw("01012")).toBe(4);
    // The Ring on another hero leaves Beravor's text as printed.
    expect(draw("dh1")).toBe(2);
  });
});
// The Ring Comes to Gondor's Setup puts The One Ring on a hero (Beravor, 01012, of the first seat); then Sauron is revealed: Give Me the Ring (505043:B:2) turns the Ring-lord and puts the Ring on Sauron, Claimed side up.
const sauronRevealed = (effects: Parameters<typeof tableOf>[0], layout: Parameters<ReturnType<typeof tableOf>>[0] = {}, ringOn = "01012"): ReturnType<typeof gondor> & { revealed: ScenarioState } => {
  const done = gondor(effects, { seats: 1, heroes: ["01012"], staging: [RING, { code: "505043", upgraded: true }], deck: ["f0"], ...layout }, pick(ringOn));
  const steps: Parameters<typeof revealFromTop>[3] = [];
  const revealed = finish({ state: revealFromTop({ ...done.state, mode: "stopped" }, done.made.ctx, "505057", steps).state, steps }, done.made.ctx).state;
  return { ...done, revealed };
};
describe("505057:A:2 Sauron, When Revealed and 505043:B:2 Give Me the Ring", () => {
  lineSpec("505057:A:2", "Sauron's When Revealed triggers Give Me the Ring: the Ring-lord gains turncoat (an enemy engaged with its player) and The One Ring goes to Sauron, Claimed side up", (effects) => {
    const { revealed } = sauronRevealed(effects);
    const ring = revealed.cards[idOf(revealed, RING)]!;
    expect([ring.face, ring.zone, revealed.cards[ring.host ?? ""]?.code]).toEqual(["B", "attached", "505057"]);
    expect(Object.values(revealed.cards).filter((card) => card.code.startsWith("01012~") && card.zone === "engaged").length).toBe(1);
  });
  lineSpec("505043:B:2", "Give Me the Ring turns the Ring-lord only, the hero that bore the Ring, and not the other heroes of the player", (effects) => {
    const { revealed } = sauronRevealed(effects);
    expect(Object.values(revealed.cards).filter((card) => card.code.includes("~")).map((card) => card.code.split("~")[0])).toEqual(["01012"]);
    expect(Object.values(revealed.cards).filter((card) => card.zone === "heroes" && card.controller === 0).map((card) => card.code).sort()).toEqual(["dh1", "dh2"]);
  });
  lineSpec("505043:B:2", "with two players the Ring-lord is the bearer of the other player: that hero turns and engages that player", (effects) => {
    const { revealed } = sauronRevealed(effects, { seats: 2, heroes: [{ code: "01012", seat: 1 }], mirror: { log: [[], []] } });
    const turned = Object.values(revealed.cards).filter((card) => card.code.includes("~"));
    expect(turned.map((card) => [card.code.split("~")[0], card.zone, card.controller])).toEqual([["01012", "engaged", 1]]);
  });
});
describe("505044:B:2 The One Ring, Claimed side", () => {
  // Éowyn (145002) gets +9 Attack from one card effect (her Action) and attacks Sauron with the stand-in hero dh2 (Attack 2); Sauron's Defense is 10, so the damage it takes is the total Attack less 10.
  lineSpec("505044:B:2", "a character that attacks the enemy with The One Ring gains at most 5 Attack from one card effect", (effects) => {
    const { made, revealed } = sauronRevealed(effects, { heroes: ["145002", "01012"] });
    const eowyn = idOf(revealed, "145002");
    const combat = { ...revealed, ...opening("Combat") };
    const used = send(opened(made, combat), { type: "Trigger", cardId: eowyn, effectId: "145002:action:1" }, made.ctx);
    const atAttack = runUntil(made, used, { undefended: made.hero, stop: (state) => state.window?.kind === "playerAttack" });
    // Sauron's attack destroyed the undefended first stand-in hero: the other one and Éowyn attack.
    const attackers = [eowyn, made.hero2];
    const done = runUntil(made, send(atAttack, { type: "DeclareAttackers", enemyId: idOf(atAttack.state, "505057"), attackerIds: attackers }, made.ctx), { stop: (state) => state.pendingAttack == null && state.window?.kind !== "pass" && state.phase !== "Combat" });
    // 6 (Éowyn: 1 + 5) + 2 = 8 less 10: no damage. Uncapped: 10 + 2 = 12 less 10: 2.
    expect(done.state.cards[idOf(done.state, "505057")]?.damage ?? 0).toBe(0);
  });
});
describe("505044:B:3 The One Ring, Claimed side, Forced", () => {
  // Sauron (Attack 10) holds the Ring and attacks the first stand-in hero, undefended (6 hit points, `damage` already on it): the excess damage is the retreat, which goes on the main quest (no active location).
  const retreatAfter = (effects: Parameters<typeof tableOf>[0], damage: number): number => {
    const { made, revealed } = sauronRevealed(effects, { heroes: ["01012"], stage: STAGE_1, progress: 0 });
    const hurt = updateCard({ ...revealed, ...opening("Combat") }, made.hero, { damage });
    const done = runUntil(made, send(opened(made, hurt), { type: "Pass" }, made.ctx), { undefended: made.hero, attacker: idOf(hurt, "505057"), stop: (state) => state.pendingAttack == null && progressOn(state, STAGE_1) > 0 });
    return progressOn(done.state, STAGE_1);
  };
  lineSpec("505044:B:3", "after the enemy with the Ring attacks you, retreat X, X the excess damage of its attack", (effects) => {
    // 10 damage on a hero with 6 hit points left: 4 in excess; with 2 damage already on it, 4 left: 6 in excess.
    expect(retreatAfter(effects, 0)).toBe(4);
    expect(retreatAfter(effects, 2)).toBe(6);
  });
});
describe("505044:A:2 The One Ring, the Ring-lord", () => {
  lineSpec("505044:A:2", "the attached hero is the Ring-lord and its controller the Ring-lord player: Ring-bound Soldiers ask that player", (effects) => {
    const asked: number[] = [];
    const layout = { seats: 2 as const, stage: STAGE_1, active: TOWER, attached: [{ code: RING, to: "dh3" }], play: ["505009"], mirror: { log: [[], []] } };
    const done = fightEnemy(tableOf(effects), "505047", "f0", layout, { undefended: true, pick: (state) => (state.window?.kind === "choose" ? (asked.push(state.window.seat), "exhaust") : "") });
    expect(asked).toEqual([1]);
    expect(progressOn(done.run.state, TOWER)).toBe(0);
    // With the Ring on a hero of the first player, that player is asked.
    const mine: number[] = [];
    fightEnemy(tableOf(effects), "505047", "f0", { ...layout, attached: [{ code: RING, to: "dh1" }] }, { undefended: true, pick: (state) => (state.window?.kind === "choose" ? (mine.push(state.window.seat), "exhaust") : "") });
    expect(mine).toEqual([0]);
  });
});
// A treachery of Sauron is revealed from the top of the encounter deck by `seat` (the first seat by default). Éowyn (01007, 2 resources) and A Test of Will (01050) are in the first seat's hands: `cancel` plays it on the reveal.
// Sauron lies in the staging area with `sauron`: the characters with a printed Willpower of 0 or 1 are deserters then (505057:A:1).
type Revealed = { state: ScenarioState; used: string[]; made: ReturnType<ReturnType<typeof tableOf>>; steps: Parameters<typeof finish>[0]["steps"] };
function revealTreachery(effects: Parameters<typeof tableOf>[0], code: string, layout: Parameters<ReturnType<typeof tableOf>>[0], options: { cancel?: boolean; seat?: number; sauron?: boolean; stop?: (state: ScenarioState) => boolean } = {}): Revealed {
  const made = tableOf(effects)({ seats: 1, phase: "Quest", heroes: [{ code: "01007", resources: 2 }], hand: [{ code: "01050", seat: 0 }], deck: ["f0"], mirror: { log: [[]] }, ...(options.sauron === false ? {} : { staging: ["505057"] }), ...layout });
  const steps: Revealed["steps"] = [];
  const revealed = revealFromTop(made.state, made.ctx, code, steps, options.seat);
  const run = runUntil(made, { state: revealed.state, steps }, { use: options.cancel ? ["01050:response:1"] : [], payments: [{ heroId: idOf(revealed.state, "01007"), amount: 1 }], undefended: made.hero, stop: options.stop ?? ((state) => state.window?.kind === "pass") });
  return { state: run.state, used: run.used, made, steps: run.steps };
}
const threatOf = (state: ScenarioState, seat = 0): number => state.seats[seat]?.threat ?? -1;
const turned = (state: ScenarioState): string[] => Object.values(state.cards).filter((card) => card.code.includes("~")).map((card) => card.code.split("~")[0] ?? "");
describe("505058:A:1, 505059:A:1, 505060:A:1 and 505061:A:1: if the effect below is canceled, the revealer raises their threat by 10", () => {
  const canceledRaises = (code: string) => (effects: Parameters<typeof tableOf>[0]): void => {
    const canceled = revealTreachery(effects, code, { play: ["01015", "01043"] }, { cancel: true });
    expect(canceled.used).toEqual(["01050:response:1"]);
    expect(threatOf(canceled.state)).toBe(38);
    // Not canceled, the threat does not rise by 10.
    expect(threatOf(revealTreachery(effects, code, { play: ["01015", "01043"] }).state)).toBeLessThan(38);
  };
  lineSpec("505058:A:1", "canceled with A Test of Will the revealer raises their threat by 10", canceledRaises("505058"));
  lineSpec("505059:A:1", "canceled with A Test of Will the revealer raises their threat by 10", canceledRaises("505059"));
  lineSpec("505060:A:1", "canceled with A Test of Will the revealer raises their threat by 10", canceledRaises("505060"));
  lineSpec("505061:A:1", "canceled with A Test of Will the revealer raises their threat by 10", canceledRaises("505061"));
  lineSpec("505058:A:1", "the player who revealed the card raises their threat: with two players, the second player's threat rises", (effects) => {
    const done = revealTreachery(effects, "505058", { seats: 2, hand: [{ code: "01050", seat: 1 }], heroes: [{ code: "01007", resources: 2, seat: 1 } as never], mirror: { log: [[], []] } }, { cancel: true, seat: 1 });
    expect([threatOf(done.state, 0), threatOf(done.state, 1)]).toEqual([28, 38]);
  });
});
describe("505058:A:2 One Ring to Rule Them All, When Revealed", () => {
  lineSpec("505058:A:2", "the deserter character with the highest Attack gains turncoat and makes an immediate attack: Son of Arnor (Attack 2) over Snowbourn Scout (Attack 0); the heroes (Willpower 2) are no deserters", (effects) => {
    const done = revealTreachery(effects, "505058", { play: ["01015", "01016"] });
    expect(turned(done.state)).toEqual(["01015"]);
    expect(done.state.cards[done.made.hero]?.damage).toBe(2);
  });
  lineSpec("505058:A:2", "two deserters with the same highest Attack: the revealer chooses between them, and the heroes are not offered", (effects) => {
    const offered: string[] = [];
    const made = tableOf(effects)({ seats: 1, phase: "Quest", staging: ["505057"], play: ["01013", "01043", "01016"], deck: ["f0"], mirror: { log: [[]] } });
    const steps: Revealed["steps"] = [];
    const revealed = revealFromTop(made.state, made.ctx, "505058", steps);
    const picked = runUntil(made, { state: revealed.state, steps }, { undefended: made.hero, stop: (state) => state.window?.kind === "pass", pick: (state) => (state.window?.kind === "choose" ? (offered.push(...state.window.options.map((option) => state.cards[option]?.code ?? option)), pick("01043")(state)) : "") });
    expect(offered.sort()).toEqual(["01013", "01043"]);
    expect(turned(picked.state)).toEqual(["01043"]);
  });
  lineSpec("505058:A:2", "with no deserter the revealer chooses any character they control, whatever its Attack", (effects) => {
    const offered: string[] = [];
    const made = tableOf(effects)({ seats: 1, phase: "Quest", staging: ["505057"], deck: ["f0"], mirror: { log: [[]] } });
    const steps: Revealed["steps"] = [];
    const revealed = revealFromTop(made.state, made.ctx, "505058", steps);
    const picked = runUntil(made, { state: revealed.state, steps }, { undefended: made.hero2, stop: (state) => state.window?.kind === "pass", pick: (state) => (state.window?.kind === "choose" ? (offered.push(...state.window.options.map((option) => state.cards[option]?.code ?? option)), pick("dh1")(state)) : "") });
    expect(offered.sort()).toEqual(["dh1", "dh2"]);
    expect(turned(picked.state)).toEqual(["dh1"]);
  });
});
describe("505059:A:2 The Lord of the Rings, When Revealed", () => {
  const atDefense = (effects: Parameters<typeof tableOf>[0], layout: Parameters<ReturnType<typeof tableOf>>[0], seat = 0) => revealTreachery(effects, "505059", layout, { seat, stop: (state) => state.window?.kind === "defense" });
  lineSpec("505059:A:2", "Sauron makes an immediate attack against the revealer, and deserter characters cannot be declared as defenders for it", (effects) => {
    const done = atDefense(effects, { play: ["01015", "01016", "01043"] });
    expect(done.state.window?.kind).toBe("defense");
    expect(done.state.cards[done.state.pendingAttack?.enemyId ?? ""]?.code).toBe("505057");
    const defenders = legalTargets(done.state, { type: "DeclareDefender" }, done.made.ctx).map((id) => done.state.cards[id]?.code).sort();
    // The heroes (Willpower 2 or more) may defend; the allies with a printed Willpower of 0 or 1 are deserters.
    expect(defenders).toEqual(["01007", "dh1", "dh2"]);
  });
  lineSpec("505059:A:2", "the attack is against the player who revealed the card: the second player", (effects) => {
    const done = atDefense(effects, { seats: 2, mirror: { log: [[], []] } }, 1);
    expect(done.state.window?.kind === "defense" ? done.state.window.seat : -1).toBe(1);
  });
});
describe("505060:A:2 The Second Darkness, When Revealed", () => {
  const damage = (state: ScenarioState, code: string): number => state.cards[idOf(state, code)]?.damage ?? -1;
  const stagePlay = { stage: STAGE_1, progress: 0 };
  lineSpec("505060:A:2", "each character the revealer controls takes 1 damage, then the revealer retreats 1 for each deserter damaged", (effects) => {
    const done = revealTreachery(effects, "505060", { ...stagePlay, play: ["01015", "01043"] });
    expect([damage(done.state, "dh1"), damage(done.state, "dh2"), damage(done.state, "01015"), damage(done.state, "01043")]).toEqual([1, 1, 1, 1]);
    // Two deserters (Willpower 0 and 1) were damaged: retreat 2, on the main quest.
    expect(progressOn(done.state, STAGE_1)).toBe(2);
  });
  lineSpec("505060:A:2", "with no deserter there is no retreat; the characters of the other player take no damage", (effects) => {
    const none = revealTreachery(effects, "505060", { ...stagePlay, play: ["01015"], seats: 2, mirror: { log: [[], []] } }, { sauron: false });
    expect(damage(none.state, "01015")).toBe(1);
    expect(progressOn(none.state, STAGE_1)).toBe(0);
    expect(damage(none.state, "dh3")).toBe(0);
  });
});
