// Rules: rr.damage, rr.step-6-4-3, rr.shadow-effects, rr.forced, emce.side-quests-in-play, rr.action, rr.threat-threat-dial, rr.then (data/rules/entries.json); ledger lines of data/printed/alep-standalone-scenarios.json (docs/scenarios/alep-standalone-scenarios/the-scouring-of-the-shire.md)
import { describe, expect, it } from "vitest";

import { answer, endPhase, endRound, reveal, quest, travel, withoutLine } from "../../../../test/harness/card-spec.ts";
import { playedLayout } from "../../../../test/harness/card-spec-play.ts";
import { lineSpec } from "../../../../test/harness/line-spec.ts";
import { answering, finish, fightEnemy, type FightOptions, idOf, legalIntents, revealFromTop, send, start, statOf, tableFromLayout, type Layout } from "../../../../test/harness/scene-kit.ts";
import type { Effect } from "../../../catalog/boundary.ts";
import { EFFECTS } from "../../../effects/index.ts";
import type { EngineStep } from "../../../rules/core/intents.ts";
import type { PlayerIntent } from "../../../rules/engine/reduce.ts";
import type { ScenarioState } from "../../../rules/core/state.ts";
import { syncConstants } from "../../../rules/interpret/constants.ts";

// An audit of The Scouring of the Shire written from the printed lines: each test plays the moment the card prints on the records, and again without the records of its line, where it must fail.
const ID = "the-scouring-of-the-shire";
const STAGE: Layout = { stage: "500002", side: "B" };

const table = (layout: Layout, effects: readonly Effect[] = EFFECTS, extra: readonly string[] = []) => {
  const made = tableFromLayout(ID, layout, { effects, extra });
  return { ...made, state: syncConstants(made.state, made.ctx) };
};
const threatOf = (state: ScenarioState, seat = 0): number => state.seats[seat]?.threat ?? -1;
const damageOf = (state: ScenarioState, code: string): number => state.cards[idOf(state, code)]?.damage ?? 0;

// A fight: `enemy` attacks the first seat (or the seat `engaged` names), with `shadow` dealt to it.
type Table = ReturnType<typeof table>;
const fought = (effects: readonly Effect[], shadow: string, enemy: string, layout: Layout = {}, options: FightOptions<Table> = {}) =>
  fightEnemy<Table, Layout>((made) => table(made, effects), shadow, enemy, { ...STAGE, threat: [20, 20], ...layout }, options);

describe("Feather-capped Shirriff", () => {
  lineSpec("500023:A:1", "its damage to your characters is a threat increase instead: undefended 2 Attack is 2 threat and no damage", (effects) => {
    const done = fought(effects, "f0", "500023", {}, { undefended: true }).run.state;
    expect(damageOf(done, "dh1")).toBe(0);
    expect(threatOf(done)).toBe(22);
  });

  lineSpec("500023:A:2", "gets +1 Attack only while the engaged player's threat (not another's) is higher than its engagement cost 25", (effects) => {
    const attack = (layout: Layout): number => {
      const made = table({ ...STAGE, seats: 2, ...layout }, effects);
      return statOf(made.state, made.ctx.cards, "500023", "attack");
    };
    expect(attack({ threat: [26, 20], engaged: [{ code: "500023", seat: 0 }] })).toBe(3);
    expect(attack({ threat: [25, 20], engaged: [{ code: "500023", seat: 0 }] })).toBe(2);
    expect(attack({ threat: [26, 20], engaged: [{ code: "500023", seat: 1 }] })).toBe(2);
    expect(attack({ threat: [20, 26], engaged: [{ code: "500023", seat: 1 }] })).toBe(3);
  });
});

describe("Thieving Ruffian and Highway Robber", () => {
  // The Ruffian (Attack 3) is defended by dh1 (Defense 2): 1 damage, and the threat rises by the attachments on dh1 only.
  lineSpec("500024:A:1", "attacking you raises your threat by 1 for each attachment on the defending character, and by none for attachments on another character", (effects) => {
    const threat = (attached: NonNullable<Layout["attached"]>): number => threatOf(fought(effects, "f0", "500024", { attached }).run.state);
    expect(threat([{ code: "attachment", to: "dh1" }, { code: "attachment", to: "dh1" }])).toBe(22);
    expect(threat([{ code: "attachment", to: "dh2" }])).toBe(20);
    expect(threat([])).toBe(20);
  });

  // The Robber (Attack 4) against dh1 (Defense 2): 2 damage, or 4 with the +2 Attack.
  const robbed = (effects: readonly Effect[], pick: string, heroResources: number) => {
    const asking = answering(pick);
    const done = fought(effects, "f0", "500025", { heroResources }, { pick: asking.pick }).run.state;
    return { done, asked: asking.asked };
  };
  lineSpec("500025:A:1", "attacking you: discard 1 resource from a hero and no extra Attack, or +2 Attack; with no resource on a hero the +2 Attack is taken", (effects) => {
    const paid = robbed(effects, "discard", 1);
    expect(damageOf(paid.done, "dh1")).toBe(2);
    expect(["dh1", "dh2"].map((code) => paid.done.cards[idOf(paid.done, code)]?.resources ?? 0).reduce((sum, n) => sum + n, 0)).toBe(1);
    const boosted = robbed(effects, "attack", 1);
    expect(damageOf(boosted.done, "dh1")).toBe(4);
    expect(["dh1", "dh2"].map((code) => boosted.done.cards[idOf(boosted.done, code)]?.resources ?? 0)).toEqual([1, 1]);
    expect(damageOf(robbed(effects, "discard", 0).done, "dh1")).toBe(4);
  });
});

// Faramir (06081) is a second hero for the second seat, so that the loss of its stand-in hero does not eliminate the seat.
const FARAMIR = "06081";

describe("Gang of Ruffians", () => {
  // The Gang (Attack 8) attacks the engaged seat's hero undefended with a plain shadow card: 8 damage. The driver takes the Response (or not) and answers each damage point's choice from `picks` (hero codes).
  const gang = (effects: readonly Effect[], options: { take: boolean; picks?: readonly string[]; seat?: 0 | 1; layout?: Layout }) => {
    const seat = options.seat ?? 0;
    const made = table({ ...STAGE, seats: 2, threat: [20, 20], phase: "Encounter", engaged: [{ code: "500026", seat }], deck: ["f0", "f0", "f0"], hand: ["filler", "filler"], ...(seat === 1 ? { heroes: [{ code: FARAMIR, seat: 1 }] } : {}), ...options.layout }, effects, [FARAMIR]);
    const picks = answering(...(options.picks ?? []));
    let run = send(start(made.state), { type: "DeclineEngage" }, made.ctx);
    const pass = (): PlayerIntent | undefined => legalIntents(run.state, made.ctx).find((intent) => intent.type === "Pass" || intent.type === "DeclineAttack" || intent.type === "DeclineEngage");
    for (let guard = 0; guard < 40 && run.state.window?.kind !== "defense"; guard += 1) {
      const next = pass();
      if (!next) break;
      run = send(run, next, made.ctx);
    }
    if (run.state.window?.kind !== "defense") throw new Error(`no defense window: ${JSON.stringify(run.state.window)} ${JSON.stringify(legalIntents(run.state, made.ctx))}`);
    const hero = seat === 0 ? made.hero : made.seat1Hero!;
    run = send(run, { type: "Undefended", heroId: hero }, made.ctx);
    for (let guard = 0; guard < 60 && run.state.window?.kind !== "playerAttack" && !run.state.lost; guard += 1) {
      const window = run.state.window;
      if (window?.kind === "choose") run = send(run, { type: "Choose", optionId: picks.pick(run.state) }, made.ctx);
      else if (window?.kind === "response") {
        const trigger = legalIntents(run.state, made.ctx).find((intent) => intent.type === "Trigger");
        run = send(run, options.take && trigger ? trigger : { type: "Pass" }, made.ctx);
      } else if (window?.kind === "look") run = send(run, { type: "Pass" }, made.ctx);
      else {
        const next = pass();
        if (!next) break;
        run = send(run, next, made.ctx);
      }
    }
    return run.state;
  };
  const handOf = (state: ScenarioState, seat: number): number => (state.seats[seat]?.hand ?? []).length;

  lineSpec("500026:A:1", "the defending player may distribute the damage among their characters: 8 damage as 4 and 4 destroys no hero", (effects) => {
    const split = gang(effects, { take: true, picks: ["dh2", "dh2", "dh2", "dh2", "dh1", "dh1", "dh1", "dh1"] });
    expect([damageOf(split, "dh1"), damageOf(split, "dh2")]).toEqual([4, 4]);
    expect(split.cards[idOf(split, "dh1")]?.zone).toBe("heroes");
  });

  lineSpec("500026:A:2", "after it destroyed one of your characters you discard 1 card at random and raise your threat by 1; the other player and an attack that destroys none lose nothing", (effects) => {
    const destroyed = gang(effects, { take: false });
    expect(destroyed.cards[idOf(destroyed, "dh1")]?.zone).toBe("discard");
    expect([threatOf(destroyed, 0), threatOf(destroyed, 1)]).toEqual([21, 20]);
    expect([handOf(destroyed, 0), handOf(destroyed, 1)]).toEqual([1, 2]);
    const spared = gang(effects, { take: true, picks: ["dh2", "dh2", "dh2", "dh2", "dh1", "dh1", "dh1", "dh1"] });
    expect([threatOf(spared, 0), handOf(spared, 0)]).toEqual([20, 2]);
    const second = gang(effects, { take: false, seat: 1 });
    expect([threatOf(second, 0), threatOf(second, 1)]).toEqual([20, 21]);
    expect([handOf(second, 0), handOf(second, 1)]).toEqual([2, 1]);
  });
});

describe("the shadow effects of the locations and treacheries", () => {
  // f3 (Attack 1, engagement cost 50) is defended by dh1 (Defense 2), so its own attack deals nothing: what changes is the shadow's.
  const shadowed = (effects: readonly Effect[], shadow: string, wanted: readonly string[], layout: Layout = {}, enemy = "f3") => {
    const asking = answering(...wanted);
    const run = fought(effects, shadow, enemy, layout, { pick: asking.pick }).run.state;
    return run;
  };
  const exhaustedOf = (state: ScenarioState, code: string): boolean => state.cards[idOf(state, code)]?.exhausted === true;

  lineSpec("500030:A:2", "Hobbiton Road's shadow deals 1 damage to the defending character, or raises the defending player's threat by 1, as the player chooses", (effects) => {
    const hurt = shadowed(effects, "500030", ["damage"]);
    expect([damageOf(hurt, "dh1"), threatOf(hurt)]).toEqual([1, 20]);
    const raised = shadowed(effects, "500030", ["threat"]);
    expect([damageOf(raised, "dh1"), threatOf(raised)]).toEqual([0, 21]);
  });

  lineSpec("500031:A:2", "Brick Building's shadow deals 2 damage to the defending character, or raises the threat by 2", (effects) => {
    const hurt = shadowed(effects, "500031", ["damage"]);
    expect([damageOf(hurt, "dh1"), threatOf(hurt)]).toEqual([2, 20]);
    const raised = shadowed(effects, "500031", ["threat"]);
    expect([damageOf(raised, "dh1"), threatOf(raised)]).toEqual([0, 22]);
  });

  lineSpec("500032:A:2", "Wooden Shed's shadow raises the threat by 1, or exhausts a character the player controls (the ally here, as chosen)", (effects) => {
    const raised = shadowed(effects, "500032", ["threat"], { play: ["ally"] });
    expect([threatOf(raised), exhaustedOf(raised, "ally")]).toEqual([21, false]);
    const tired = shadowed(effects, "500032", ["exhaust", "ally"], { play: ["ally"] });
    expect([threatOf(tired), exhaustedOf(tired, "ally")]).toEqual([20, true]);
  });

  lineSpec("500034:A:2", "Against the Rules' shadow gives +2 Attack to an attacker whose engagement cost (50) is below the defending player's threat, and raises the threat by 2 when it is not (50 is not higher)", (effects) => {
    // f3 has Attack 1: with +2 it is 3 against Defense 2, so 1 damage.
    const higher = fought(effects, "500034", "f3", { threat: [51, 20] }).run.state;
    expect([damageOf(higher, "dh1"), threatOf(higher)]).toEqual([1, 51]);
    const equal = fought(effects, "500034", "f3", { threat: [50, 20] }).run.state;
    expect([damageOf(equal, "dh1"), threatOf(equal)]).toEqual([0, 52]);
    // The second seat is the defending player: its threat (51) is read, not the first seat's (20).
    const second = fought(effects, "500034", "f3", { seats: 2, engaged: [{ code: "f3", seat: 1 }], threat: [20, 51] }, { defender: (made) => made.seat1Hero! }).run.state;
    expect([damageOf(second, "dh3"), threatOf(second, 1)]).toEqual([1, 51]);
  });

  lineSpec("500036:A:2", "Sharkey's Men's shadow gives a Ruffian an additional attack, which the defending player may cancel by discarding an ally, and gives none to another enemy", (effects) => {
    // Thieving Ruffian (Attack 3): dh1 defends the first attack (1 damage), and is exhausted for the additional attack, which hits it undefended (3 damage).
    const allowed = shadowed(effects, "500036", ["allow"], { play: ["ally"] }, "500024");
    expect([damageOf(allowed, "dh1"), damageOf(allowed, "dh2")]).toEqual([4, 0]);
    const cancelled = shadowed(effects, "500036", ["cancel"], { play: ["ally"] }, "500024");
    expect([damageOf(cancelled, "dh1"), damageOf(cancelled, "dh2")]).toEqual([1, 0]);
    expect(cancelled.cards[idOf(cancelled, "ally")]?.zone).toBe("discard");
    // Feather-capped Shirriff (a Hobbit, not a Ruffian) attacks once: undefended Attack 2 is 2 threat.
    const shirriff = fought(effects, "500036", "500023", {}, { undefended: true }).run.state;
    expect(threatOf(shirriff)).toBe(22);
  });
});

describe("the treacheries of the Sharkey deck and the encounter deck", () => {
  // A table is played to the reveal of one card from the top of the encounter deck by the first player; the answers are the choices the effect opens, in order (`lenient`: without the records no choice opens).
  const revealed = (effects: readonly Effect[], code: string, layout: Layout, ...answers: readonly string[]): ScenarioState =>
    playedLayout(ID, { ...STAGE, threat: [20, 20], deck: ["f0", "f0", "f0"], ...layout }, [reveal(code), ...answers.map(answer)], effects, true).run.state;
  const exhaustedOf = (state: ScenarioState, code: string): boolean => state.cards[idOf(state, code)]?.exhausted === true;
  const zoneOf = (state: ScenarioState, code: string): string | undefined => state.cards[idOf(state, code)]?.zone;

  lineSpec("500011:A:1", "One Ill Turn deals 1 damage to each exhausted character of every player (heroes and allies) and none to a ready one", (effects) => {
    const done = revealed(effects, "500011", { seats: 2, play: [{ code: "ally", seat: 0 }], exhaustedCards: ["dh1", "ally", "dh3"] });
    expect([damageOf(done, "dh1"), damageOf(done, "ally"), damageOf(done, "dh2"), damageOf(done, "dh3")]).toEqual([1, 1, 0, 1]);
  });

  lineSpec("500012:A:1", "Voice of Saruman: a player with an ally deals the ally's Attack (1) to one of their heroes of their choice and discards the ally; a player with none discards all attachments from their hero with the most", (effects) => {
    const done = revealed(effects, "500012", { seats: 2, play: [{ code: "ally", seat: 0 }], attached: [{ code: "attachment", to: "dh3" }, { code: "attachment", to: "dh3" }] }, "dh2");
    expect([damageOf(done, "dh1"), damageOf(done, "dh2"), damageOf(done, "dh3")]).toEqual([0, 1, 0]);
    expect(zoneOf(done, "ally")).toBe("discard");
    const attachments = Object.values(done.cards).filter((card) => card.code === "attachment");
    expect(attachments.map((card) => card.zone)).toEqual(["discard", "discard"]);
  });

  lineSpec("500013:A:1", "Curse Upon the Shire: a player raises threat by 1 for each ally, or with 2 or more allies discards 2 of them; a player with one ally can only raise threat", (effects) => {
    const play = [{ code: "ally", seat: 0 }, { code: "ally", seat: 0 }, { code: "ally", seat: 0 }, { code: "ally", seat: 1 }] as const;
    const discarded = revealed(effects, "500013", { seats: 2, play }, "allies");
    const inPlay = (state: ScenarioState, seat: number): number => Object.values(state.cards).filter((card) => card.code === "ally" && card.zone === "play" && (card.controller ?? 0) === seat).length;
    expect([inPlay(discarded, 0), inPlay(discarded, 1), threatOf(discarded, 0), threatOf(discarded, 1)]).toEqual([1, 1, 20, 21]);
    const raised = revealed(effects, "500013", { seats: 2, play }, "threat");
    expect([inPlay(raised, 0), inPlay(raised, 1), threatOf(raised, 0), threatOf(raised, 1)]).toEqual([3, 1, 23, 21]);
  });

  lineSpec("500034:A:1", "Against the Rules exhausts each character with 3 or more printed Attack (Aragorn, 3) and makes each player who exhausted none choose and exhaust 1 of their own characters", (effects) => {
    // Aragorn (01001) is a second hero of the second seat; the table is built with his printed card.
    const made = table({ ...STAGE, seats: 2, threat: [20, 20], deck: ["f0", "f0", "f0"], heroes: [{ code: "01001", seat: 1 }] }, effects, ["01001"]);
    const steps: EngineStep[] = [];
    const done = finish({ state: revealFromTop(made.state, made.ctx, "500034", steps).state, steps }, made.ctx, answering("dh2").pick).state;
    expect([exhaustedOf(done, "01001"), exhaustedOf(done, "dh3")]).toEqual([true, false]);
    expect([exhaustedOf(done, "dh1"), exhaustedOf(done, "dh2")]).toEqual([false, true]);
  });

  lineSpec("500035:A:1", "Take Him, Lads! raises every player's threat by 4, then each player discards an ally and reduces threat by its printed cost (1), and a player with no ally takes no reduction", (effects) => {
    const done = revealed(effects, "500035", { seats: 2, play: [{ code: "ally", seat: 0 }] });
    expect(zoneOf(done, "ally")).toBe("discard");
    expect([threatOf(done, 0), threatOf(done, 1)]).toEqual([23, 24]);
  });

  lineSpec("500028:A:2", "East Road: the player raises threat by 2, or East Road gains surge and the next card is revealed", (effects) => {
    const layout: Layout = { deck: ["f3", "f0", "f0"] };
    const raised = revealed(effects, "500028", layout, "threat");
    expect([threatOf(raised), zoneOf(raised, "f3")]).toEqual([22, "encounterDeck"]);
    const surged = revealed(effects, "500028", layout, "surge");
    expect([threatOf(surged), zoneOf(surged, "f3")]).toEqual([20, "staging"]);
  });
});

describe("the locations and the quest stages", () => {
  const zoneOf = (state: ScenarioState, code: string): string | undefined => state.cards[idOf(state, code)]?.zone;
  const exhaustedOf = (state: ScenarioState, code: string): boolean => state.cards[idOf(state, code)]?.exhausted === true;
  const revealedBy = (effects: readonly Effect[], code: string, layout: Layout, ...answers: readonly string[]): ScenarioState =>
    playedLayout(ID, { ...STAGE, threat: [20, 20], deck: ["f0", "f0", "f0"], ...layout }, [reveal(code), ...answers.map(answer)], effects, true).run.state;

  lineSpec("500029:A:1", "after Shirriff House becomes the active location each character with 2 or more printed Attack is exhausted (the heroes of both players, 2) and a character with less (the ally, 1) is not", (effects) => {
    // A Thieving Ruffian (engagement cost 25, threat 30) in the staging area opens the engagement window of the encounter phase, which holds the round before the refresh phase readies the characters.
    const done = playedLayout(ID, { ...STAGE, seats: 2, phase: "Travel", threat: [30, 30], staging: ["500029", "500024"], play: ["ally"] }, travel("500029"), effects).run.state;
    expect(done.phase).toBe("Encounter");
    expect(zoneOf(done, "500029")).toBe("activeLocation");
    expect([exhaustedOf(done, "dh1"), exhaustedOf(done, "dh2"), exhaustedOf(done, "dh3"), exhaustedOf(done, "ally")]).toEqual([true, true, true, false]);
  });

  const discarded = (state: ScenarioState, code: string): number => Object.values(state.cards).filter((card) => card.code === code && card.zone === "encounterDiscard").length;

  lineSpec("500033:A:2", "Once Beloved Place gives each location +1 Threat, and discards cards until a location is discarded and adds it to the staging area only when there are fewer locations in staging than players", (effects) => {
    const threatOfCard = (state: ScenarioState, code: string, ctxMade: ReturnType<typeof table>): number => statOf(state, ctxMade.ctx.cards, code, "threat");
    const made = table({ ...STAGE, deck: ["f0", "f0"] }, effects);
    // One player and a location already in the staging area: no search, and the location's Threat 2 is 3.
    const held = revealedBy(effects, "500033", { deck: ["f0", "500030", "f0", "f0"], staging: ["place"] });
    expect([zoneOf(held, "500030"), threatOfCard(held, "place", made)]).toEqual(["encounterDeck", 3]);
    // No location in the staging area: the f0 card above Hobbiton Road is discarded and Hobbiton Road joins the staging area.
    const empty = revealedBy(effects, "500033", { deck: ["f0", "500030", "f0", "f0"] });
    expect([discarded(empty, "f0"), zoneOf(empty, "500030")]).toEqual([1, "staging"]);
    // Two players and one location: fewer than 2, so the search runs.
    const two = revealedBy(effects, "500033", { seats: 2, deck: ["f0", "500030", "f0", "f0"], staging: ["place"] });
    expect(zoneOf(two, "500030")).toBe("staging");
  });

  lineSpec("500003:B:2", "at the end of each round Raise the Shire gains a resource token and raises each player's threat by the total on it: 1 after the first round and 2 after the second, for both players", (effects) => {
    // The threat the same two rounds raise on their own (the resource phases) is read from a run without the line; the tokens add 1 and then 2.
    const rounds = (list: readonly Effect[]): ScenarioState => playedLayout(ID, { stage: "500003", side: "B", seats: 2, phase: "Combat", threat: [20, 20] }, [endRound, answer("stay"), endRound, answer("stay")], list, true).run.state;
    const base = rounds(withoutLine(effects, "500003:B:2"));
    const done = rounds(effects);
    expect([threatOf(done, 0) - threatOf(base, 0), threatOf(done, 1) - threatOf(base, 1)]).toEqual([3, 3]);
    expect(done.cards[idOf(done, "500003")]?.resources).toBe(2);
  });

  lineSpec("500002:B:2", "at the end of the quest phase the first player raises threat by 3 if no progress was placed on Escorted \"Prisoners\" by questing, and nobody does when progress was placed", (effects) => {
    // Two f3 (Threat 3 each) against the committed heroes' Willpower 4: the quest fails, with no progress and 2 threat raised; then the Forced effect raises the first player's by 3.
    const failed = playedLayout(ID, { ...STAGE, phase: "Quest", threat: [20, 20], staging: ["f3", "f3"] }, quest("fail"), effects).run.state;
    expect(threatOf(failed)).toBe(25);
    const placed = playedLayout(ID, { ...STAGE, phase: "Quest", threat: [20, 20] }, quest("success"), effects).run.state;
    expect(threatOf(placed)).toBe(20);
    expect(placed.cards[idOf(placed, "500002")]?.progress).toBe(4);
  });
});

describe("the Actions and When Revealed effects of the quest stages", () => {
  const resourcesOf = (state: ScenarioState, code: string): number => state.cards[idOf(state, code)]?.resources ?? 0;
  const exhaustedOf = (state: ScenarioState, code: string): boolean => state.cards[idOf(state, code)]?.exhausted === true;

  // The stage's Action as a player takes it: the Trigger intent the engine offers on the stage card, then the choice of the hero that pays.
  const acted = (effects: readonly Effect[], layout: Layout, hero: string) => {
    const made = table({ ...STAGE, stage: "500001", setAside: ["500007"], phase: "Planning", ...layout }, effects);
    const stageId = idOf(made.state, "500001");
    const opened = start(made.state);
    const offered = legalIntents(opened.state, made.ctx).find((intent) => intent.type === "Trigger" && intent.cardId === stageId);
    if (!offered) return { made, state: made.state, offered: false };
    const done = finish(send(opened, offered as PlayerIntent, made.ctx), made.ctx, answering(hero).pick);
    return { made, state: done.state, offered: true };
  };

  lineSpec("500001:B:1", "Many Partings' Action exhausts a non-Fellowship hero and discards a resource from its pool, then adds 2 resource tokens to the set-aside Saruman; a hero with no resource cannot pay", (effects) => {
    const paid = acted(effects, { heroResources: 1 }, "dh2");
    expect(paid.offered).toBe(true);
    expect([exhaustedOf(paid.state, "dh2"), resourcesOf(paid.state, "dh2"), exhaustedOf(paid.state, "dh1"), resourcesOf(paid.state, "dh1")]).toEqual([true, 0, false, 1]);
    expect(resourcesOf(paid.state, "500007")).toBe(2);
    expect(acted(effects, { heroResources: 0 }, "dh2").offered).toBe(false);
    // An exhausted hero cannot pay either.
    expect(acted(effects, { heroResources: 1, exhaustedCards: ["dh1", "dh2"] }, "dh2").offered).toBe(false);
  });

  lineSpec("500005:A:1", "The Very Last Stroke, When Revealed in the combat phase, ends the combat phase, and adds Saruman and Gríma's Choice to the staging area", (effects) => {
    // The Battle of Bywater advances when no enemy is in play (500004:B:2): The Very Last Stroke is revealed during the combat phase.
    const done = playedLayout(ID, { ...STAGE, stage: "500004", phase: "Combat", setAside: ["500007", "500015"], threat: [20, 20] }, endPhase, effects, true).run.state;
    expect([done.cards[idOf(done, "500007")]?.zone, done.cards[idOf(done, "500015")]?.zone]).toEqual(["staging", "staging"]);
    expect(done.cards[idOf(done, "500005")]?.zone).toBe("questStage");
  });
});

describe("The Lockholes and Set up Barriers", () => {
  lineSpec("500027:A:2", "The Lockholes, when revealed, takes the highest cost ally its revealer controls (Silverlode Archer, 3, not the cost 1 ally), removes its attachments and tokens and holds it facedown under it, and leaves the other player's allies", (effects) => {
    // the Silverlode Archer (01017, cost 3) is an ally of the first seat with 2 resource tokens and an attachment; the first seat also has a cost 1 ally, and the second seat one of its own.
    const made = table({ ...STAGE, seats: 2, threat: [20, 20], deck: ["f0", "f0", "f0"], play: [{ code: "ally", seat: 0 }, { code: "01017", seat: 0, resources: 2 }, { code: "ally", seat: 1 }], attached: [{ code: "attachment", to: "01017" }] }, effects, ["01017"]);
    const steps: EngineStep[] = [];
    const done = finish({ state: revealFromTop(made.state, made.ctx, "500027", steps).state, steps }, made.ctx).state;
    const archer = done.cards[idOf(done, "01017")];
    expect([archer?.zone, archer?.resources ?? 0, archer?.face]).toEqual(["captured", 0, "down"]);
    expect(archer?.host).toBe(idOf(done, "500027"));
    expect(done.cards[idOf(done, "attachment")]?.zone).toBe("discard");
    expect(Object.values(done.cards).filter((card) => card.code === "ally").map((card) => card.zone)).toEqual(["play", "play"]);
  });

  it("500018:A:2 the Action of Set up Barriers, in the staging area where Raise the Shire leaves it, spends 1 resource of the group and places 3 progress on it", () => {
    const made = table({ ...STAGE, stage: "500003", phase: "Planning", heroResources: 1, staging: ["500018"] });
    const quest = idOf(made.state, "500018");
    const opened = start(made.state);
    const offered = legalIntents(opened.state, made.ctx).find((intent) => intent.type === "Trigger" && intent.cardId === quest);
    expect(offered).toBeDefined();
    const done = finish(send(opened, offered as PlayerIntent, made.ctx), made.ctx);
    expect(done.state.cards[quest]?.progress).toBe(3);
    expect(["dh1", "dh2"].map((code) => done.state.cards[idOf(done.state, code)]?.resources ?? 0).reduce((sum, n) => sum + n, 0)).toBe(1);
  });

  // The encounter side quests whose Action lies in the staging area (emce.side-quests-in-play): the Trigger is offered there, to any player.
  const offeredFor = (layout: Layout, code: string, decline = false) => {
    const made = table({ ...STAGE, stage: "500003", staging: [code], ...layout });
    const card = idOf(made.state, code);
    const opened = start(made.state);
    const moved = decline ? send(opened, { type: "DeclineTravel" } as PlayerIntent, made.ctx) : opened;
    const offered = legalIntents(moved.state, made.ctx).find((intent) => intent.type === "Trigger" && intent.cardId === card);
    return { made, moved, card, offered };
  };

  it("500017:A:1 the Encounter Action of Awake! Fire, Foes! Awake!, in the staging area, engages a Ruffian from the encounter discard pile", () => {
    const { made, moved, offered } = offeredFor({ phase: "Planning", discard: ["500024"] }, "500017");
    expect(offered).toBeDefined();
    const done = finish(send(moved, offered as PlayerIntent, made.ctx), made.ctx);
    expect(done.state.cards[idOf(done.state, "500024")]?.zone).toBe("engaged");
    expect(offeredFor({ phase: "Planning" }, "500017").offered).toBeUndefined();
  });

  it("500021:A:1 the Travel Action of Find the Gaffer, in the staging area, is offered in the travel phase's action window and not in the planning phase, and exhausts a hero to place 2 progress", () => {
    expect(offeredFor({ phase: "Planning" }, "500021").offered).toBeUndefined();
    const { made, moved, card, offered } = offeredFor({ phase: "Travel" }, "500021", true);
    expect(offered).toBeDefined();
    const done = finish(send(moved, offered as PlayerIntent, made.ctx), made.ctx, answering("dh1").pick);
    expect(done.state.cards[card]?.progress).toBe(2);
    expect(done.state.cards[idOf(done.state, "dh1")]?.exhausted).toBe(true);
  });
});
