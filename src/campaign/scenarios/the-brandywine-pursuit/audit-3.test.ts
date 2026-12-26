import { describe, expect, it } from "vitest";

import { lineSpec } from "../../../../test/harness/line-spec.ts";
import { idOf, legalIntents, legalTargets, opened, send, zoneOf } from "../../../../test/harness/scene-kit.ts";
import { ADDER, AGILE, AXE, BEAVER, BRAWNY, CURRENT, DETOUR, GORGE, RATS, ROCKS, ROPES, SANDBANK, SWANS, TORCH, WHITE, activeCode, card, damageOn, enemiesAttack, lineShows, make, nextRound, offered, on, quest, raft, reveal, strike, tokens, type Script } from "./audit-kit.ts";

// Audit of the printed lines of The Brandywine Pursuit's enemies, Sandbank, treacheries and side quest (310097 to 310107), from data/printed/fell-summer.json and docs/scenarios/fell-summer/the-brandywine-pursuit.md.

const [SPEAR, COURAGE] = ["01029", "01057"];
type Extra = Parameters<typeof make>[0];
type Records = Parameters<typeof make>[1];
const BLANKS = Array<string>(8).fill("treachery");

/** `enemy` engaged with the first player attacks with `shadow` as its shadow card; the players' attack window is left open. */
const attacked = (effects: Records, shadow: string, enemy: string, layout: Extra = {}, script: Script = {}) => {
  const made = make({ phase: "Encounter", play: [raft(15)], engaged: [enemy], deck: [shadow, ...BLANKS], ...layout }, effects);
  return { made, after: enemiesAttack(made, script) };
};
/** The players attack the engaged enemy with these characters. */
const attack = (effects: Records, enemy: string, attackers: readonly string[], layout: Extra = {}) => {
  const made = make({ phase: "PlayerAttacks", play: [raft(15)], engaged: [enemy], deck: BLANKS, ...layout }, effects);
  return { made, after: strike(made, enemy, attackers) };
};

describe("310097 Agile Assailant", () => {
  lineShows("310097:A:1", "no combat damage from fewer than 3 attackers; from 3 it takes it", (effects) => {
    expect(damageOn(attack(effects, AGILE, ["dh1", "dh2"]).after.state, AGILE)).toBe(0);
    // Attack 2 + 2 + 1 against Defense 2 destroys it (3 hit points).
    expect(zoneOf(attack(effects, AGILE, ["dh1", "dh2", "ally"], { play: [raft(15), "ally"] }).after.state, AGILE)).toBe("encounterDiscard");
  });

  lineShows("310097:A:2", "shadow: the attacker still in play at the end of the combat phase takes 1 token", (effects) => {
    const { made, after } = attacked(effects, AGILE, TORCH);
    const end = on(made, after, (state) => state.phase !== "Combat");
    const next = nextRound(made, end);
    // 1 for the shadow, 1 for the Torch Wielder and 1 for the round.
    expect(tokens(next.state)).toBe(12);
  });

  it("310097:A:2 destroyed before the end of the combat phase: no token", () => {
    const { made, after } = attacked(undefined, AGILE, TORCH, { engaged: [{ code: TORCH, seat: 0, damage: 3 }] });
    const next = nextRound(made, strike(made, TORCH, ["dh1", "dh2"], {}, after));
    expect([zoneOf(next.state, TORCH), tokens(next.state)]).toEqual(["encounterDiscard", 14]);
  });
});

describe("310098 Brawny Outlaw", () => {
  lineShows("310098:A:1", "each excess point of its combat damage takes a token from the defender's player", (effects) => {
    // Attack 5 against the ally's Defense 1: 4 damage, 2 hit points, 2 excess.
    const ally = attacked(effects, "treachery", BRAWNY, { play: [raft(15), "ally"] }, { defend: ["ally"] });
    expect([zoneOf(ally.after.state, "ally"), tokens(ally.after.state)]).toEqual(["discard", 13]);
    const hero = attacked(effects, "treachery", BRAWNY, { heroes: [] }, { defend: ["dh1"] });
    expect([damageOn(hero.after.state, "dh1"), tokens(hero.after.state)]).toEqual([3, 15]);
  });

  it("310098:A:1 two players: the engaged player's Raft", () => {
    const made = make({ seats: 2, phase: "Encounter", play: [raft(15, 0), raft(15, 1), { code: "ally", seat: 1 }], engaged: [{ code: BRAWNY, seat: 1 }], deck: BLANKS });
    const after = enemiesAttack(made, { defend: ["ally"] });
    expect([tokens(after.state, 0), tokens(after.state, 1)]).toEqual([15, 13]);
  });

  lineShows("310098:A:2", "shadow: the excess damage of this attack takes tokens", (effects) => {
    // A Torch Wielder (Attack 2) on a defender with 2 hit points and Defense 1 whose 1 damage leaves 1: no excess; with 2 damage already and 6 hit points, undefended on a hero with 5 damage, 1 excess.
    const made = make({ phase: "Encounter", play: [raft(15)], engaged: [TORCH], deck: [BRAWNY, ...BLANKS] }, effects);
    const hurt = { ...made, state: { ...made.state, cards: { ...made.state.cards, [made.hero]: { ...made.state.cards[made.hero]!, damage: 5 } } } };
    const after = enemiesAttack(hurt);
    expect([zoneOf(after.state, "dh1"), tokens(after.state)]).toEqual(["discard", 14]);
  });

  it("310098:A:1 and the shadow on itself each take their own tokens", () => {
    const made = make({ phase: "Encounter", play: [raft(15), "ally"], engaged: [BRAWNY], deck: [BRAWNY, ...BLANKS] });
    const after = enemiesAttack(made, { defend: ["ally"] });
    expect(tokens(after.state)).toBe(11);
  });
});

describe("310099 Torch Wielder", () => {
  lineShows("310099:A:1", "at the end of the round each engaged one takes 1 token from its player's Raft; in staging none", (effects) => {
    const made = make({ seats: 2, play: [raft(15, 0), raft(15, 1)], engaged: [{ code: TORCH, seat: 1 }, { code: TORCH, seat: 1 }], staging: [TORCH], deck: BLANKS, threat: [1, 1] }, effects);
    const after = nextRound(made, quest(made, []));
    expect([tokens(after.state, 0), tokens(after.state, 1)]).toEqual([14, 12]);
  });

  lineShows("310099:A:2", "shadow: discard a character or take 1 token", (effects) => {
    const token = attacked(effects, TORCH, "f0", { play: [raft(15), "ally"] }, { answers: ["raft"] });
    expect([tokens(token.after.state), zoneOf(token.after.state, "ally")]).toEqual([14, "play"]);
    const gone = attacked(effects, TORCH, "f0", { play: [raft(15), "ally"] }, { answers: ["discard", "ally"] });
    expect([tokens(gone.after.state), zoneOf(gone.after.state, "ally")]).toEqual([15, "discard"]);
  });
});

describe("310100 Overbourn Adder", () => {
  lineShows("310100:A:1", "is dealt no shadow card", (effects) => {
    const { after } = attacked(effects, ROCKS, ADDER, {}, {});
    expect([zoneOf(after.state, ROCKS), tokens(after.state)]).toEqual(["encounterDeck", 15]);
  });

  lineSpec("310100:A:2", "after it attacks, an Item of the defender is discarded; with none the defender is", (effects) => {
    const item = attacked(effects, "treachery", ADDER, { attached: [{ code: AXE, to: "dh1" }] }, { defend: ["dh1"] });
    expect([zoneOf(item.after.state, AXE), zoneOf(item.after.state, "dh1")]).toEqual(["discard", "heroes"]);
    const other = attacked(effects, "treachery", ADDER, { attached: [{ code: COURAGE, to: "dh1" }] }, { defend: ["dh1"] });
    expect([zoneOf(other.after.state, COURAGE), zoneOf(other.after.state, "dh1")]).toEqual(["discard", "discard"]);
  });

  it("310100:A:2 two Items: one of the player's choice", () => {
    const made = make({ phase: "Encounter", play: [raft(15)], engaged: [ADDER], deck: BLANKS, attached: [{ code: AXE, to: "dh1" }, { code: "01040", to: "dh1" }] });
    const after = enemiesAttack(made, { defend: ["dh1"], answers: ["01040"] });
    expect([zoneOf(after.state, "01040"), zoneOf(after.state, AXE)]).toEqual(["discard", "play"]);
  });

  it("310100:A:2 an undefended attack discards nothing", () => {
    const { after } = attacked(undefined, "treachery", ADDER, { attached: [{ code: AXE, to: "dh1" }] });
    expect([zoneOf(after.state, AXE), zoneOf(after.state, "dh1"), damageOn(after.state, "dh1")]).toEqual(["play", "heroes", 3]);
  });
});

describe("310101 Withywindle Rats", () => {
  lineShows("310101:A:1", "is dealt no shadow card", (effects) => {
    const { after } = attacked(effects, ROCKS, RATS);
    expect([zoneOf(after.state, ROCKS), tokens(after.state)]).toEqual(["encounterDeck", 15]);
  });

  it("310101:A:1 surge: the next card is revealed", () => {
    const made = make({ play: [raft(15)], deck: ["f3"] });
    const after = reveal(made, RATS);
    expect([zoneOf(after.state, RATS), zoneOf(after.state, "f3")]).toEqual(["staging", "staging"]);
  });

  lineSpec("310101:A:2", "attacks the engaged player three times in the combat phase, and three times again the next round", (effects) => {
    const made = make({ seats: 2, phase: "Encounter", play: [raft(15, 0), raft(15, 1)], engaged: [{ code: RATS, seat: 1 }], deck: [...BLANKS, ...BLANKS], threat: [1, 1] }, effects);
    // Attack 1 against Defense 2 does nothing, so each attack is undefended.
    const one = enemiesAttack(made);
    expect([damageOn(one.state, "dh3"), damageOn(one.state, "dh1")]).toEqual([3, 0]);
    const again = on(made, one, (state) => state.round === 1 && state.phase === "Combat" && state.window?.kind === "playerAttack");
    // Three more; the hero has 6 hit points.
    expect(zoneOf(again.state, "dh3")).not.toBe("heroes");
  });

  lineShows("310101:A:3", "shadow: 1 damage to the attacker and to the defender", (effects) => {
    const { after } = attacked(effects, RATS, TORCH, {}, { defend: ["dh1"] });
    expect([damageOn(after.state, TORCH), damageOn(after.state, "dh1")]).toEqual([1, 1]);
  });

  it("310101:A:3 undefended: the attacker takes 1; one destroyed by it deals nothing", () => {
    const hurt = attacked(undefined, RATS, TORCH);
    expect([damageOn(hurt.after.state, TORCH), damageOn(hurt.after.state, "dh1")]).toEqual([1, 2]);
    const dead = attacked(undefined, RATS, TORCH, { engaged: [{ code: TORCH, seat: 0, damage: 3 }] });
    expect([zoneOf(dead.after.state, TORCH), damageOn(dead.after.state, "dh1")]).toEqual(["encounterDiscard", 0]);
  });
});

describe("310102 Zealous Beaver", () => {
  lineShows("310102:A:1", "no shadow card, and no character may defend, a Sentinel of another player included", (effects) => {
    const made = make({ seats: 2, phase: "Encounter", play: [raft(15, 0), raft(15, 1), { code: SPEAR, seat: 1 }], engaged: [BEAVER], deck: [ROCKS, ...BLANKS] }, effects);
    const at = on(made, send(opened(made), { type: "DeclineEngage" }, made.ctx), (state) => state.window?.kind === "defense");
    expect(legalTargets(at.state, { type: "DeclareDefender" }, made.ctx)).toEqual([]);
    expect(zoneOf(at.state, ROCKS)).toBe("encounterDeck");
  });

  lineSpec("310102:A:2", "its damage is canceled and as many tokens leave the Raft of the damaged character's player", (effects) => {
    const made = make({ seats: 2, phase: "Encounter", play: [raft(15, 0), raft(15, 1)], engaged: [{ code: BEAVER, seat: 1 }], deck: BLANKS }, effects);
    const after = enemiesAttack(made);
    expect([damageOn(after.state, "dh3"), tokens(after.state, 0), tokens(after.state, 1)]).toEqual([0, 15, 14]);
  });
});

/** The quest with `will` of the two heroes, an active location and Sandbank in staging. */
const sandbank = (effects: Records, layout: Extra = {}) => make({ play: [raft(15)], active: { code: DETOUR, progress: 0 }, staging: [SANDBANK], deck: BLANKS, ...layout }, effects);

describe("310103 Sandbank", () => {
  lineSpec("310103:A:1", "takes quest progress before the active location", (effects) => {
    // Attack 4 (battle) against Threat 3: 1 progress.
    const made = sandbank(effects);
    const after = quest(made, ["dh1", "dh2"]);
    expect([card(after.state, SANDBANK).progress, card(after.state, DETOUR).progress]).toEqual([1, 0]);
  });

  lineShows("310103:A:1", "once it is explored the rest goes on the active location, and no River card comes up", (effects) => {
    const made = sandbank(effects, { staging: [{ code: SANDBANK, progress: 4 }], active: { code: WHITE, progress: 0 }, piles: { riverDeck: [GORGE] } });
    const after = quest(made, ["dh1", "dh2"], { answers: [] });
    // Willpower 4 against Threat 3: the 1 progress explores the Sandbank.
    expect([zoneOf(after.state, SANDBANK), card(after.state, WHITE).progress, activeCode(after.state)]).toEqual(["encounterDiscard", 0, WHITE]);
  });

  lineShows("310103:A:1", "cannot be travelled to", (effects) => {
    const made = make({ phase: "Travel", play: [raft(15)], staging: [SANDBANK, "place"], deck: BLANKS }, effects);
    const targets = legalIntents(opened(made).state, made.ctx);
    expect(targets.some((intent) => intent.type === "Travel")).toBe(true);
    expect(() => send(opened(made), { type: "Travel", locationId: idOf(made.state, SANDBANK) }, made.ctx)).toThrow();
  });

  lineShows("310103:A:2", "a Quest Action of any player: exhaust a character for its Attack in progress", (effects) => {
    const made = make({ seats: 2, play: [raft(15, 0), raft(15, 1), "01031"], staging: [SANDBANK], deck: BLANKS }, effects);
    expect(offered(opened(made).state, made, "310103:action:1")).toBe(true);
    const after = on(made, opened(made), (state) => card(state, SANDBANK).progress > 0 && state.window?.kind !== "choose", { use: ["310103:action:1"], answers: ["01031"] });
    // Beorn: Attack 3.
    expect([card(after.state, SANDBANK).progress, card(after.state, "01031").exhausted]).toEqual([3, true]);
  });

  it("310103:A:2 the second player may trigger it", () => {
    const made = make({ seats: 2, play: [raft(15, 0), raft(15, 1)], staging: [{ code: SANDBANK, progress: 3 }], exhaustedCards: ["dh1", "dh2"], deck: BLANKS });
    const after = on(made, opened(made), (state) => card(state, SANDBANK).zone !== "staging", { use: ["310103:action:1"] });
    expect([zoneOf(after.state, SANDBANK), card(after.state, "dh3").exhausted]).toEqual(["encounterDiscard", true]);
  });

  it("310103:A:2 not outside the quest phase", () => {
    for (const phase of ["Planning", "Travel", "Encounter"] as const) {
      const made = make({ phase, play: [raft(15)], staging: [SANDBANK], deck: BLANKS });
      expect(offered(opened(made).state, made, "310103:action:1")).toBe(false);
    }
  });
});

describe("310104 Enraged Swans", () => {
  lineShows("310104:A:1", "either 1 damage to each committed character of every player", (effects) => {
    const made = make({ seats: 2, play: [raft(15, 0), raft(15, 1)], deck: [SWANS, "treachery", ...BLANKS] }, effects);
    const after = quest(made, ["dh1"], { answers: ["damage"] });
    expect([damageOn(after.state, "dh1"), damageOn(after.state, "dh2"), damageOn(after.state, "dh3")]).toEqual([1, 0, 0]);
  });

  lineShows("310104:A:1", "or no progress on locations until the end of the round", (effects) => {
    const made = make({ play: [raft(15)], active: { code: WHITE, progress: 0 }, staging: [SANDBANK], deck: [SWANS, ...BLANKS] }, effects);
    const after = quest(made, ["dh1", "dh2"], { answers: ["progress"] });
    expect([card(after.state, SANDBANK).progress, card(after.state, WHITE).progress]).toEqual([0, 0]);
    // The next round it goes on again (the Sandbank first).
    const next = nextRound(made, after);
    const later = on(made, send(on(made, next, (state) => state.mode === "questCommit"), { type: "Commit", cardIds: [made.hero, made.hero2] }, made.ctx), (state) => state.phase !== "Quest");
    expect(card(later.state, SANDBANK).progress).toBe(1);
  });

  lineSpec("310104:A:2", "shadow: damage to the attacker until the end of the round takes as many tokens", (effects) => {
    const { made, after } = attacked(effects, SWANS, TORCH);
    expect(tokens(after.state)).toBe(15);
    // Attack 4 against Defense 2: 2 damage.
    const hit = strike(made, TORCH, ["dh1", "dh2"], {}, after);
    expect([damageOn(hit.state, TORCH), tokens(hit.state)]).toEqual([2, 13]);
  });
});

describe("310105 Strong Current", () => {
  lineSpec("310105:A:1", "+3 Threat, the active location to the bottom of the River deck, the top card travelled to", (effects) => {
    const made = make({ play: [raft(15)], active: WHITE, piles: { riverDeck: [GORGE, DETOUR] }, deck: ["f0"] }, effects);
    const after = reveal(made, CURRENT, { answers: ["exhaust"] });
    expect(activeCode(after.state)).toBe(GORGE);
    expect(after.state.piles!.riverDeck!.map((id) => after.state.cards[id]!.code)).toEqual([DETOUR, WHITE]);
  });

  lineShows("310105:A:1", "the 3 Threat counts in the quest and is gone the next round", (effects) => {
    const made = make({ play: [raft(15)], piles: { riverDeck: [WHITE] }, staging: ["place"], deck: [CURRENT, ...BLANKS] }, effects);
    const threat = made.state.seats[0]!.threat;
    const after = quest(made, ["dh1", "dh2"]);
    // 4 Willpower against 2 and 3.
    expect([activeCode(after.state), after.state.seats[0]!.threat - threat]).toEqual([WHITE, 1]);
  });

  lineShows("310105:A:2", "shadow: X tokens, or +X Attack, X the active location's Threat", (effects) => {
    // Congested Detour: Threat 2.
    const paid = attacked(effects, CURRENT, TORCH, { active: DETOUR }, { answers: ["raft"] });
    expect([tokens(paid.after.state), damageOn(paid.after.state, "dh1")]).toEqual([13, 2]);
    const strong = attacked(effects, CURRENT, TORCH, { active: DETOUR }, { answers: ["attack"] });
    expect([tokens(strong.after.state), damageOn(strong.after.state, "dh1")]).toEqual([15, 4]);
  });

  it("310105:A:2 with fewer than X tokens only the Attack; with no active location X is 0", () => {
    // Dangerous Rapids: Threat 5, the Raft holds 3. Attack 2 + 5 against Defense 2.
    const short = attacked(undefined, CURRENT, TORCH, { active: "310091", play: [raft(3)] }, { defend: ["dh1"] });
    expect([tokens(short.after.state), damageOn(short.after.state, "dh1")]).toEqual([3, 5]);
    const none = attacked(undefined, CURRENT, TORCH);
    expect([tokens(none.after.state), damageOn(none.after.state, "dh1")]).toEqual([15, 2]);
  });
});

describe("310106 Submerged Rocks", () => {
  lineShows("310106:A:1", "each player takes 2 tokens or discards a character", (effects) => {
    const made = make({ seats: 2, play: [raft(9, 0), raft(9, 1), { code: "ally", seat: 1 }], deck: ["f0"] }, effects);
    const after = reveal(made, ROCKS, { answers: ["raft", "discard", "ally"] });
    expect([tokens(after.state, 0), tokens(after.state, 1), zoneOf(after.state, "ally")]).toEqual([7, 9, "discard"]);
  });

  it("310106:A:1 with 1 token the tokens are no choice", () => {
    const made = make({ seats: 2, play: [raft(3, 0), raft(1, 1)], deck: ["f0"] });
    const after = reveal(made, ROCKS, { answers: ["raft"] });
    // The second player had one character, their only hero: no question, and it goes.
    expect([tokens(after.state, 0), zoneOf(after.state, "dh3"), after.state.seats[1]!.eliminated]).toEqual([1, "discard", true]);
  });

  lineShows("310106:A:2", "shadow: 2 tokens, and the attacker is discarded before it deals damage", (effects) => {
    const { after } = attacked(effects, ROCKS, TORCH);
    // 2 for the shadow and 1 at the end of the round (no attack is left to declare).
    expect([tokens(after.state), zoneOf(after.state, TORCH), damageOn(after.state, "dh1")]).toEqual([12, "encounterDiscard", 0]);
  });
});

describe("310107 Unravelling Ropes", () => {
  it("310107:A:1 surge: the next card is revealed", () => {
    const made = make({ play: [raft(15)], deck: ["f3"] });
    const after = reveal(made, ROPES);
    expect([zoneOf(after.state, ROPES), zoneOf(after.state, "f3")]).toEqual(["staging", "staging"]);
  });

  lineShows("310107:A:2", "at the end of the round 2 tokens off each Raft, with the Raft's own", (effects) => {
    const made = make({ seats: 2, play: [raft(9, 0), raft(5, 1)], staging: [ROPES], deck: BLANKS }, effects);
    const after = nextRound(made, quest(made, []));
    expect([tokens(after.state, 0), tokens(after.state, 1)]).toEqual([6, 2]);
  });

  lineSpec("310107:A:3", "defeated: each player may place 2 tokens on their Raft", (effects) => {
    const made = make({ seats: 2, phase: "Planning", play: [raft(9, 0), raft(5, 1)], staging: [{ code: ROPES, progress: 2 }], deck: BLANKS }, effects);
    const chosen = on(made, opened(made), (state) => state.phase === "Quest" && state.window?.kind === "pass", {
      use: ["310107:response:1"],
      pick: (state) => (state.window?.kind === "choose" ? (state.window.options.find((option) => state.cards[option]?.code === ROPES) ?? state.window.options[0]!) : ""),
    });
    const sent = send(chosen, { type: "Commit", cardIds: [made.hero, made.hero2] }, made.ctx);
    const after = on(made, sent, (state) => state.phase !== "Quest", { use: ["310107:response:1"] });
    expect([zoneOf(after.state, ROPES), tokens(after.state, 0), tokens(after.state, 1)]).toEqual(["victory", 11, 7]);
  });
});

