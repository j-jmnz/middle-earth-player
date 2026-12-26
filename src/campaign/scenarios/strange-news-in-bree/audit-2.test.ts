import { describe, expect, it } from "vitest";

import type { ScenarioState } from "../../../rules/core/state.ts";
import { lineSpec } from "../../../../test/harness/line-spec.ts";
import { answering, engagedCodes, finish, idOf, idsOf, legalTargets, opened, send, statOf, zoneOf, type Run } from "../../../../test/harness/scene-kit.ts";
import { ARAGORN, ARNOR, AXEHAND, BERAVOR, COLLECTOR, CROWD, endRound, EVERYWHERE, FARAMIR, GANDALF, GUARD, HARBINGER, LEGOLAS, LOST, make, MARKET_Q, mine, playing, quest, revealed, RUMORS_Q, SCOUT, SNARE, SPEARMAN, strike, SUSIE, THIEVES, threats, TOWN, town, townOf, WEB, type Made } from "./audit-kit.ts";

// Audit of the printed lines of the Scheme side quests (308012 to 308017) and Susie the Spider (308018), from data/printed/fell-summer.json and docs/scenarios/fell-summer/strange-news-in-bree.md.

const turned = (state: ScenarioState, seat: number): string[] => engagedCodes(state, seat).map((code) => code.split("~")[0]!);
/** The players choose `code` as the current quest at the start of the quest phase, commit, and quest to the end of the phase. */
function questOn(made: Made, code: string, commit: readonly string[], pick?: (state: ScenarioState) => string) {
  const start = opened(made);
  const choosing = playing(made, start, (state) => state.mode === "questCommit" && state.window?.kind === "pass", [], (state) => (state.window?.kind === "choose" ? (state.window.options.find((option) => state.cards[option]?.code === code) ?? state.window.options[0]!) : ""));
  const sent = send(choosing, { type: "Commit", cardIds: commit.map((one) => idOf(choosing.state, one)) }, made.ctx);
  return playing(made, sent, (state) => state.phase !== "Quest" && state.window?.kind !== "choose", [], pick);
}

describe("308012 A Web of Lies", () => {
  lineSpec("308012:A:1", "adds Susie, and each player's costliest ally turns and engages its controller", (effects) => {
    const made = make(effects, { seats: 2, firstPlayer: 1, setAside: [SUSIE], play: [mine(FARAMIR), mine(GUARD), mine(ARNOR, 1), mine(SCOUT, 1)] });
    const state = revealed(made, WEB);
    expect(zoneOf(state, SUSIE)).toBe("staging");
    expect(turned(state, 0)).toEqual([FARAMIR]);
    expect(turned(state, 1)).toEqual([ARNOR]);
    expect(zoneOf(state, GUARD)).toBe("play");
    expect(zoneOf(state, SCOUT)).toBe("play");
  });

  lineSpec("308012:A:1", "a tie in one player's allies is picked by the first player", (effects) => {
    const made = make(effects, { seats: 2, firstPlayer: 1, setAside: [SUSIE], play: [mine(GUARD), mine(AXEHAND)] });
    const seats: number[] = [];
    const state = revealed(made, WEB, (now) => {
      if (now.window?.kind !== "choose") return "";
      seats.push(now.window.seat);
      return now.window.options.find((option) => now.cards[option]?.code === AXEHAND) ?? now.window.options[0]!;
    });
    expect(seats).toEqual([1]);
    expect(turned(state, 0)).toEqual([AXEHAND]);
    expect(zoneOf(state, GUARD)).toBe("play");
  });

  lineSpec("308012:A:2", "removes half of Susie's remaining hit points, rounded up", (effects) => {
    for (const [damage, left] of [[3, 5], [7, 7], [0, 4]] as const) {
      const made = make(effects, { phase: "Combat", staging: [town(8), { code: SUSIE, damage }, { code: WEB }] });
      expect(townOf(endRound(made)).progress).toBe(left);
    }
  });

  lineSpec("308012:A:3", "destroying Susie defeats the quest, which advances the stage as a defeated Scheme", (effects) => {
    const made = make(effects, { phase: "PlayerAttacks", staging: [town(6), WEB], engaged: [{ code: SUSIE, damage: 7 }], setAside: ["308019"] });
    const state = strike(made, SUSIE, ["dh1", "dh2"]).state;
    expect(zoneOf(state, WEB)).toBe("victory");
    expect(state.cards[state.questStage!]?.code).toBe("308035");
  });
});

describe("308018 Susie the Spider", () => {
  lineSpec("308018:A:1", "takes no attachment: Forest Snare is offered the other enemy only", (effects) => {
    const made = make(effects, { phase: "Planning", staging: [town(6)], engaged: [{ code: SUSIE }, { code: "f3" }], hand: [SNARE], heroResources: 3, heroes: [{ code: BERAVOR, seat: 0, resources: 3 }] });
    const start = opened(made);
    const targets = legalTargets(start.state, { type: "PlayCard", cardId: idOf(start.state, SNARE) }, made.ctx);
    expect(targets).toEqual([idOf(start.state, "f3")]);
  });

  lineSpec("308018:A:1", "takes no damage while a printed ally with turncoat is in play, and takes it with none", (effects) => {
    for (const [play, damage] of [[[mine(FARAMIR)], 0], [[], 2]] as const) {
      // Web of Lies turns the player's ally as it is revealed by the quest; Susie is engaged and attacked.
      const made = make(effects, { phase: "Quest", staging: [town(6)], setAside: [SUSIE], play, deck: [WEB, "f0", "f0"], heroes: [{ code: LEGOLAS, seat: 0 }] });
      const quested = quest(made, []);
      let run: Run = playing(made, quested, (state) => state.window?.kind === "optionalEngage");
      run = send(run, { type: "Engage", enemyId: idOf(run.state, SUSIE) }, made.ctx);
      run = playing(made, run, (state) => state.window?.kind === "defense");
      run = send(run, { type: "DeclareDefender", defenderId: idOf(run.state, "dh2") }, made.ctx);
      run = playing(made, run, (state) => state.window?.kind === "playerAttack");
      run = send(run, { type: "DeclareAttackers", enemyId: idOf(run.state, SUSIE), attackerIds: [idOf(run.state, "dh1"), idOf(run.state, LEGOLAS)] }, made.ctx);
      run = playing(made, run, (state) => state.window?.kind === "playerAttack" || state.phase !== "Combat");
      expect(run.state.cards[idOf(run.state, SUSIE)]!.damage).toBe(damage);
    }
  });
});

describe("308013 Control the Market", () => {
  /** The Guard of the Citadel (cost 2) played from hand, paid by Aragorn; the choice of the Market is answered with `option`. */
  const playGuard = (made: Made, option: string) => {
    const start = opened(made);
    const sent = send(start, { type: "PlayCard", cardId: idOf(start.state, GUARD), payments: [{ heroId: idOf(start.state, ARAGORN), amount: 2 }] }, made.ctx);
    const answers = answering(option);
    return { run: finish(sent, made.ctx, answers.pick), asked: answers.asked };
  };

  lineSpec("308013:A:1", "a card played from hand costs 1 threat, or 1 more resource", (effects) => {
    for (const [option, threat, pool] of [["threat", 29, 3], ["resource", 28, 2]] as const) {
      const made = make(effects, { phase: "Planning", staging: [town(6), MARKET_Q], hand: [GUARD], heroes: [{ code: ARAGORN, seat: 0, resources: 5 }], heroResources: 0 });
      const { run } = playGuard(made, option);
      expect(threats(run.state)[0]).toBe(threat);
      expect(run.state.cards[idOf(run.state, ARAGORN)]!.resources).toBe(pool);
    }
  });

  lineSpec("308013:A:1", "offers only the threat when no resource is left to pay with", (effects) => {
    const made = make(effects, { phase: "Planning", staging: [town(6), MARKET_Q], hand: [GUARD], heroes: [{ code: ARAGORN, seat: 0, resources: 2 }] });
    const { run, asked } = playGuard(made, "resource");
    expect(asked).toEqual([]);
    expect(threats(run.state)[0]).toBe(29);
  });

  lineSpec("308013:A:2", "removes the highest printed cost among the cards of the player who is first at the end of the round", (effects) => {
    const made = make(effects, { seats: 2, phase: "Combat", staging: [town(8), MARKET_Q], play: [mine(FARAMIR), mine(GUARD), mine(ARNOR, 1)] });
    // The token passes in the refresh phase, so the second seat is first at the end of the round.
    expect(townOf(endRound(made)).progress).toBe(5);
    const none = make(effects, { phase: "Combat", staging: [town(8), MARKET_Q] });
    expect(townOf(endRound(none)).progress).toBe(8);
  });
});

describe("308014 Isolated and Lost", () => {
  lineSpec("308014:A:1", "takes ranged and sentinel from characters", (effects) => {
    const made = make(effects, { seats: 2, phase: "PlayerAttacks", staging: [town(6), LOST], engaged: [{ code: "f3", seat: 1 }], heroes: [{ code: LEGOLAS, seat: 0 }] });
    const start = opened(made);
    const targets = legalTargets(start.state, { type: "DeclareAttackers", cardId: idOf(start.state, LEGOLAS) } as never, made.ctx);
    expect(targets).not.toContain(idOf(start.state, "f3"));
    const def = make(effects, { seats: 2, phase: "Encounter", staging: [town(6), LOST], engaged: [{ code: "f3", seat: 1 }], play: [mine(SPEARMAN, 0)], deck: ["f0", "f0"] });
    let run = send(opened(def), { type: "DeclineEngage" }, def.ctx);
    run = playing(def, run, (state) => state.window?.kind === "defense");
    expect(legalTargets(run.state, { type: "DeclareDefender" }, def.ctx)).not.toContain(idOf(run.state, SPEARMAN));
  });

  lineSpec("308014:A:2", "an ally that commits takes 1 damage or -1 willpower, its controller choosing", (effects) => {
    const made = make(effects, { staging: [town(6), LOST], play: [mine(SCOUT), mine(FARAMIR)], deck: ["f0"] });
    const start = opened(made);
    let run = send(start, { type: "Commit", cardIds: [idOf(start.state, FARAMIR), idOf(start.state, SCOUT)] }, made.ctx);
    run = finish(run, made.ctx, (state) => (state.window?.kind !== "choose" ? "" : (state.window.options.includes("willpower") ? "willpower" : state.window.options[0]!)));
    expect(statOf(run.state, made.ctx.cards, FARAMIR, "willpower")).toBe(1);
    expect(run.state.cards[idOf(run.state, FARAMIR)]!.damage).toBe(0);
    const hurt = make(effects, { staging: [town(6), LOST], play: [mine(SCOUT)], deck: ["f0"] });
    let other = send(opened(hurt), { type: "Commit", cardIds: [idOf(hurt.state, SCOUT)] }, hurt.ctx);
    other = finish(other, hurt.ctx, answering("damage").pick);
    expect(zoneOf(other.state, SCOUT)).toBe("discard");
  });

  lineSpec("308014:A:3", "removes the tens digit of the highest threat at the end of the round", (effects) => {
    const made = make(effects, { seats: 2, phase: "Combat", staging: [town(8), LOST], threat: [29, 39] });
    expect(townOf(endRound(made)).progress).toBe(4);
  });
});

describe("308015 Seditious Rumors", () => {
  lineSpec("308015:A:1", "each player raises threat by their discard's cost and the Town loses the first player's", (effects) => {
    const made = make(effects, { seats: 2, phase: "Combat", staging: [town(8), RUMORS_Q], deckOf: [{ code: FARAMIR, seat: 0 }, { code: ARNOR, seat: 1 }], threat: [20, 30] });
    const state = endRound(made);
    expect(threats(state)).toEqual([25, 34]);
    expect(townOf(state).progress).toBe(5);
  });

  lineSpec("308015:A:1", "a first player with an empty deck removes nothing and the other still raises threat", (effects) => {
    const made = make(effects, { seats: 2, phase: "Combat", firstPlayer: 1, staging: [town(8), RUMORS_Q], deckOf: [{ code: ARNOR, seat: 1 }], threat: [20, 30] });
    const state = endRound(made);
    expect(threats(state)).toEqual([21, 34]);
    expect(townOf(state).progress).toBe(8);
  });
});

describe("308016 They're Everywhere!", () => {
  lineSpec("308016:A:1", "removes the Wolf-cult enemies in play, then discards a card per player and stages the Wolf-cult ones", (effects) => {
    const made = make(effects, { seats: 2, phase: "Combat", staging: [town(8), EVERYWHERE, COLLECTOR], engaged: [{ code: HARBINGER, seat: 1 }, { code: "f3", seat: 0 }], deck: [COLLECTOR, "f0", COLLECTOR] });
    const state = endRound(made);
    expect(townOf(state).progress).toBe(6);
    expect(idsOf(state, COLLECTOR).map((id) => state.cards[id]!.zone).sort()).toEqual(["encounterDeck", "staging", "staging"]);
    expect(zoneOf(state, "f0")).toBe("encounterDiscard");
  });
});

describe("308017 Thieves in the Night", () => {
  lineSpec("308017:A:1", "each player puts a card under the quest and the Town loses the highest cost there", (effects) => {
    const made = make(effects, { seats: 2, phase: "Combat", staging: [town(8), THIEVES], hand: [{ code: FARAMIR, seat: 0 }, { code: GUARD, seat: 1 }] });
    const state = endRound(made);
    expect([zoneOf(state, FARAMIR), zoneOf(state, GUARD)]).toEqual(["under", "under"]);
    expect(townOf(state).progress).toBe(4);
    // A higher card already there counts next round too.
    const held = make(effects, { phase: "Combat", staging: [town(8), THIEVES], under: [{ code: GANDALF, to: THIEVES, up: true, owner: 0 }] });
    expect(townOf(endRound(held)).progress).toBe(3);
  });

  lineSpec("308017:A:2", "when defeated each player takes back up to 2 of their cards and the rest is discarded", (effects) => {
    const made = make(effects, {
      seats: 2, phase: "Planning", staging: [town(6), { code: THIEVES, progress: 7 }],
      under: [FARAMIR, GUARD, ARNOR].map((code) => ({ code, to: THIEVES, up: true as const, owner: 0 })).concat([{ code: SCOUT, to: THIEVES, up: true as const, owner: 1 }]),
    });
    const state = questOn(made, THIEVES, ["dh1", "dh2"]).state;
    expect(zoneOf(state, THIEVES)).toBe("victory");
    const mineNow = [FARAMIR, GUARD, ARNOR].map((code) => zoneOf(state, code)).sort();
    expect(mineNow).toEqual(["discard", "hand", "hand"]);
    expect(zoneOf(state, SCOUT)).toBe("hand");
    expect(state.cards[idOf(state, SCOUT)]!.controller === 0).toBe(false);
  });
});

export { CROWD, TOWN, it };
