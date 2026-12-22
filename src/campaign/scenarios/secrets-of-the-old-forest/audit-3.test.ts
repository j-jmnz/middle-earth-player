import { describe, expect, it } from "vitest";

import type { Effect } from "../../../catalog/boundary.ts";
import { EFFECTS } from "../../../effects/index.ts";
import { updateCard } from "../../../rules/core/state.ts";
import { lineSpec } from "../../../../test/harness/line-spec.ts";
import { drive, fight, fightEnemy, finish, idOf, idsOf, legalIntents, legalTargets, opened, opening, resolveRecords, revealFromTop, send, statOf, tableFromLayout, zoneOf, type Layout, type LayoutTable } from "../../../../test/harness/scene-kit.ts";

// Audit of the printed lines of Secrets of the Old Forest (307091 to 307096) and of the Drawing Attention set it deals (307024 to 307027), from data/printed/fell-summer.json and docs/scenarios/fell-summer/secrets-of-the-old-forest.md.

const [POPLAR, WOODS, WITHY, SEA, PINES, OAKS, NAMELESS, SCION] = ["307080", "307081", "307084", "307085", "307086", "307087", "307089", "307090"];
const [TOM, CLAWS, SWAY, SONG, TRACKS, ILL] = ["307091", "307092", "307093", "307094", "307095", "307096"];
const [ATTENTION, OFF_ROAD, RETREAT, EAVES] = ["307024", "307025", "307026", "307027"];
const [VET, TRACKER] = ["01028", "01045"];

const make = (layout: Layout, effects: readonly Effect[] = EFFECTS): LayoutTable => {
  const poplarPlaced = JSON.stringify(layout.active ?? "").includes(POPLAR);
  return tableFromLayout("secrets-of-the-old-forest", { setAside: poplarPlaced ? [] : [POPLAR], ...layout, staging: [WOODS, ...(layout.staging ?? [])] }, { effects, extra: [VET, TRACKER] });
};

type State = LayoutTable["state"];
type Pick = (state: State) => string;
const card = (state: State, code: string) => state.cards[idOf(state, code)]!;
const threats = (state: State) => state.seats.map((seat) => seat.threat);

/** The card is revealed from the top of the encounter deck by the first player, Surge and all. */
const revealed = (made: LayoutTable, code: string, pick?: Pick) => finish({ state: revealFromTop(opened(made).state, made.ctx, code, []).state, steps: [] }, made.ctx, pick).state;
/** The card's When Revealed alone (no Surge), the game going on after it. */
const whenRevealed = (made: LayoutTable, code: string, pick?: Pick, state = made.state) => resolveRecords(opened(made, state).state, made.ctx, code, "whenRevealed", undefined, pick, false).state;

const attack = (effects: readonly Effect[], shadow: string, enemy: string, layout: Layout, options: Parameters<typeof fightEnemy>[4] = {}) => fightEnemy((asked: Layout) => make(asked, effects), shadow, enemy, layout, options);

/** The option of this name when it is asked, else the card with this code, else the first. */
const choosing = (...wanted: string[]): Pick => (state) => {
  if (state.window?.kind !== "choose") return "";
  return state.window.options.find((option) => wanted.includes(option) || wanted.includes(state.cards[option]?.code ?? "")) ?? state.window.options[0]!;
};

describe("the Surge lines", () => {
  for (const [code, line] of [[TOM, "307091:A:1"], [CLAWS, "307092:A:1"], [SWAY, "307093:A:1"], [TRACKS, "307095:A:1"], [ILL, "307096:A:1"], [EAVES, "307027:A:1"]] as const) {
    it(`${line} Surge: the next encounter card is revealed`, () => {
      const after = revealed(make({ deck: [NAMELESS] }), code);
      expect(zoneOf(after, NAMELESS)).toBe("staging");
    });
  }
});

describe("307091 Old Tom Bombadil", () => {
  lineSpec("307091:A:2", "heal: 1 damage from each hero in play, both players; then the victory display", (effects) => {
    const made = make({ seats: 2 }, effects);
    let hurt = made.state;
    for (const code of ["dh1", "dh3"]) hurt = updateCard(hurt, idOf(hurt, code), { damage: 2 });
    const after = whenRevealed(made, TOM, choosing("heal"), hurt);
    expect([card(after, "dh1").damage, card(after, "dh2").damage, card(after, "dh3").damage]).toEqual([1, 0, 1]);
    expect(zoneOf(after, TOM)).toBe("victory");
  });

  lineSpec("307091:A:2", "discard a Condition attachment: Claw Marks, and its text with it", (effects) => {
    const made = make({ staging: [SEA] }, effects);
    const marked = whenRevealed(made, CLAWS);
    const after = whenRevealed(made, TOM, choosing("condition", CLAWS), marked);
    expect(zoneOf(after, CLAWS)).toBe("encounterDiscard");
    expect(statOf(after, made.ctx.cards, SEA, "threat")).toBe(2);
  });

  lineSpec("307091:A:2", "10 progress on an engaged location explores it; the excess goes nowhere", (effects) => {
    const made = make({ engaged: [SEA], active: PINES, staging: [WITHY] }, effects);
    const after = whenRevealed(made, TOM, choosing("location", SEA));
    expect(zoneOf(after, SEA)).toBe("encounterDiscard");
    expect([card(after, PINES).progress, card(after, "307103").progress]).toEqual([0, 0]);
  });

  lineSpec("307091:A:2", "10 progress on a side quest defeats it", (effects) => {
    const made = make({ staging: [EAVES] }, effects);
    const after = whenRevealed(made, TOM, choosing("sideQuest", EAVES));
    expect(zoneOf(after, EAVES)).toBe("victory");
  });

  it("307091:A:2 with nothing to choose he still goes to the victory display", () => {
    expect(zoneOf(whenRevealed(make({}), TOM), TOM)).toBe("victory");
  });

  lineSpec("307091:A:3", "Shadow: the When Revealed resolves, the first player choosing, and he goes to the victory display", (effects) => {
    const done = attack(effects, TOM, SEA, { seats: 2 }, { pick: choosing("heal") });
    // Attack 2 against Defense 2, so the heal finds no damage and the location option is the one left.
    expect(zoneOf(done.run.state, TOM)).toBe("victory");
  });
});

describe("307092 Claw Marks", () => {
  const host = (state: State, code = CLAWS) => {
    const id = card(state, code).host;
    return id == null ? null : state.cards[id]!.code;
  };

  lineSpec("307092:A:3", "the non-active location with the lowest Threat, not the active one", (effects) => {
    const after = whenRevealed(make({ active: SEA, staging: [WITHY, OAKS] }, effects), CLAWS);
    expect(host(after)).toBe(OAKS);
  });

  lineSpec("307092:A:3", "an engaged location is a non-active location in play", (effects) => {
    const after = whenRevealed(make({ engaged: [SCION], staging: [WITHY, OAKS] }, effects), CLAWS);
    expect(host(after)).toBe(SCION);
  });

  lineSpec("307092:A:2", "attached location cannot become the active location and gets +2 Threat", (effects) => {
    const made = make({ staging: [SEA] }, effects);
    const marked = whenRevealed(made, CLAWS);
    expect(statOf(marked, made.ctx.cards, SEA, "threat")).toBe(4);
    const travel = opened(made, { ...marked, ...opening("Travel") });
    expect(legalTargets(travel.state, { type: "Travel" }, made.ctx)).toEqual([]);
    expect(legalIntents(travel.state, made.ctx).map((intent) => intent.type)).toContain("DeclineTravel");
  });

  lineSpec("307092:A:2", "an engaged one attacks with the +2", (effects) => {
    const made = make({ phase: "Encounter", engaged: [SEA], deck: [ATTENTION, ATTENTION] }, effects);
    const marked = whenRevealed(made, CLAWS);
    let now = send(opened(made, { ...marked, ...opening("Encounter") }), { type: "DeclineEngage" }, made.ctx);
    now = drive(made, now, (state) => state.window?.kind === "defense");
    now = send(now, { type: "Undefended", heroId: idOf(now.state, "dh1") }, made.ctx);
    expect(card(now.state, "dh1").damage).toBe(4);
  });
});

describe("307095 Wolf Tracks", () => {
  const host = (state: State) => {
    const id = card(state, TRACKS).host;
    return id == null ? null : state.cards[id]!.code;
  };

  lineSpec("307095:A:3", "the non-active location with the highest current Threat", (effects) => {
    // Nameless Tree (4) is passed over as the active one; Claw Marks has raised Sea of Trees to 4.
    const made = make({ active: NAMELESS, staging: [SEA, OAKS], attached: [{ code: CLAWS, to: SEA, encounter: true }] }, effects);
    expect(host(whenRevealed(made, TRACKS))).toBe(SEA);
  });

  lineSpec("307095:A:2", "attached location gets +10 quest points and cannot become the active location", (effects) => {
    const made = make({ staging: [SEA] }, effects);
    const marked = whenRevealed(made, TRACKS);
    expect(statOf(marked, made.ctx.cards, SEA, "questPoints")).toBe(15);
    const travel = opened(made, { ...marked, ...opening("Travel") });
    expect(legalTargets(travel.state, { type: "Travel" }, made.ctx)).toEqual([]);
  });

  it("307095:A:2 Old Tom's 10 progress does not explore an engaged one of 5 + 10", () => {
    const made = make({ engaged: [SEA] });
    const marked = whenRevealed(made, TRACKS);
    const after = whenRevealed(made, TOM, choosing("location", SEA), marked);
    expect([zoneOf(after, SEA), card(after, SEA).progress]).toEqual(["engaged", 10]);
  });
});

/** Swaying Without Wind's When Revealed, the attack it makes fought to its end (undefended, the first hero of the seat attacked). */
function swayed(made: LayoutTable) {
  const run = resolveRecords(opened(made).state, made.ctx, SWAY, "whenRevealed", undefined, undefined, false);
  const seats: number[] = [];
  const done = fight(made, run, (state) => {
    if (state.window?.kind === "defense") seats[0] = state.window.seat;
    return state.pendingAttack == null && state.window?.kind !== "choose" && state.window?.kind !== "defense";
  });
  return { state: done.state, seats };
}

describe("307093 Swaying Without Wind", () => {
  lineSpec("307093:A:2", "the active location attacks the first player, and stays active", (effects) => {
    const { state, seats } = swayed(make({ seats: 2, firstPlayer: 1, active: WITHY, deck: [SCION] }, effects));
    expect(seats).toEqual([1]);
    expect(card(state, "dh3").damage).toBeGreaterThan(0);
    expect(zoneOf(state, WITHY)).toBe("activeLocation");
    // Withywindle Valley's own "When this location attacks": only the defending player.
    expect(threats(state)).toEqual([28, 29]);
  });

  it("307093:A:2 with no active location nothing attacks", () => {
    const { state, seats } = swayed(make({ staging: [WITHY], deck: [SCION] }));
    expect(seats).toEqual([]);
    expect(state.seats[0]!.threat).toBe(28);
  });

  lineSpec("307093:A:3", "Shadow: +1 Attack for this attack", (effects) => {
    const done = attack(effects, SWAY, WITHY, {}, { undefended: true });
    expect(card(done.run.state, "dh1").damage).toBe(5);
  });
});

describe("307094 Song of Sleep", () => {
  const sleeping = (effects: readonly Effect[]) => {
    const made = make({ seats: 2, firstPlayer: 1, committed: ["dh3"], exhaustedCards: ["dh3"] }, effects);
    return { made, state: revealed(made, SONG) };
  };

  lineSpec("307094:A:2", "the first player attaches it to a hero of theirs, which leaves the quest and stays exhausted", (effects) => {
    const { state } = sleeping(effects);
    expect(state.cards[card(state, SONG).host ?? ""]?.code).toBe("dh3");
    expect([card(state, "dh3").committed, card(state, "dh3").exhausted]).toEqual([false, true]);
  });

  lineSpec("307094:A:1", "the attached hero does not ready in the refresh phase", (effects) => {
    const made = make({ seats: 2, firstPlayer: 1, exhaustedCards: ["dh1", "dh3"] }, effects);
    const asleep = revealed(made, SONG);
    const next = drive(made, opened(made, { ...asleep, ...opening("Combat") }), (state) => state.round > asleep.round).state;
    expect([card(next, "dh3").exhausted, card(next, "dh1").exhausted]).toEqual([true, false]);
  });

  lineSpec("307094:A:3", "Shadow: the defending player exhausts a hero they control", (effects) => {
    const done = attack(effects, SONG, SEA, { seats: 2 }, { undefended: true });
    expect([0, 1].map((seat) => done.during.seats[seat]!.heroes.filter((id) => done.during.cards[id]!.exhausted).length)).toEqual([1, 0]);
  });
});

describe("307096 Ill Will of the Wood", () => {
  lineSpec("307096:A:2", "each location in play gets +1 Threat: staging, engaged and active", (effects) => {
    const made = make({ staging: [ILL, WITHY], engaged: [SEA], active: PINES }, effects);
    const state = opened(made).state;
    expect([WITHY, SEA, PINES].map((code) => statOf(state, made.ctx.cards, code, "threat"))).toEqual([5, 3, 4]);
    expect(statOf(state, made.ctx.cards, SEA, "attack")).toBe(3);
  });

  it("307096:A:2 once it is defeated the Threat falls back", () => {
    const made = make({ staging: [ILL, SEA] });
    const after = whenRevealed(made, TOM, choosing("sideQuest", ILL));
    expect(zoneOf(after, ILL)).toBe("victory");
    expect(statOf(after, made.ctx.cards, SEA, "threat")).toBe(2);
  });
});

describe("307024 Drawing Attention", () => {
  lineSpec("307024:A:1", "each player raises threat by 6 minus their own tens digit", (effects) => {
    const after = revealed(make({ seats: 2, threat: [28, 9] }, effects), ATTENTION);
    expect(threats(after)).toEqual([32, 15]);
  });

  it("307024:A:1 at 41 threat X is 2, and at 30 it is 3", () => {
    expect(threats(revealed(make({ seats: 2, threat: [41, 30] }), ATTENTION))).toEqual([43, 33]);
  });

  const shadowed = (effects: readonly Effect[], threat: number) => attack(effects, ATTENTION, SEA, { seats: 2, threat: [threat, 20] }).run.state;

  lineSpec("307024:A:2", "Shadow: the defending player raises 1, then 1 more while under 40", (effects) => {
    const done = attack(effects, ATTENTION, SEA, { seats: 2, threat: [38, 20] });
    expect(done.during.seats.map((seat) => seat.threat)).toEqual([40, 20]);
  });

  it("307024:A:2 at 39 the first raise reaches 40, so there is no second", () => {
    expect(shadowed(EFFECTS, 39).seats[0]!.threat).toBe(shadowed(EFFECTS, 40).seats[0]!.threat - 1);
  });
});

describe("307025 Get Off the Road!", () => {
  lineSpec("307025:A:1", "each player deals damage equal to their own tens digit among their characters", (effects) => {
    const after = revealed(make({ seats: 2, threat: [28, 15] }, effects), OFF_ROAD);
    const hurt = (seat: number) => after.seats[seat]!.heroes.reduce((sum, id) => sum + after.cards[id]!.damage, 0);
    expect([hurt(0), hurt(1)]).toEqual([2, 1]);
  });

  lineSpec("307025:A:2", "Shadow: X is the enemies engaged with you, the engaged locations among them", (effects) => {
    const done = attack(effects, OFF_ROAD, SEA, { seats: 2, engaged: [{ code: SEA, seat: 0 }, { code: PINES, seat: 0 }, { code: OAKS, seat: 1 }] }, { pick: choosing("dh2") });
    // Two engaged with the defending player (seat 1 has one of its own, not counted); the second hero takes no attack.
    expect(card(done.run.state, "dh2").damage).toBe(2);
  });
});

describe("307026 Hasty Retreat", () => {
  const retreat = (effects: readonly Effect[], threat: readonly [number, number], play: Layout["play"]) => revealed(make({ seats: 2, firstPlayer: 1, threat, play, attached: [] }, effects), RETREAT, choosing(VET));

  lineSpec("307026:A:1", "the first player discards cards they control of printed cost at least their tens digit", (effects) => {
    const after = retreat(effects, [50, 25], [{ code: VET, seat: 1 }, { code: TRACKER, seat: 1 }, { code: TRACKER, seat: 0 }]);
    // X is 2: the Axehand costs 2. The first seat's cards stay.
    expect(zoneOf(after, VET)).toBe("discard");
    expect(idsOf(after, TRACKER).map((id) => after.cards[id]!.zone)).toEqual(["play", "play"]);
  });

  it("307026:A:1 under 10 threat nothing is discarded", () => {
    const after = retreat(EFFECTS, [50, 9], [{ code: VET, seat: 1 }]);
    expect(zoneOf(after, VET)).toBe("play");
  });
});

describe("307027 Droppin' Eaves", () => {
  const roundEnd = (made: LayoutTable) => drive(made, opened(made, { ...made.state, ...opening("Combat") }), (state) => state.round > made.state.round).state;

  lineSpec("307027:A:2", "each player's threat +1 and 1 progress here at the end of the round", (effects) => {
    const after = roundEnd(make({ seats: 2, staging: [EAVES] }, effects));
    // 1 from the card, 1 from the refresh phase.
    expect(threats(after)).toEqual([30, 30]);
    expect(card(after, EAVES).progress).toBe(1);
  });

  lineSpec("307027:A:2", "defeated by its own third progress: 3 more threat each, and the discard pile, not the victory display", (effects) => {
    const after = roundEnd(make({ seats: 2, staging: [{ code: EAVES, progress: 2 }] }, effects));
    expect(threats(after)).toEqual([33, 33]);
    expect(zoneOf(after, EAVES)).toBe("encounterDiscard");
  });
});
