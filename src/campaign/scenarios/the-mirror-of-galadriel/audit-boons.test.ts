import { describe, expect } from "vitest";
import { lineSpec } from "../../../../test/harness/line-spec.ts";
import { attachTargetCodes, fightEnemy, idOf, statOf, opened, send } from "../../../../test/harness/scene-kit.ts";
import { spawn } from "../../../rules/core/zones.ts";
import { pick } from "../../../../test/harness/pick.ts";
import { RING, STAGE_1, TOWER, runUntil, countIn, progressOn, exhaustedCard, offers, tableOf, triggerAction, zoneOfCode } from "./audit-boons-kit.ts";

const FIVE = ["505011", "505011", "505012", "505013", "505014"];
const FOUR = FIVE.slice(0, 4);

describe("505009:A:2 Ring-bound Soldiers, Response", () => {
  const base = { seats: 1 as const, stage: STAGE_1, active: TOWER, attached: [{ code: RING, to: "dh1" }], play: ["505009"], mirror: { log: [[]] } };
  lineSpec("505009:A:2", "the Ring-lord player may exhaust The One Ring to cut a retreat by 2; declined, the retreat is whole", (effects) => {
    const cut = fightEnemy(tableOf(effects), "505047", "f0", base, { undefended: true });
    expect(progressOn(cut.run.state, TOWER)).toBe(0);
    expect(exhaustedCard(cut.run.state, RING)).toBe(true);
    const whole = fightEnemy(tableOf(effects), "505047", "f0", base, { undefended: true, pick: () => "decline" });
    expect(progressOn(whole.run.state, TOWER)).toBe(2);
    expect(exhaustedCard(whole.run.state, RING)).toBe(false);
    // An exhausted Ring cannot be exhausted: nothing is asked and the retreat is whole.
    const asked: string[] = [];
    const spent = fightEnemy(tableOf(effects), "505047", "f0", { ...base, exhaustedCards: [RING] }, { undefended: true, pick: (state) => (asked.push(...(state.window?.kind === "choose" ? state.window.options : [])), "") });
    expect(asked).toEqual([]);
    expect(progressOn(spent.run.state, TOWER)).toBe(2);
  });
});
describe("505009:A:2 Ring-bound Soldiers, two players", () => {
  const base = { stage: STAGE_1, active: TOWER, attached: [{ code: RING, to: "dh1" }] };
  lineSpec("505009:A:2", "the Soldiers cut only the retreat of their own controller, and the Ring-lord player (the other player) decides", (effects) => {
    // Seat 1 is attacked and retreats: the Soldiers are theirs, the Ring is on seat 0's hero, so seat 0 is asked.
    const askedSeats: number[] = [];
    const layout = { ...base, seats: 2 as const, engaged: [{ code: "f0", seat: 1 }], play: [{ code: "505009", seat: 1 }], mirror: { log: [[], []], second: "505051" } };
    const done = fightEnemy(tableOf(effects), "505047", "f0", layout, { undefended: true, defender: (made) => made.seat1Hero ?? "", pick: (state) => (state.window?.kind === "choose" ? (askedSeats.push(state.window.seat), "exhaust") : "") });
    expect(askedSeats).toEqual([0]);
    expect(progressOn(done.run.state, "505051")).toBe(0);
    // The Soldiers belong to seat 0 and seat 1 retreats: they do not apply.
    const other = fightEnemy(tableOf(effects), "505047", "f0", { ...layout, play: ["505009"] }, { undefended: true, defender: (made) => made.seat1Hero ?? "" });
    expect(progressOn(other.run.state, "505051")).toBe(2);
  });
});

describe("505010:A:1 Chance Meeting, attachment", () => {
  lineSpec("505010:A:1", "attaches to a hero only, and only one copy to a hero", (effects) => {
    const made = tableOf(effects)({ seats: 1, phase: "Planning", hand: ["505010"], play: ["01016"], attached: [] });
    expect(attachTargetCodes(made, "505010").sort()).toEqual(["dh1", "dh2"]);
    const twice = tableOf(effects)({ seats: 1, phase: "Planning", hand: ["505010"], play: ["01016"], attached: [{ code: "505010", to: "dh1" }] });
    expect(attachTargetCodes(twice, "505010")).toEqual(["dh2"]);
  });
});
describe("505010:A:2 Chance Meeting, Action", () => {
  const layout = (log: readonly string[]) => ({ seats: 1 as const, phase: "Planning" as const, attached: [{ code: "505010", to: "dh1" }], deckOf: ["01016", "01039", "01041"], mirror: { log: [log] } });
  lineSpec("505010:A:2", "search the deck for a card, add it to your hand and shuffle; Chance Meeting goes to the victory display", (effects) => {
    const made = tableOf(effects)(layout(FOUR));
    const done = triggerAction(made, made.state, "505010", "505010:action:1", pick("01039"));
    expect(zoneOfCode(done, "01039")).toBe("hand");
    expect(zoneOfCode(done, "505010")).toBe("victory");
    expect(countIn(done, "01016", "deck")).toBe(1);
  });
  lineSpec("505010:A:2", "with 4 boons the card cannot be played or put into play for no cost, with 5 it can be put into play", (effects) => {
    const four = tableOf(effects)(layout(FOUR));
    const run = send(opened(four), { type: "Trigger", cardId: idOf(four.state, "505010"), effectId: "505010:action:1" }, four.ctx);
    const options = run.state.window?.kind === "choose" ? run.state.window.options : [];
    expect(options).not.toContain("putIntoPlay");
    expect(options).not.toContain("play");
    const five = tableOf(effects)(layout(FIVE));
    const done = triggerAction(five, five.state, "505010", "505010:action:1", (state) => (state.window?.kind === "choose" && state.window.options.includes("putIntoPlay") ? "putIntoPlay" : pick("01016")(state)));
    expect(zoneOfCode(done, "01016")).toBe("play");
    expect(zoneOfCode(done, "505010")).toBe("victory");
  });
  lineSpec("505010:A:2", "with 5 boons the searched card may be played for no cost: a 1-cost ally enters play with no resource paid", (effects) => {
    const made = tableOf(effects)(layout(FIVE));
    const done = triggerAction(made, made.state, "505010", "505010:action:1", (state) => (state.window?.kind === "choose" && state.window.options.includes("play") ? "play" : pick("01016")(state)));
    expect(zoneOfCode(done, "01016")).toBe("play");
    expect(Object.values(done.cards).filter((card) => card.zone === "heroes").every((card) => (card.resources ?? 0) === 0)).toBe(true);
  });
});
describe("505011 Drop of Miruvor", () => {
  lineSpec("505011:A:1", "attaches to a hero only", (effects) => {
    const made = tableOf(effects)({ seats: 1, phase: "Planning", hand: ["505011"], play: ["01016"] });
    expect(attachTargetCodes(made, "505011").sort()).toEqual(["dh1", "dh2"]);
  });
  const layout = { seats: 1 as const, phase: "Planning" as const, attached: [{ code: "505011", to: "dh1" }], deckOf: ["01016", "01039", "01041"], exhaustedCards: ["dh1"], threat: [30, 30] as [number, number], mirror: { log: [[]] } };
  const used = (effects: Parameters<typeof tableOf>[0], option: string) => {
    const made = tableOf(effects)(layout);
    return { made, done: triggerAction(made, made.state, "505011", "505011:action:1", pick(option)) };
  };
  lineSpec("505011:A:2", "ready the attached hero; the card goes to the victory display", (effects) => {
    const { done } = used(effects, "ready");
    expect(done.cards[idOf(done, "dh1")]?.exhausted).not.toBe(true);
    expect(zoneOfCode(done, "505011")).toBe("victory");
  });
  lineSpec("505011:A:2", "add 1 resource to the attached hero's pool", (effects) => {
    const { made, done } = used(effects, "resource");
    expect(done.cards[idOf(done, "dh1")]?.resources).toBe((made.state.cards[idOf(made.state, "dh1")]?.resources ?? 0) + 1);
    expect(done.cards[idOf(done, "dh2")]?.resources ?? 0).toBe(made.state.cards[idOf(made.state, "dh2")]?.resources ?? 0);
  });
  lineSpec("505011:A:2", "draw 2 cards", (effects) => {
    const { done } = used(effects, "draw");
    expect(Object.values(done.cards).filter((card) => card.zone === "hand").length).toBe(2);
  });
  lineSpec("505011:A:2", "reduce your threat by 3", (effects) => {
    const { done } = used(effects, "threat");
    expect(done.seats[0]?.threat).toBe(27);
  });
  lineSpec("505011:A:2", "two players: the attached hero of the other player is readied and the actor draws", (effects) => {
    const made = tableOf(effects)({ seats: 2, phase: "Planning", attached: [{ code: "505011", to: "dh3" }], deckOf: ["01016", "01039", "01041"], exhaustedCards: ["dh3"], mirror: { log: [[], []] } });
    const done = triggerAction(made, made.state, "505011", "505011:action:1", pick("ready"));
    expect(done.cards[idOf(done, "dh3")]?.exhausted).not.toBe(true);
  });
});
describe("505012 Mallorn Bow", () => {
  lineSpec("505012:A:1", "attaches to a hero only, one copy to a hero", (effects) => {
    const made = tableOf(effects)({ seats: 1, phase: "Planning", hand: ["505012"], play: ["01016"], attached: [{ code: "505012", to: "dh1" }] });
    expect(attachTargetCodes(made, "505012")).toEqual(["dh2"]);
  });
  lineSpec("505012:A:2", "alone the hero gains ranged and +2 Attack; the Bow adds nothing to a hero that carries none", (effects) => {
    const made = tableOf(effects)({ seats: 1, phase: "Planning", attached: [{ code: "505012", to: "dh1" }] });
    expect(statOf(made.state, made.cards, "dh1", "attack")).toBe(4);
    expect(statOf(made.state, made.cards, "dh1", "ranged")).toBeGreaterThan(0);
    expect(statOf(made.state, made.cards, "dh2", "attack")).toBe(2);
    expect(statOf(made.state, made.cards, "dh2", "ranged")).toBe(0);
  });
  lineSpec("505012:A:2", "with two players the hero gets +1 Attack only", (effects) => {
    const made = tableOf(effects)({ seats: 2, phase: "Planning", attached: [{ code: "505012", to: "dh1" }] });
    expect(statOf(made.state, made.cards, "dh1", "attack")).toBe(3);
    expect(statOf(made.state, made.cards, "dh1", "ranged")).toBeGreaterThan(0);
  });
});
describe("505013 The Lady's Favor", () => {
  lineSpec("505013:A:1", "attaches to a hero only, one copy to a hero", (effects) => {
    const made = tableOf(effects)({ seats: 1, phase: "Planning", hand: ["505013"], play: ["01016"], attached: [{ code: "505013", to: "dh1" }] });
    expect(attachTargetCodes(made, "505013")).toEqual(["dh2"]);
  });
  const stats = (effects: Parameters<typeof tableOf>[0], log: readonly string[]) => {
    const made = tableOf(effects)({ seats: 1, phase: "Planning", attached: [{ code: "505013", to: "dh1" }], mirror: { log: [log] } });
    return (["willpower", "attack", "defense"] as const).map((stat) => statOf(made.state, made.cards, "dh1", stat));
  };
  lineSpec("505013:A:2", "+1 Willpower, +1 Attack and +1 Defense with fewer than 5 boons; +2 each with 5 or more", (effects) => {
    expect(stats(effects, FOUR)).toEqual([3, 3, 3]);
    expect(stats(effects, FIVE)).toEqual([4, 4, 4]);
  });
  lineSpec("505013:A:2", "the boons counted are the log of the player: with two players, 5 boons of the other player do not count", (effects) => {
    const made = tableOf(effects)({ seats: 2, phase: "Planning", attached: [{ code: "505013", to: "dh1" }], mirror: { log: [FOUR, FIVE] } });
    expect(statOf(made.state, made.cards, "dh1", "attack")).toBe(3);
    const mine = tableOf(effects)({ seats: 2, phase: "Planning", attached: [{ code: "505013", to: "dh1" }], mirror: { log: [FIVE, FOUR] } });
    expect(statOf(mine.state, mine.cards, "dh1", "attack")).toBe(4);
  });
});
describe("505014 A New Alliance", () => {
  lineSpec("505014:A:1", "attaches to a hero only, one copy for the player", (effects) => {
    const made = tableOf(effects)({ seats: 1, phase: "Planning", hand: ["505014"], play: ["01016"] });
    expect(attachTargetCodes(made, "505014").sort()).toEqual(["dh1", "dh2"]);
    const twice = tableOf(effects)({ seats: 1, phase: "Planning", hand: ["505014"], attached: [{ code: "505014", to: "dh1" }] });
    expect(attachTargetCodes(twice, "505014")).toEqual([]);
  });
  lineSpec("505014:A:2", "each character you control gets +1 Defense, and +1 Attack with 5 or more boons", (effects) => {
    const four = tableOf(effects)({ seats: 1, phase: "Planning", attached: [{ code: "505014", to: "dh1" }], play: ["01016"], mirror: { log: [FOUR] } });
    expect(["dh1", "dh2", "01016"].map((code) => statOf(four.state, four.cards, code, "defense"))).toEqual([3, 3, 2]);
    expect(["dh1", "dh2", "01016"].map((code) => statOf(four.state, four.cards, code, "attack"))).toEqual([2, 2, 0]);
    const five = tableOf(effects)({ seats: 1, phase: "Planning", attached: [{ code: "505014", to: "dh1" }], play: ["01016"], mirror: { log: [FIVE] } });
    expect(["dh1", "dh2", "01016"].map((code) => statOf(five.state, five.cards, code, "attack"))).toEqual([3, 3, 1]);
  });
  lineSpec("505014:A:2", "characters of the other player get nothing", (effects) => {
    const made = tableOf(effects)({ seats: 2, phase: "Planning", attached: [{ code: "505014", to: "dh1" }], mirror: { log: [FIVE, FIVE] } });
    expect(statOf(made.state, made.cards, "dh3", "defense")).toBe(2);
    expect(statOf(made.state, made.cards, "dh3", "attack")).toBe(2);
    expect(statOf(made.state, made.cards, "dh1", "defense")).toBe(3);
  });
});
describe("505015 Flask of Miruvor", () => {
  lineSpec("505015:A:1", "attaches to a hero only", (effects) => {
    const made = tableOf(effects)({ seats: 1, phase: "Planning", hand: ["505015"], play: ["01016"] });
    expect(attachTargetCodes(made, "505015").sort()).toEqual(["dh1", "dh2"]);
  });
  const layout = { seats: 1 as const, phase: "Planning" as const, attached: [{ code: "505015", to: "dh1" }], victory: ["505011", "505011", "505011", "505011", "505012"], mirror: { log: [[]] } };
  const hostsOfDrops = (state: Parameters<typeof zoneOfCode>[0]): string[] => Object.values(state.cards).filter((card) => card.code === "505011" && card.zone !== "victory").map((card) => state.cards[card.host ?? ""]?.code ?? "none");
  lineSpec("505015:A:2", "choose up to 3 copies of Drop of Miruvor in the victory display and attach them to heroes you control; the Flask goes to the victory display", (effects) => {
    const made = tableOf(effects)(layout);
    const done = triggerAction(made, made.state, "505015", "505015:action:1", pick("505011", "dh2"));
    expect(hostsOfDrops(done)).toEqual(["dh2", "dh2", "dh2"]);
    expect(countIn(done, "505011", "victory")).toBe(1);
    expect(zoneOfCode(done, "505015")).toBe("victory");
    expect(zoneOfCode(done, "505012")).toBe("victory");
  });
  lineSpec("505015:A:2", "the player may stop after one copy ('up to'), and a card that is no Drop is not offered", (effects) => {
    const made = tableOf(effects)(layout);
    const offered: string[] = [];
    const done = triggerAction(made, made.state, "505015", "505015:action:1", (state) => {
      if (state.window?.kind === "choose") offered.push(...state.window.options.map((option) => state.cards[option]?.code ?? option));
      return pick("done", "dh1")(state);
    });
    expect(hostsOfDrops(done)).toEqual([]);
    expect(offered).not.toContain("505012");
    let count = 0;
    const one = triggerAction(made, made.state, "505015", "505015:action:1", (state) => (state.window?.kind === "choose" && state.window.options.includes("done") && count++ >= 1 ? "done" : pick("505011", "dh1")(state)));
    expect(hostsOfDrops(one)).toEqual(["dh1"]);
  });
  lineSpec("505015:A:2", "the hosts are the heroes you control: with two players the hero of the other player is not offered", (effects) => {
    const made = tableOf(effects)({ ...layout, seats: 2, mirror: { log: [[], []] } });
    const hosts: string[] = [];
    triggerAction(made, made.state, "505015", "505015:action:1", (state) => {
      if (state.window?.kind === "choose" && state.window.options.some((option) => state.cards[option]?.zone === "heroes")) hosts.push(...state.window.options.map((option) => state.cards[option]?.code ?? ""));
      return pick("505011", "dh1")(state);
    });
    expect([...new Set(hosts)].sort()).toEqual(["dh1", "dh2"]);
  });
});
describe("505016 Eagles are Coming!", () => {
  lineSpec("505016:A:1", "attaches to a hero only, one copy for the player", (effects) => {
    const made = tableOf(effects)({ seats: 1, phase: "Planning", hand: ["505016"], play: ["01016"] });
    expect(attachTargetCodes(made, "505016").sort()).toEqual(["dh1", "dh2"]);
    const twice = tableOf(effects)({ seats: 1, phase: "Planning", hand: ["505016"], attached: [{ code: "505016", to: "dh1" }] });
    expect(attachTargetCodes(twice, "505016")).toEqual([]);
  });
  const layout = { seats: 1 as const, phase: "Planning" as const, attached: [{ code: "505016", to: "dh1" }], mirror: { log: [[]] } };
  const withDiscardedHeroes = (made: ReturnType<ReturnType<typeof tableOf>>, count: number) => {
    let state = made.state;
    for (let i = 0; i < count; i += 1) state = spawn(state, "dh2", { zone: "discard", seat: 0 }).state;
    return state;
  };
  const eagles = (state: Parameters<typeof zoneOfCode>[0]): number => Object.values(state.cards).filter((card) => card.code === "02119" && card.zone === "play").length;
  lineSpec("505016:A:2", "in the 6th round: an Eagle ally is put into play from the collection and the card goes to the victory display", (effects) => {
    const made = tableOf(effects, 6)(layout);
    const done = triggerAction(made, made.state, "505016", "505016:action:1", pick("02119"));
    expect(eagles(done)).toBe(1);
    expect(zoneOfCode(done, "505016")).toBe("victory");
  });
  lineSpec("505016:A:2", "it is not offered in the 5th or the 7th round", (effects) => {
    for (const round of [5, 7]) {
      const made = tableOf(effects, round)(layout);
      expect(offers(made, made.state, "505016:action:1")).toBe(false);
    }
    const six = tableOf(effects, 6)(layout);
    expect(offers(six, six.state, "505016:action:1")).toBe(true);
  });
  lineSpec("505016:A:2", "once more for each hero in your discard pile: 2 heroes there bring 3 Eagles", (effects) => {
    const made = tableOf(effects, 6)(layout);
    const state = withDiscardedHeroes(made, 2);
    const done = triggerAction(made, state, "505016", "505016:action:1", pick("02119"));
    expect(eagles(done)).toBe(3);
  });
});
describe("505017 The Will of Ilúvatar", () => {
  lineSpec("505017:A:1", "attaches to your play area, one copy for each player", (effects) => {
    const made = tableOf(effects)({ seats: 1, phase: "Planning", hand: ["505017"], mirror: { log: [[]] } });
    expect(attachTargetCodes(made, "505017")).toEqual([""]);
    const twice = tableOf(effects)({ seats: 1, phase: "Planning", hand: ["505017"], play: ["505017"], mirror: { log: [[]] } });
    expect(attachTargetCodes(twice, "505017")).toEqual([]);
  });
  // A hero with +6 Attack (a stand-in boost) attacks the enemy; the damage it takes shows its Defense.
  const strikeFor = (effects: Parameters<typeof tableOf>[0], enemy: string, boons: number, use: boolean, seats: 1 | 2 = 1, mine = 0): number => {
    const log = Array.from({ length: boons }, () => "505011");
    const made = tableOf(effects)({ seats, phase: "PlayerAttacks", engaged: [{ code: enemy, seat: 0 }], play: ["505017"], mirror: { log: seats === 2 ? [log, mine === 0 ? [] : Array.from({ length: mine }, () => "505011")] : [log] } });
    const strong = { ...made.state, modifiers: [...made.state.modifiers, { instanceId: made.hero, sourceId: made.hero, stat: "attack" as const, amount: 6, until: "endOfPhase" as const }] };
    const declared = send(opened(made, strong), { type: "DeclareAttackers", enemyId: idOf(strong, enemy), attackerIds: [made.hero] }, made.ctx);
    const done = runUntil(made, declared, { use: use ? ["505017:response:1"] : [], stop: (state) => (state.cards[idOf(state, enemy)]?.damage ?? 0) > 0 });
    return done.state.cards[idOf(done.state, enemy)]?.damage ?? 0;
  };
  lineSpec("505017:A:2", "declared against a Villain enemy, its Defense is lowered by the boons you earned: Sauron (Defense 10) takes 8 - 7 + 3", (effects) => {
    expect(strikeFor(effects, "505057", 3, false)).toBe(0);
    expect(strikeFor(effects, "505057", 3, true)).toBe(1);
    expect(strikeFor(effects, "505057", 5, true)).toBe(3);
    // An enemy that is no Villain keeps its Defense (f0: 1).
    expect(strikeFor(effects, "f0", 3, true)).toBe(7);
  });
  lineSpec("505017:A:2", "X counts the boons of the player who declares, not those of the other player", (effects) => {
    expect(strikeFor(effects, "505057", 0, true, 2, 5)).toBe(0);
    expect(strikeFor(effects, "505057", 5, true, 2, 0)).toBe(3);
  });
});
describe("505018 Word of Healing", () => {
  lineSpec("505018:A:1", "attaches to a hero only", (effects) => {
    const made = tableOf(effects)({ seats: 1, phase: "Planning", hand: ["505018"], play: ["01016"] });
    expect(attachTargetCodes(made, "505018").sort()).toEqual(["dh1", "dh2"]);
  });
  const layout = { seats: 2 as const, phase: "Planning" as const, attached: [{ code: "505018", to: "dh1" }], mirror: { log: [[], []] } };
  // The other player's hero and three attachments lie in that player's discard pile; a hero of the first player lies there too when `own`.
  const withDiscard = (made: ReturnType<ReturnType<typeof tableOf>>, own = false) => {
    let state = spawn(made.state, "dh3", { zone: "discard", seat: 1 }).state;
    for (const code of ["505011", "505012", "505013"]) state = spawn(state, code, { zone: "discard", seat: 1 }).state;
    if (own) state = spawn(state, "dh2", { zone: "discard", seat: 0 }).state;
    return state;
  };
  const hosts = (state: Parameters<typeof zoneOfCode>[0], code: string): string[] => Object.values(state.cards).filter((card) => card.code === code && card.zone !== "discard").map((card) => state.cards[card.host ?? ""]?.code ?? "none");
  lineSpec("505018:A:2", "a hero in any player's discard pile returns to play under its owner's control; the card goes to the victory display", (effects) => {
    const made = tableOf(effects)(layout);
    const state = withDiscard(made);
    const done = triggerAction(made, state, "505018", "505018:action:1", pick("dh3", "done"));
    const hero = done.cards[Object.keys(done.cards).find((id) => done.cards[id]?.code === "dh3" && done.cards[id]?.zone === "heroes")!];
    expect(hero?.controller).toBe(1);
    expect(hero?.zone).toBe("heroes");
    expect(zoneOfCode(done, "505018")).toBe("victory");
  });
  lineSpec("505018:A:2", "its owner may attach up to 2 attachments from their discard pile to it, and no more", (effects) => {
    const made = tableOf(effects)(layout);
    const state = withDiscard(made);
    const done = triggerAction(made, state, "505018", "505018:action:1", pick("dh3", "505011", "505012", "505013"));
    const attached = ["505011", "505012", "505013"].flatMap((code) => hosts(done, code));
    expect(attached).toEqual(["dh3", "dh3"]);
    const askedSeats: number[] = [];
    let taken = 0;
    const one = triggerAction(made, state, "505018", "505018:action:1", (st) => {
      if (st.window?.kind === "choose" && st.window.options.includes("none")) {
        askedSeats.push(st.window.seat);
        taken += 1;
        return taken === 1 ? pick("505011")(st) : "none";
      }
      return pick("dh3")(st);
    });
    expect(["505011", "505012", "505013"].flatMap((code) => hosts(one, code))).toEqual(["dh3"]);
    // The owner of the hero, not the player who used the card, decides.
    expect([...new Set(askedSeats)]).toEqual([1]);
  });
  lineSpec("505018:A:2", "it is not offered when no hero lies in a discard pile", (effects) => {
    const made = tableOf(effects)(layout);
    expect(offers(made, made.state, "505018:action:1")).toBe(false);
    expect(offers(made, withDiscard(made), "505018:action:1")).toBe(true);
  });
});
