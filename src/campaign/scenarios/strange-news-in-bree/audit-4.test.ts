import { describe, expect } from "vitest";

import type { ScenarioState } from "../../../rules/core/state.ts";
import { lineSpec } from "../../../../test/harness/line-spec.ts";
import { answering, engagedCodes, idOf, idsOf, legalTargets, opened, resolveRecords, send, statOf, zoneOf, type Run } from "../../../../test/harness/scene-kit.ts";
import { bree } from "./kit.ts";
import { attack, COLLECTOR, CROWD, endRound, EVERYWHERE, GANDALF, GUARD, HARBINGER, LOST, make, MARKET, MARKET_Q, mine, ORCEYES, playing, PONY, RUMORS_Q, SCOUT, SNARE, SUSIE, THIEVES, threats, TOWN, town, townOf, travel, TRIBUTE, VIGILANTE, WEB, wolves, type Made, BERAVOR } from "./audit-kit.ts";

// Audit of the printed lines of the stages (308034 to 308036), Orc-eyes (308019), Tribute to Gaur and Wolfsbane Jack (308020) and The Prancing Pony (308021), from data/printed/fell-summer.json and docs/scenarios/fell-summer/strange-news-in-bree.md.

const SCHEME_SET = [WEB, MARKET_Q, LOST, RUMORS_Q, EVERYWHERE, THIEVES];
const JACK = "308020~back";
const stageCode = (state: ScenarioState): string => state.cards[state.questStage!]!.code;
const damage = (state: ScenarioState, code: string): number => state.cards[idOf(state, code)]!.damage;
const turnedOf = (state: ScenarioState, code: string) => Object.values(state.cards).find((card) => card.code.split("~")[0] === code)!;
const first = (state: ScenarioState): string => (state.window?.kind === "choose" ? state.window.options[0]! : "");

/** The players choose `code` as the current quest, commit and quest to the end of the phase. */
function questOn(made: Made, code: string, commit: readonly string[], pick: (state: ScenarioState) => string = first, triggers: readonly string[] = []) {
  const start = opened(made);
  const choosing = playing(made, start, (state) => state.mode === "questCommit" && state.window?.kind === "pass", [], (state) => (state.window?.kind === "choose" ? (state.window.options.find((option) => state.cards[option]?.code === code) ?? first(state)) : ""));
  const sent = send(choosing, { type: "Commit", cardIds: commit.map((one) => idOf(choosing.state, one)) }, made.ctx);
  return playing(made, sent, (state) => state.phase !== "Quest" && state.window?.kind !== "choose", triggers, pick);
}

describe("308034 Something's Amiss", () => {
  lineSpec("308034:A:1", "forms the Scheme Deck of the 6 Schemes and places 6 progress on the Town", (effects) => {
    const made = bree(effects, { staging: [town(0), CROWD], setAside: [...SCHEME_SET, SUSIE] }, [], 0);
    const state = resolveRecords(made.state, made.ctx, "308034", "setup", idOf(made.state, "308034")).state;
    expect(townOf(state).progress).toBe(6);
    expect(SCHEME_SET.map((code) => zoneOf(state, code))).toEqual(SCHEME_SET.map(() => "sideQuestDeck"));
    expect(zoneOf(state, SUSIE)).toBe("setAside");
  });

  lineSpec("308034:B:1", "a defeated Scheme advances to stage 2A, which reveals one Scheme", (effects) => {
    const made = make(effects, { phase: "Planning", staging: [town(6), { code: MARKET_Q, progress: 7 }], setAside: [ORCEYES], piles: { sideQuestDeck: [LOST, RUMORS_Q] } });
    const state = questOn(made, MARKET_Q, ["dh1", "dh2"]).state;
    expect(stageCode(state)).toBe("308035");
    expect([zoneOf(state, LOST), zoneOf(state, RUMORS_Q), zoneOf(state, ORCEYES)]).toEqual(["staging", "sideQuestDeck", "staging"]);
  });
});

describe("308035 Creeping Shadow", () => {
  const arrive = (effects: Parameters<typeof make>[0], control: ReturnType<typeof town>, options: string[]) => {
    const made = make(effects, { seats: 2, phase: "Planning", threat: [20, 30], staging: [control, { code: MARKET_Q, progress: 7 }], setAside: [ORCEYES], piles: { sideQuestDeck: [LOST] }, play: [{ code: GANDALF, seat: 0, damage: 3 }] });
    const answers = answering(...options);
    const seen: number[] = [];
    const run = questOn(made, MARKET_Q, ["dh1", "dh2"], (state) => {
      if (state.window?.kind !== "choose") return "";
      if (state.window.options.includes("threat") || state.window.options.includes("heal")) seen.push(state.window.seat);
      return answers.pick(state);
    });
    return { run, seen };
  };

  lineSpec("308035:A:1", "with Bree in control each player heals a character fully or lowers threat by 3, and with the Wolf-cult neither", (effects) => {
    const { run, seen } = arrive(effects, town(6), ["heal"]);
    expect(damage(run.state, GANDALF)).toBe(0);
    // The second player has no damaged character, so he lowers threat with no question.
    expect(seen).toEqual([0]);
    expect(threats(run.state)).toEqual([20, 27]);
    const wolf = arrive(effects, wolves(4) as never, []);
    expect(wolf.seen).toEqual([]);
    expect(damage(wolf.run.state, GANDALF)).toBe(3);
    expect(threats(wolf.run.state)).toEqual([20, 30]);
    // The rest of the line resolved all the same.
    expect(zoneOf(wolf.run.state, ORCEYES)).toBe("staging");
  });

  lineSpec("308035:B:1", "at the start of combat the first player takes Orc-eyes's attack, or every player raises threat by 2", (effects) => {
    for (const [option, hurt, raised] of [["attack", true, [21, 31]], ["threat", false, [23, 33]]] as const) {
      const made = make(effects, { seats: 2, stage: "308035", phase: "Encounter", threat: [20, 30], staging: [town(6), ORCEYES], deck: ["f0", "f0"] });
      let run = send(opened(made), { type: "DeclineEngage" }, made.ctx);
      // The round runs to its end: the refresh phase adds 1 threat.
      run = playing(made, run, (state) => state.round > 1, [], () => option);
      expect(run.state.cards[idOf(run.state, "dh1")]!.damage > 0 || zoneOf(run.state, "dh1") === "discard").toBe(hurt);
      expect(damage(run.state, "dh3")).toBe(0);
      expect(threats(run.state)).toEqual(raised);
    }
  });

  lineSpec("308035:B:2", "reveals the next Scheme after a defeat with 1 other in the victory display", (effects) => {
    const made = make(effects, { stage: "308035", phase: "Planning", staging: [town(6), { code: MARKET_Q, progress: 7 }], victory: [WEB], piles: { sideQuestDeck: [LOST, RUMORS_Q] } });
    const state = questOn(made, MARKET_Q, ["dh1", "dh2"]).state;
    expect(stageCode(state)).toBe("308035");
    expect([zoneOf(state, LOST), zoneOf(state, RUMORS_Q)]).toEqual(["staging", "sideQuestDeck"]);
  });

  lineSpec("308035:B:2", "advances to stage 3A with 3 in the victory display, with no Scheme revealed", (effects) => {
    const made = make(effects, { stage: "308035", phase: "Planning", staging: [town(6), { code: MARKET_Q, progress: 7 }], victory: [WEB, THIEVES], setAside: [TRIBUTE], piles: { sideQuestDeck: [LOST] } });
    const state = questOn(made, MARKET_Q, ["dh1", "dh2"]).state;
    expect(stageCode(state)).toBe("308036");
    expect(zoneOf(state, LOST)).toBe("sideQuestDeck");
  });
});

describe("308036 The Final Plot", () => {
  const arrive = (effects: Parameters<typeof make>[0], control: ReturnType<typeof town>) => {
    const made = make(effects, { stage: "308035", phase: "Planning", staging: [control, CROWD, { code: MARKET_Q, progress: 7 }], victory: [WEB, THIEVES], setAside: [TRIBUTE] });
    return questOn(made, MARKET_Q, ["dh1", "dh2"]).state;
  };

  lineSpec("308036:A:1", "with Bree in control removes all the Town's progress and adds Tribute to Gaur", (effects) => {
    const state = arrive(effects, town(8));
    expect([townOf(state).face, townOf(state).progress]).toEqual(["B", 4]);
    expect(zoneOf(state, TRIBUTE)).toBe("staging");
  });

  lineSpec("308036:A:1", "with the Wolf-cult in control keeps the progress and adds Tribute to Gaur", (effects) => {
    const state = arrive(effects, wolves(7) as never);
    expect(townOf(state).progress).toBe(7);
    expect(zoneOf(state, TRIBUTE)).toBe("staging");
  });

  lineSpec("308036:B:1", "Orc-eyes attacks each player in the combat phase, and each may attack him with no damage placed", (effects) => {
    const made = make(effects, { seats: 2, stage: "308036", phase: "Encounter", staging: [wolves(4), ORCEYES], deck: ["f0", "f0", "f0"] });
    const attacked: number[] = [];
    let run = send(opened(made), { type: "DeclineEngage" }, made.ctx);
    run = playing(made, run, (state) => {
      if (state.window?.kind === "defense") attacked.push(state.window.seat);
      return state.window?.kind === "playerAttack";
    });
    expect(attacked).toEqual([0, 1]);
    // The first hero took the undefended attack; the second attacks back.
    const hero = idOf(run.state, "dh2");
    expect(legalTargets(run.state, { type: "DeclareAttackers", cardId: hero } as never, made.ctx)).toContain(idOf(run.state, ORCEYES));
    run = send(run, { type: "DeclareAttackers", enemyId: idOf(run.state, ORCEYES), attackerIds: [hero] }, made.ctx);
    run = playing(made, run, (state) => state.window?.kind === "playerAttack" || state.phase !== "Combat");
    expect([damage(run.state, ORCEYES), zoneOf(run.state, ORCEYES)]).toEqual([0, "staging"]);
  });

  lineSpec("308036:B:2", "at the end of the round a player with no non-unique enemy takes the next Wolf-cult enemy", (effects) => {
    // Susie is unique, so the second player still draws; the first has a non-unique enemy and draws nothing.
    const made = make(effects, { seats: 2, stage: "308036", phase: "Combat", staging: [wolves(4)], engaged: [{ code: "f3", seat: 0 }, { code: SUSIE, seat: 1 }], deck: ["place", COLLECTOR, "f0"] });
    const state = endRound(made);
    expect(engagedCodes(state, 1).sort()).toEqual([SUSIE, COLLECTOR].sort());
    expect(engagedCodes(state, 0)).toEqual(["f3"]);
    expect(zoneOf(state, "place")).toBe("encounterDiscard");
    expect(zoneOf(state, "f0")).toBe("encounterDeck");
  });

  lineSpec("308036:B:2", "shuffles the discard pile back when the deck runs out", (effects) => {
    const made = make(effects, { stage: "308036", phase: "Combat", staging: [wolves(4)], deck: ["place"], discard: [COLLECTOR] });
    expect(engagedCodes(endRound(made), 0)).toEqual([COLLECTOR]);
  });

  lineSpec("308036:B:3", "the players win when the Town is Bree's again: Jack out, the Wolf-cult Town reaches 10", (effects) => {
    const made = make(effects, { stage: "308036", phase: "Travel", staging: [wolves(9), { code: CROWD, upgraded: true }, { code: TRIBUTE, upgraded: true }, MARKET], heroResources: 1 });
    const run = travel(made, MARKET, ["308027:response:1", "308023:response:1"]);
    expect(run.state.stageCleared).toBe(true);
  });
});

describe("308019 Orc-eyes", () => {
  lineSpec("308019:A:1", "stays in the staging area: no player engages him and Forest Snare is not offered on him", (effects) => {
    const made = make(effects, { phase: "Encounter", staging: [town(6), ORCEYES], threat: [50, 50] });
    expect(legalTargets(opened(made).state, { type: "Engage" }, made.ctx)).not.toContain(idOf(made.state, ORCEYES));
    const planning = make(effects, { phase: "Planning", staging: [town(6), ORCEYES], engaged: ["f3"], hand: [SNARE], heroes: [{ code: BERAVOR, seat: 0, resources: 3 }] });
    const start = opened(planning);
    expect(legalTargets(start.state, { type: "PlayCard", cardId: idOf(start.state, SNARE) } as never, planning.ctx)).toEqual([idOf(start.state, "f3")]);
  });

  // Orc-eyes (6 Attack) is engaged as a stand-in for his printed attack on the first player: the record reads the attack, not his zone.
  const attacked = (effects: Parameters<typeof make>[0], shadow: string, defender: string, play: ReturnType<typeof mine>[]) =>
    attack(effects, shadow, ORCEYES, { engaged: [{ code: ORCEYES, seat: 0 }], staging: [town(6)], play }, { defender: (made) => idOf(made.state, defender) });

  lineSpec("308019:A:2", "an ally his attack would destroy gains turncoat instead and takes no damage", (effects) => {
    const run = attacked(effects, "f0", GUARD, [mine(GUARD)]);
    expect(engagedCodes(run.run.state).map((code) => code.split("~")[0])).toContain(GUARD);
    expect(turnedOf(run.run.state, GUARD).damage).toBe(0);
  });

  lineSpec("308019:A:2", "an ally who survives stays", (effects) => {
    const run = attacked(effects, "f0", GANDALF, [mine(GANDALF)]);
    expect(zoneOf(run.run.state, GANDALF)).toBe("play");
    expect(damage(run.run.state, GANDALF)).toBe(2);
    const guard = attacked(effects, "f0", GUARD, [mine(GUARD)]);
    expect(turnedOf(guard.run.state, GUARD).zone).toBe("engaged");
  });

  lineSpec("308019:A:2", "damage of a shadow effect destroys the ally as usual", (effects) => {
    const run = attacked(effects, VIGILANTE, SCOUT, [mine(SCOUT)]);
    expect(zoneOf(run.run.state, SCOUT)).toBe("discard");
    const turned = attacked(effects, "f0", SCOUT, [mine(SCOUT)]);
    expect(turnedOf(turned.run.state, SCOUT).zone).toBe("engaged");
  });
});

describe("308020 Tribute to Gaur", () => {
  lineSpec("308020:A:1", "keeps the Town from flipping: the Response is not offered at 10 or more", (effects) => {
    const made = make(effects, { stage: "308036", phase: "Travel", staging: [wolves(9), { code: CROWD, upgraded: true }, TRIBUTE, MARKET], heroResources: 1 });
    const run = travel(made, MARKET, ["308027:response:1", "308023:response:1"]);
    expect(run.offered).not.toContain("308023:response:1");
    expect([townOf(run.state).face, townOf(run.state).progress]).toEqual(["B", 10]);
    expect(run.state.stageCleared).toBeFalsy();
  });

  lineSpec("308020:A:2", "choosing it as the current quest triggers the Last Gasp of each Wolf-cult enemy, in staging and engaged", (effects) => {
    const made = make(effects, { seats: 2, stage: "308036", phase: "Planning", staging: [wolves(9), TRIBUTE, COLLECTOR], engaged: [{ code: COLLECTOR, seat: 1 }], heroResources: 1 });
    const chosen = questOn(made, TRIBUTE, ["dh1"]);
    expect(townOf(chosen.state).progress).toBe(5);
    const other = questOn(make(effects, { seats: 2, stage: "308036", phase: "Planning", staging: [wolves(9), TRIBUTE, COLLECTOR], heroResources: 1 }), TOWN, ["dh1"]);
    expect(townOf(other.state).progress).toBe(9);
  });

  lineSpec("308020:A:3", "flips to Wolfsbane Jack instead of being defeated", (effects) => {
    const made = make(effects, { stage: "308036", phase: "Planning", staging: [wolves(6), { code: TRIBUTE, progress: 7 }] });
    const state = questOn(made, TRIBUTE, ["dh1", "dh2"]).state;
    const jack = state.cards[idsOf(state, JACK)[0] ?? idsOf(state, TRIBUTE)[0]!]!;
    expect(jack.face).toBe("B");
    expect(jack.zone).not.toBe("victory");
  });

  lineSpec("308020:B:2", "the first player controls Wolfsbane Jack, and the new first player after the token passes", (effects) => {
    const made = make(effects, { seats: 2, firstPlayer: 0, stage: "308036", phase: "Combat", staging: [wolves(6), { code: TRIBUTE, upgraded: true }], engaged: [{ code: "f3", seat: 0 }, { code: "f3", seat: 1 }] });
    const start = send(opened(made), { type: "Pass" }, made.ctx);
    const before = start.state.cards[idsOf(start.state, JACK)[0]!]!;
    expect([before.zone, before.controller]).toEqual(["play", 0]);
    const state = endRound(made);
    expect(state.cards[idsOf(state, JACK)[0]!]!.controller).toBe(1);
    expect(statOf(state, made.ctx.cards, JACK, "willpower")).toBe(3);
  });

  lineSpec("308020:B:3", "Jack destroyed by a shadow loses the game", (effects) => {
    const run = attack(effects, VIGILANTE, "f3", { stage: "308036", staging: [wolves(6), { code: TRIBUTE, upgraded: true }] }, {
      defender: (made) => idsOf(made.state, JACK)[0]!,
      tweak: (state) => ({ ...state, cards: { ...state.cards, [idsOf(state, JACK)[0]!]: { ...state.cards[idsOf(state, JACK)[0]!]!, damage: 4 } } }),
    });
    expect(run.run.state.lost).toBe(true);
  });

  lineSpec("308020:B:3", "a Jack turned by Orc-eyes who then leaves play loses the game", (effects) => {
    const run = attack(effects, "f0", ORCEYES, { stage: "308036", engaged: [{ code: ORCEYES, seat: 0 }], staging: [wolves(6), { code: TRIBUTE, upgraded: true }] }, {
      defender: (made) => idsOf(made.state, JACK)[0]!,
      tweak: (state) => ({ ...state, cards: { ...state.cards, [idsOf(state, JACK)[0]!]: { ...state.cards[idsOf(state, JACK)[0]!]!, damage: 3 } } }),
    });
    expect(run.run.state.lost).toBe(false);
    const jack = run.run.state.cards[idsOf(run.run.state, "308020~back~turned")[0] ?? ""];
    expect(jack?.zone).toBe("engaged");
    // His 5 hit points, under the players' attacks.
    const worn = { ...run.run.state, cards: { ...run.run.state.cards, [jack!.id]: { ...jack!, damage: 4 } } };
    const made = { state: worn, ctx: run.ctx } as Made;
    let now: Run = playing(made, { state: worn, steps: [] }, (state) => state.window?.kind === "playerAttack");
    now = send(now, { type: "DeclareAttackers", enemyId: jack!.id, attackerIds: [idOf(now.state, "dh2"), idOf(now.state, "dh1")].filter((id) => !now.state.cards[id]!.exhausted) }, run.ctx);
    now = playing(made, now, (state) => state.window?.kind === "playerAttack");
    expect(now.state.lost).toBe(true);
  });
});

describe("308021 The Prancing Pony", () => {
  lineSpec("308021:A:1", "removes 2 progress from the Town at the end of the round", (effects) => {
    const made = make(effects, { phase: "Combat", staging: [town(8)], active: PONY });
    expect(townOf(endRound(made)).progress).toBe(6);
  });

  lineSpec("308021:A:2", "explored by the quest, reveals a Scheme and gives each player a Wolf-cult enemy of a different title, from deck and discard", (effects) => {
    const made = make(effects, { seats: 2, staging: [town(6)], active: { code: PONY, progress: 2 }, piles: { sideQuestDeck: [LOST] }, deck: ["f0", "f0", COLLECTOR, COLLECTOR, "place"], discard: [HARBINGER] });
    const start = opened(made);
    const sent = send(start, { type: "Commit", cardIds: [idOf(start.state, "dh1"), idOf(start.state, "dh2")] }, made.ctx);
    const state = playing(made, sent, (now) => now.phase !== "Quest" && now.window?.kind !== "choose").state;
    expect(zoneOf(state, PONY)).toBe("victory");
    expect(zoneOf(state, LOST)).toBe("staging");
    expect(zoneOf(state, HARBINGER)).toBe("staging");
    expect(idsOf(state, COLLECTOR).filter((id) => state.cards[id]!.zone === "staging")).toHaveLength(1);
  });
});
