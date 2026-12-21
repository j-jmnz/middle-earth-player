// Rules: rr.damage, rr.immediate-attack, rr.cancel, rr.healing, rr.response, mec109.saga-staging-rules, alep.sharkey-deck (data/rules/entries.json); ledger lines 500006:A:1, 500006:A:2, 500006:A:3, 500007:A:1, 500007:A:2, 500010:A:1, 500011:A:1, 500012:A:1, 500013:A:1, 500014:A:1 (docs/scenarios/alep-standalone-scenarios/the-scouring-of-the-shire.md)
// An audit of The Scouring of the Shire, Frodo Baggins, Saruman and the Sharkey treacheries: each test is built from the printed words and the readings of the scenario's file, on the smallest table of the scene kit, and runs again without its line's records.
import { describe, expect } from "vitest";

import { endRound } from "../../../../test/harness/card-spec.ts";
import { playedLayout } from "../../../../test/harness/card-spec-play.ts";
import { lineSpec } from "../../../../test/harness/line-spec.ts";
import { sendUnledgered } from "../../../../test/harness/player-table.ts";
import { answering, drive, fightEnemy, finish, idOf, legalIntents, legalTargets, revealFromTop, send, start, statOf, tableFromLayout, type Layout, type LayoutTable, type Run } from "../../../../test/harness/scene-kit.ts";
import type { Effect } from "../../../catalog/boundary.ts";
import type { EngineStep } from "../../../rules/core/intents.ts";
import type { ScenarioState } from "../../../rules/core/state.ts";
import type { PlayerIntent } from "../../../rules/engine/reduce.ts";
import { pileOf } from "../../../rules/core/piles.ts";
import { syncConstants } from "../../../rules/interpret/constants.ts";

const SID = "the-scouring-of-the-shire";
const SCOUT = "01016";
const ARNOR = "01015";
const TOOK = "01043";
const BEORN = "01031";
const EOWYN = "01007";
const FRODO = "500006";
const TEST_OF_WILL = "01050";
const tableOf = (effects: readonly Effect[]) => (layout: Layout): LayoutTable => tableFromLayout(SID, { stage: "500003", ...layout }, { effects, extra: [SCOUT, ARNOR, TOOK, BEORN, EOWYN, TEST_OF_WILL] });
const threatOf = (state: ScenarioState, seat = 0): number => state.seats[seat]?.threat ?? -1;
const damageOf = (state: ScenarioState, code: string): number => state.cards[idOf(state, code)]?.damage ?? -1;
const zoneOf = (state: ScenarioState, code: string): string | undefined => state.cards[idOf(state, code)]?.zone;
const codeOf = (state: ScenarioState, id: string): string => state.cards[id]?.code ?? "";
const inStaging = (state: ScenarioState): string[] => state.staging.map((id) => codeOf(state, id));
const attachedTo = (state: ScenarioState, host: string): number => Object.values(state.cards).filter((card) => card.zone !== "discard" && card.host === idOf(state, host)).length;
/** The option of a choice that is a card with this code, else the first. */
const onto = (code: string) => (state: ScenarioState): string => (state.window?.kind === "choose" ? (state.window.options.find((id) => codeOf(state, id) === code) ?? state.window.options[0] ?? "") : "");

/** The card is revealed from the top of the encounter deck by the first player and the choices it opens are answered. */
function revealWith(made: LayoutTable, code: string, pick?: (state: ScenarioState) => string): ScenarioState {
  const steps: EngineStep[] = [];
  return finish({ state: revealFromTop(made.state, made.ctx, code, steps).state, steps }, made.ctx, pick).state;
}

describe("500006 Frodo Baggins", () => {
  lineSpec("500006:A:1", "the first player gains control of Frodo Baggins, and it passes to the next first player when the token moves", (effects) => {
    const made = tableOf(effects)({ seats: 2, sagaHero: { resources: 1 } });
    expect(made.state.cards[idOf(made.state, FRODO)]?.controller).toBe(0);
    const done = playedLayout(SID, { stage: "500003", seats: 2, phase: "Combat", sagaHero: { resources: 1 }, deck: ["f0", "f0", "f0", "f0"] }, [endRound], effects, !effects.some((effect) => effect.lines.includes("500006:A:1")));
    expect(done.run.state.firstPlayer).toBe(1);
    expect(done.run.state.cards[idOf(done.run.state, FRODO)]?.controller).toBe(1);
  });
  lineSpec("500006:A:3", "if Frodo Baggins leaves play, the players lose the game; damage that leaves him in play does not", (effects) => {
    // Frodo has Defense 2 and 2 hit points: Thieving Ruffian (Attack 3) leaves 1 damage, Highway Robber (Attack 4) destroys him.
    const hurt = fightEnemy(tableOf(effects), "f0", "500024", { seats: 1, sagaHero: { resources: 0 } }, { defender: (made) => idOf(made.state, FRODO) });
    expect(damageOf(hurt.during, FRODO)).toBe(1);
    expect(hurt.during.lost).not.toBe(true);
    const slain = fightEnemy(tableOf(effects), "f0", "500025", { seats: 1, sagaHero: { resources: 0 } }, { defender: (made) => idOf(made.state, FRODO), pick: answering("attack").pick });
    expect(zoneOf(slain.run.state, FRODO)).not.toBe("heroes");
    expect(slain.run.state.lost).toBe(true);
  });
  // Frodo defends Thieving Ruffian (Threat 2, Attack 3): the Response window after he is declared is played by hand.
  const defendedByFrodo = (effects: readonly Effect[], resources: number, use: boolean): { state: ScenarioState; made: LayoutTable } => {
    const made = tableOf(effects)({ seats: 1, phase: "Encounter", engaged: [{ code: "500024", seat: 0 }], deck: ["f0", "f0", "f0", "f0"], sagaHero: { resources } });
    let run: Run = send(start(syncConstants(made.state, made.ctx)), { type: "DeclineEngage" }, made.ctx);
    for (let guard = 0; guard < 30 && run.state.window?.kind !== "defense"; guard += 1) {
      const pass = legalIntents(run.state, made.ctx).find((intent) => intent.type === "Pass" || intent.type === "DeclineAttack" || intent.type === "DeclineEngage");
      if (!pass) break;
      run = send(run, pass, made.ctx);
    }
    run = send(run, { type: "DeclareDefender", defenderId: idOf(run.state, FRODO) }, made.ctx);
    const trigger = legalIntents(run.state, made.ctx).find((intent) => intent.type === "Trigger" && intent.effectId === "500006:response:1");
    if (use) {
      expect(trigger).toBeDefined();
      run = sendUnledgered(run, { ...(trigger as Extract<PlayerIntent, { type: "Trigger" }>), payments: [{ heroId: idOf(run.state, FRODO), amount: 1 }] } as PlayerIntent, made.ctx);
    }
    return { state: finish(run, made.ctx).state, made };
  };
  lineSpec("500006:A:2", "after he is declared as a defender, spend 1 resource to reduce your threat by the attacking enemy's Threat; the enemy cannot take damage", (effects) => {
    const done = defendedByFrodo(effects, 1, true);
    expect(threatOf(done.state)).toBe(26);
    expect(done.state.cards[idOf(done.state, FRODO)]?.resources).toBe(0);
    expect(statOf(done.state, done.made.ctx.cards, "500024", "cannotTakeDamage")).toBe(1);
  });
  lineSpec("500006:A:2", "the Response is not offered when Frodo's pool holds no resource", (effects) => {
    const made = tableOf(effects)({ seats: 1, phase: "Encounter", engaged: [{ code: "500024", seat: 0 }], deck: ["f0", "f0", "f0", "f0"], sagaHero: { resources: 0 } });
    const offered = defendedByFrodoOffers(effects, made);
    expect(offered).toBe(false);
    const paid = tableOf(effects)({ seats: 1, phase: "Encounter", engaged: [{ code: "500024", seat: 0 }], deck: ["f0", "f0", "f0", "f0"], sagaHero: { resources: 1 } });
    expect(defendedByFrodoOffers(effects, paid)).toBe(true);
  });
});

function defendedByFrodoOffers(_effects: readonly Effect[], made: LayoutTable): boolean {
  let run: Run = send(start(syncConstants(made.state, made.ctx)), { type: "DeclineEngage" }, made.ctx);
  for (let guard = 0; guard < 30 && run.state.window?.kind !== "defense"; guard += 1) {
    const pass = legalIntents(run.state, made.ctx).find((intent) => intent.type === "Pass" || intent.type === "DeclineAttack" || intent.type === "DeclineEngage");
    if (!pass) break;
    run = send(run, pass, made.ctx);
  }
  run = send(run, { type: "DeclareDefender", defenderId: idOf(run.state, FRODO) }, made.ctx);
  return legalIntents(run.state, made.ctx).some((intent) => intent.type === "Trigger" && intent.effectId === "500006:response:1");
}

describe("500007 Saruman", () => {
  lineSpec("500007:A:1", "cannot be engaged: an enemy with engagement cost 0 is not offered to the player, another enemy is", (effects) => {
    const made = tableOf(effects)({ seats: 1, phase: "Encounter", staging: ["500007", "500024"] });
    const targets = legalTargets(made.state, { type: "Engage" }, made.ctx);
    expect(targets).toEqual([idOf(made.state, "500024")]);
  });
  // A Test of Will (Éowyn pays) cancels the When Revealed effect of One Ill Turn (Sharkey) or of Against the Rules (not Sharkey).
  const revealCancelable = (effects: readonly Effect[], code: string, staging: readonly string[]): { offered: boolean } => {
    const made = tableOf(effects)({ seats: 1, phase: "Encounter", hand: [TEST_OF_WILL], heroes: [{ code: EOWYN, resources: 2 }], staging, deck: ["f0"] });
    const revealed = revealFromTop(made.state, made.ctx, code, []);
    return { offered: legalIntents(revealed.state, made.ctx).some((intent) => intent.type === "Trigger" && revealed.state.cards[intent.cardId]?.code === TEST_OF_WILL) };
  };
  lineSpec("500007:A:1", "Sharkey card effects cannot be canceled while Saruman is in play, other encounter card effects can", (effects) => {
    expect(revealCancelable(effects, "500011", []).offered).toBe(true);
    expect(revealCancelable(effects, "500011", ["500007"]).offered).toBe(false);
    expect(revealCancelable(effects, "500034", ["500007"]).offered).toBe(true);
  });
  const stagingStep = (made: LayoutTable): ScenarioState => {
    const committed = send(start(syncConstants(made.state, made.ctx)), { type: "Commit", cardIds: [made.hero, made.hero2] }, made.ctx);
    return drive(made, committed, (state) => state.phase !== "Quest").state;
  };
  lineSpec("500007:A:2", "at the end of the staging step Saruman gets 1 Per Player tokens and the top Sharkey card is revealed, then put at the bottom of the Sharkey deck", (effects) => {
    const made = tableOf(effects)({ seats: 1, phase: "Quest", staging: ["500007"], deck: ["f0", "f0", "f0"], piles: { sharkeyDeck: ["500011", "500012"] } });
    const done = stagingStep(made);
    expect(done.cards[idOf(done, "500007")]?.resources).toBe(1);
    expect(pileOf(done, "sharkeyDeck").map((id) => codeOf(done, id))).toEqual(["500012", "500011"]);
    // One Ill Turn hurt the two heroes that quested and are exhausted.
    expect([damageOf(done, "dh1"), damageOf(done, "dh2")]).toEqual([1, 1]);
  });
  lineSpec("500007:A:2", "with two players Saruman gets 2 tokens and one Sharkey card is revealed; with no Saruman in play none", (effects) => {
    const made = tableOf(effects)({ seats: 2, phase: "Quest", staging: ["500007"], deck: ["f0", "f0", "f0", "f0"], piles: { sharkeyDeck: ["500012", "500011", "500013"] } });
    const done = stagingStep(made);
    expect(done.cards[idOf(done, "500007")]?.resources).toBe(2);
    expect(pileOf(done, "sharkeyDeck").map((id) => codeOf(done, id))).toEqual(["500011", "500013", "500012"]);
    const absent = stagingStep(tableOf(effects)({ seats: 1, phase: "Quest", deck: ["f0", "f0", "f0"], piles: { sharkeyDeck: ["500011", "500012"] } }));
    expect(pileOf(absent, "sharkeyDeck").map((id) => codeOf(absent, id))).toEqual(["500011", "500012"]);
    expect(pileOf(done, "sharkeyDeck").length).toBe(3);
  });
});

describe("500010 Hidden Blade", () => {
  /** The attacks Saruman makes after Hidden Blade is revealed: the cards offered as defenders to each player in turn, and the state at the end. */
  const blade = (effects: readonly Effect[], layout: Layout): { seen: string[][]; state: ScenarioState } => {
    const made = tableOf(effects)({ phase: "Encounter", deck: ["f0", "f0", "f0", "f0", "f0"], ...layout });
    const steps: EngineStep[] = [];
    let run: Run = { state: revealFromTop(made.state, made.ctx, "500010", steps).state, steps };
    const seen: string[][] = [];
    for (let guard = 0; guard < 40; guard += 1) {
      const state = run.state;
      if (state.window?.kind === "defense") {
        const targets = legalTargets(state, { type: "DeclareDefender" }, made.ctx);
        seen.push(targets.map((id) => codeOf(state, id)));
        const hero = targets.find((id) => codeOf(state, id).startsWith("dh"));
        run = send(run, { type: "DeclareDefender", defenderId: hero ?? "" }, made.ctx);
        continue;
      }
      if (state.window?.kind === "choose") {
        run = send(run, { type: "Choose", optionId: state.window.options[0] ?? "" }, made.ctx);
        continue;
      }
      if (state.pendingAttack != null) {
        const pass = legalIntents(state, made.ctx).find((intent) => intent.type === "Pass");
        if (!pass) break;
        run = send(run, pass, made.ctx);
        continue;
      }
      break;
    }
    return { seen, state: run.state };
  };
  lineSpec("500010:A:1", "Saruman makes an immediate attack on the player, and allies cannot defend against him", (effects) => {
    const done = blade(effects, { seats: 1, staging: ["500007"], play: [SCOUT] });
    expect(done.seen).toHaveLength(1);
    expect(done.seen[0]).toEqual(expect.arrayContaining(["dh1"]));
    expect(done.seen[0]).not.toContain(SCOUT);
    // Attack 5 against Defense 2.
    expect(damageOf(done.state, "dh1")).toBe(3);
  });
  lineSpec("500010:A:1", "with two players Saruman attacks each player in turn order, and each player's allies are barred", (effects) => {
    const done = blade(effects, { seats: 2, staging: ["500007"], play: [SCOUT, { code: ARNOR, seat: 1 }] });
    expect(done.seen).toHaveLength(2);
    expect(done.seen.flat()).not.toContain(SCOUT);
    expect(done.seen.flat()).not.toContain(ARNOR);
  });
  lineSpec("500010:A:1", "Saruman attacks while engaged with no player, and nothing happens when Saruman is not in play", (effects) => {
    const absent = blade(effects, { seats: 1, staging: ["500024"] });
    expect(absent.seen).toHaveLength(0);
    const present = blade(effects, { seats: 1, staging: ["500007", "500024"] });
    expect(present.seen).toHaveLength(1);
  });
});

describe("500011 One Ill Turn", () => {
  lineSpec("500011:A:1", "1 damage to each exhausted character of any player, heroes and allies, and none to the ready ones", (effects) => {
    const made = tableOf(effects)({ seats: 2, phase: "Encounter", deck: ["f0"], play: [TOOK, ARNOR], exhaustedCards: ["dh1", "dh3", TOOK] });
    const done = revealWith(made, "500011");
    expect([damageOf(done, "dh1"), damageOf(done, "dh2"), damageOf(done, "dh3"), damageOf(done, TOOK), damageOf(done, ARNOR)]).toEqual([1, 0, 1, 1, 0]);
  });
  lineSpec("500011:A:1", "until the end of the round characters cannot be healed", (effects) => {
    const made = tableOf(effects)({ seats: 1, phase: "Encounter", deck: ["f0"], play: [ARNOR] });
    const done = revealWith(made, "500011");
    expect([statOf(done, made.ctx.cards, "dh1", "cannotBeHealed"), statOf(done, made.ctx.cards, ARNOR, "cannotBeHealed")]).toEqual([1, 1]);
  });
});

describe("500012 Voice of Saruman", () => {
  lineSpec("500012:A:1", "the player's ally deals damage equal to its Attack to one of their heroes, then is discarded", (effects) => {
    const done = revealWith(tableOf(effects)({ seats: 1, phase: "Encounter", deck: ["f0"], play: [ARNOR] }), "500012", onto("dh2"));
    expect([damageOf(done, "dh1"), damageOf(done, "dh2")]).toEqual([0, 2]);
    expect(zoneOf(done, ARNOR)).toBe("discard");
  });
  lineSpec("500012:A:1", "with two allies one is chosen at random and only that one is discarded", (effects) => {
    const done = revealWith(tableOf(effects)({ seats: 1, phase: "Encounter", deck: ["f0"], play: [TOOK, BEORN] }), "500012", onto("dh2"));
    const tookGone = zoneOf(done, TOOK) === "discard";
    expect([zoneOf(done, TOOK) === "discard", zoneOf(done, BEORN) === "discard"].filter(Boolean)).toHaveLength(1);
    expect(damageOf(done, "dh2")).toBe(tookGone ? 1 : 3);
  });
  lineSpec("500012:A:1", "a player with no ally instead discards all attachments from the hero with the most attachments", (effects) => {
    const attachments = [{ code: "attachment", to: "dh1" }, { code: "attachment", to: "dh1" }, { code: "attachment", to: "dh2" }];
    const done = revealWith(tableOf(effects)({ seats: 1, phase: "Encounter", deck: ["f0"], attached: attachments }), "500012");
    expect([attachedTo(done, "dh1"), attachedTo(done, "dh2")]).toEqual([0, 1]);
    expect([damageOf(done, "dh1"), damageOf(done, "dh2")]).toEqual([0, 0]);
  });
  lineSpec("500012:A:1", "with two players each is held to it alone: the player with an ally takes the damage, the other loses attachments", (effects) => {
    const done = revealWith(tableOf(effects)({ seats: 2, phase: "Encounter", deck: ["f0"], play: [ARNOR], attached: [{ code: "attachment", to: "dh3" }] }), "500012", onto("dh2"));
    expect(damageOf(done, "dh2")).toBe(2);
    expect(attachedTo(done, "dh3")).toBe(0);
    expect(damageOf(done, "dh3")).toBe(0);
  });
});

describe("500013 Curse Upon the Shire", () => {
  const allies = [TOOK, ARNOR, SCOUT];
  const alliesLeft = (state: ScenarioState): number => Object.values(state.cards).filter((card) => allies.includes(card.code) && card.zone === "play").length;
  lineSpec("500013:A:1", "the player may raise their threat by 1 for each ally they control", (effects) => {
    const done = revealWith(tableOf(effects)({ seats: 1, phase: "Encounter", deck: ["f0"], play: allies }), "500013", answering("threat").pick);
    expect([threatOf(done), alliesLeft(done)]).toEqual([31, 3]);
  });
  lineSpec("500013:A:1", "or discard 2 allies they control", (effects) => {
    const done = revealWith(tableOf(effects)({ seats: 1, phase: "Encounter", deck: ["f0"], play: allies }), "500013", answering("allies").pick);
    expect([threatOf(done), alliesLeft(done)]).toEqual([28, 1]);
  });
  lineSpec("500013:A:1", "with fewer than 2 allies the player may not choose the discard", (effects) => {
    const asked = answering("allies");
    const done = revealWith(tableOf(effects)({ seats: 1, phase: "Encounter", deck: ["f0"], play: [TOOK] }), "500013", asked.pick);
    expect(asked.asked.flat()).not.toContain("allies");
    expect([threatOf(done), alliesLeft(done)]).toEqual([29, 1]);
    const none = revealWith(tableOf(effects)({ seats: 1, phase: "Encounter", deck: ["f0"] }), "500013", asked.pick);
    expect(threatOf(none)).toBe(28);
  });
});

describe("500014 To the Road Again, Worm!", () => {
  lineSpec("500014:A:1", "cards are discarded until a location is discarded and added to the staging area; then 2 damage for each location in play is dealt among characters", (effects) => {
    const done = revealWith(tableOf(effects)({ seats: 1, phase: "Encounter", deck: ["f0", "place", "f0"] }), "500014", onto("dh2"));
    expect(inStaging(done)).toEqual(["place"]);
    expect(damageOf(done, "dh2")).toBe(2);
  });
  lineSpec("500014:A:1", "X counts the active location too, after the new location is added", (effects) => {
    const done = revealWith(tableOf(effects)({ seats: 2, phase: "Encounter", active: "place", deck: ["f0", "place", "f0"] }), "500014", onto("dh2"));
    expect(damageOf(done, "dh2")).toBe(4);
  });
});

