// Rules: rr.destroy, rr.in-play-and-out-of-play (data/rules/entries.json). The marks only a printed achievement reads (marks.ts), each on a table built by hand from the printed cards the
// achievement names and the steps the engine leaves for them: the fold reads the states and the steps and changes nothing. The cards are the real ones of data/cards, by code.
import { describe, expect, it } from "vitest";

import { loadCards } from "../../../scripts/data/load-cards.ts";
import { tableFromLayout } from "../../../test/harness/layout.ts";
import type { EngineStep } from "../../rules/core/intents.ts";
import { printedFromCard, type PrintedCard } from "../../rules/core/printed.ts";
import type { CardInstance, ScenarioState, ZoneName } from "../../rules/core/state.ts";
import { marksFold, type MarksFold } from "./marks.ts";

const ALL = loadCards();
const CARDS: ReadonlyMap<string, PrintedCard> = new Map(ALL.map((card) => [card.code, printedFromCard(card)]));
const BASE: ScenarioState = tableFromLayout("passage-through-mirkwood", {}).state;

// The codes of the cards by their printed names.
const HILL = "19083";
const HAVENS = "11038";
const SEA_SERPENT = "11196";
const SAHIR_ALLY = "11077";
const STRAY = "18021";

let serial = 0;
type Put = { code: string; zone: ZoneName; patch?: Partial<CardInstance> };

// A table of `BASE` with these cards added (ids `m1`, `m2`...), and the ids in order.
function table(puts: readonly Put[], patch: Partial<ScenarioState> = {}): { state: ScenarioState; ids: string[] } {
  const cards: Record<string, CardInstance> = {};
  const ids: string[] = [];
  for (const put of puts) {
    serial += 1;
    const id = `mark${serial}`;
    ids.push(id);
    cards[id] = { id, code: put.code, zone: put.zone, exhausted: false, damage: 0, progress: 0, resources: 0, host: null, attachments: [], committed: false, shadowId: null, face: "up", controller: null, enteredPlay: serial, ...put.patch };
  }
  return { state: { ...BASE, cards, staging: [], activeLocation: null, secondActiveLocation: null, victory: [], pendingStrike: null, ...patch }, ids };
}

const fold = (): MarksFold => marksFold(CARDS);
const watch = (one: MarksFold, state: ScenarioState, steps: readonly EngineStep[] = [], before: ScenarioState = state): void => one.observe(before, state, steps);

describe("the marks of a finished game", () => {
  it("reads the damage on Hrogar's Hill at the end", () => {
    const one = fold();
    watch(one, table([{ code: HILL, zone: "questStage", patch: { damage: 10 } }]).state);
    expect(one.marks().hillDamageEnd).toBe(10);
    const none = fold();
    watch(none, table([]).state);
    expect(none.marks().hillDamageEnd).toBeUndefined();
  });

  it("reads the Caves deck: the most it held and what it holds at the end", () => {
    const one = fold();
    watch(one, table([], { piles: { cavesDeck: ["a", "b"] } }).state);
    watch(one, table([], { piles: { cavesDeck: [] } }).state);
    expect(one.marks()).toMatchObject({ cavesMost: 2, cavesEnd: 0 });
  });

  it("counts the double-sided (Uncharted) locations in the victory display", () => {
    const made = table([
      { code: "11030", zone: "victory" },
      { code: "11072", zone: "victory" },
      { code: "01099", zone: "victory" },
      { code: "11027", zone: "staging" },
    ]);
    const one = fold();
    watch(one, made.state);
    expect(one.marks().doubleSidedEnd).toBe(2);
  });

  it("counts the cards under The Havens Burn at the end", () => {
    const burn = table([{ code: HAVENS, zone: "play" }]);
    const one = fold();
    watch(one, burn.state);
    expect(one.marks()).toMatchObject({ havensSeen: 1, havensUnderEnd: 0 });
    const full = table([{ code: HAVENS, zone: "play" }, { code: "01099", zone: "under" }]);
    const second = { ...full.state, cards: { ...full.state.cards, [full.ids[1] ?? ""]: { ...full.state.cards[full.ids[1] ?? ""]!, host: full.ids[0] ?? null } } };
    const other = fold();
    watch(other, second);
    expect(other.marks().havensUnderEnd).toBe(1);
  });

  it("reads the damage on the ship-objectives in play at the end, and None without one", () => {
    const one = fold();
    watch(one, table([{ code: "11080", zone: "play", patch: { damage: 0 } }, { code: "11081", zone: "play", patch: { damage: 2 } }]).state);
    expect(one.marks()).toMatchObject({ shipsSeen: 1, shipDamageEnd: 2 });
    const clean = fold();
    watch(clean, table([{ code: "11080", zone: "play" }]).state);
    expect(clean.marks().shipDamageEnd).toBe(0);
  });

  it("counts the Sea Serpent in the victory display", () => {
    const one = fold();
    watch(one, table([{ code: SEA_SERPENT, zone: "victory" }]).state);
    expect(one.marks().seaSerpentVictoryEnd).toBe(1);
  });

  it("keeps the most resources on Captain Sahír the ally and on a campaign card, not on his enemy sides", () => {
    const one = fold();
    watch(one, table([{ code: SAHIR_ALLY, zone: "play", patch: { resources: 12 } }, { code: "11076", zone: "staging", patch: { resources: 20 } }, { code: "10182", zone: "campaign", patch: { resources: 4 } }]).state);
    watch(one, table([{ code: SAHIR_ALLY, zone: "play", patch: { resources: 3 } }]).state);
    expect(one.marks()).toMatchObject({ sahirMost: 12, campaignCardMost: 4 });
  });

  it("sets a flag when all four boon allies are in play at once", () => {
    const four = ["12166", "12169", "12171", "12188"].map((code): Put => ({ code, zone: "play", patch: { controller: 0 } }));
    const three = fold();
    watch(three, table(four.slice(0, 3)).state);
    expect(three.marks().allBoonAllies).toBeUndefined();
    watch(three, table(four).state);
    expect(three.marks().allBoonAllies).toBe(1);
  });

  it("counts the encounter sets of the locations in play", () => {
    // Locations of five sets in the staging area and the active location; a sixth that shares a set adds none.
    const sets = ["02043", "02015", "01077", "01094", "01099"];
    const made = table(sets.map((code): Put => ({ code, zone: "staging" })));
    const one = fold();
    watch(one, made.state);
    expect(one.marks().locationSetsMost).toBe(5);
    // A sixth location of a set already there adds none.
    const sixth = fold();
    watch(sixth, table([...sets, "01100"].map((code): Put => ({ code, zone: "staging" }))).state);
    expect(sixth.marks().locationSetsMost).toBe(5);
  });

  it("sets a flag when every card of the Corsair deck is in play at once", () => {
    const made = table([{ code: "11057", zone: "corsairDeck" }, { code: "11058", zone: "corsairDeck" }]);
    const deck = { ...made.state, corsairDeck: made.ids };
    const one = fold();
    watch(one, deck);
    expect(one.marks().corsairDeckAllInPlay).toBeUndefined();
    const half = { ...deck, corsairDeck: [made.ids[1] ?? ""], cards: { ...deck.cards, [made.ids[0] ?? ""]: { ...deck.cards[made.ids[0] ?? ""]!, zone: "staging" as const } } };
    watch(one, half);
    expect(one.marks().corsairDeckAllInPlay).toBeUndefined();
    const all = { ...deck, corsairDeck: [], cards: Object.fromEntries(Object.entries(deck.cards).map(([id, card]) => [id, { ...card, zone: "engaged" as const }])) };
    watch(one, all);
    expect(one.marks().corsairDeckAllInPlay).toBe(1);
  });

  it("counts the Stray Goblins engaged in one phase", () => {
    const made = table([{ code: STRAY, zone: "engaged" }, { code: STRAY, zone: "engaged" }, { code: STRAY, zone: "engaged" }, { code: STRAY, zone: "engaged" }], { round: 2, phase: "Encounter" });
    const one = fold();
    const engage = (id: string): EngineStep => ({ kind: "engage", seat: 0, enemyId: id });
    watch(one, made.state, [engage(made.ids[0] ?? ""), engage(made.ids[1] ?? "")]);
    expect(one.marks().strayEngagedMost).toBe(2);
    watch(one, made.state, [engage(made.ids[2] ?? "")]);
    expect(one.marks().strayEngagedMost).toBe(3);
    // Another phase of the same round starts a count of its own.
    const other = fold();
    watch(other, made.state, [engage(made.ids[0] ?? ""), engage(made.ids[1] ?? "")]);
    const later = { ...made.state, phase: "Combat" as const };
    watch(other, later, [engage(made.ids[2] ?? "")]);
    expect(other.marks().strayEngagedMost).toBe(2);
  });

  it("counts the Evil Creatures enemies destroyed, among the cards that lay in the Evil Creatures deck", () => {
    const made = table([{ code: "18021", zone: "evilCreaturesDeck" }, { code: "18021", zone: "evilCreaturesDeck" }, { code: "18021", zone: "staging" }]);
    const before = { ...made.state, piles: { evilCreaturesDeck: [made.ids[0] ?? "", made.ids[1] ?? ""] } };
    const one = fold();
    watch(one, before);
    // One of the deck's cards is destroyed, and a card that never lay in the deck.
    watch(one, before, [{ kind: "destroy", targetId: made.ids[0] ?? "" }, { kind: "destroy", targetId: made.ids[2] ?? "" }]);
    expect(one.marks().evilCreaturesDestroyed).toBe(1);
    const none = fold();
    watch(none, made.state);
    expect(none.marks().evilCreaturesDestroyed).toBeUndefined();
  });

  it("adds the threat raised by the effect of Swarm of Bats and no other", () => {
    const bats = "18041";
    const one = fold();
    watch(one, table([]).state, [
      { kind: "threat", seat: 0, amount: 4, cause: { effect: `${bats}:whenRevealed:1`, line: `${bats}:A:1` } },
      { kind: "threat", seat: 0, amount: 7, cause: { effect: "01097:forced:1", line: "01097:A:1" } },
      { kind: "threat", seat: 0, amount: 3, cause: { effect: `${bats}:whenRevealed:1`, line: `${bats}:A:1` } },
      { kind: "threat", seat: 1, amount: 5, cause: { effect: `${bats}:whenRevealed:1`, line: `${bats}:A:1` } },
    ]);
    // The most one player's threat rose by: seat 0's 4 and 3.
    expect(one.marks().batsThreat).toBe(7);
  });

  it("counts the times Beldis healed one character, and not the healing of another card", () => {
    const beldis = "12188";
    const heal = (target: string, code: string): EngineStep => ({ kind: "damage", targetId: target, amount: -3, cause: { effect: `${code}:action:1`, line: `${code}:A:1` } });
    const one = fold();
    watch(one, table([]).state, [heal("a", beldis), heal("a", beldis), heal("b", beldis), heal("a", "01097")]);
    expect(one.marks().beldisHealsMost).toBe(2);
  });

  it("sets a flag when Helm of the Stormcaller is the active location in the first round", () => {
    const helm = table([{ code: "12042", zone: "activeLocation" }], { round: 1 });
    const one = fold();
    watch(one, { ...helm.state, activeLocation: helm.ids[0] ?? null });
    expect(one.marks().helmInRoundOne).toBe(1);
    const late = fold();
    watch(late, { ...helm.state, activeLocation: helm.ids[0] ?? null, round: 2 });
    expect(late.marks().helmInRoundOne).toBeUndefined();
  });

  it("keeps the most treasures lying on Isolde", () => {
    const made = table([{ code: "12171", zone: "play" }, { code: "12197", zone: "attached" }, { code: "12198", zone: "attached" }, { code: "12199", zone: "attached" }]);
    const ally = made.ids[0] ?? "";
    const state = { ...made.state, cards: { ...made.state.cards, [ally]: { ...made.state.cards[ally]!, attachments: made.ids.slice(1) } } };
    const one = fold();
    watch(one, state);
    expect(one.marks().isoldeTreasuresMost).toBe(3);
  });

  it("sets a flag when Cirdan's Blessing lies on Círdan", () => {
    const made = table([{ code: "11001", zone: "heroes" }, { code: "11205", zone: "attached" }]);
    const blessing = made.ids[1] ?? "";
    const one = fold();
    watch(one, made.state);
    expect(one.marks().cirdanBlessed).toBeUndefined();
    watch(one, { ...made.state, cards: { ...made.state.cards, [blessing]: { ...made.state.cards[blessing]!, host: made.ids[0] ?? null } } });
    expect(one.marks().cirdanBlessed).toBe(1);
  });

  it("counts the times Cold-Drake lost damage from stage 3 on, and not a loss before it or by leaving play", () => {
    const heal = (code: string, zone: ZoneName, to: number): number => {
      const made = table([{ code: "19011", zone: "setAside", patch: { damage: 5 } }, { code, zone: "questStage" }]);
      const drake = made.ids[0] ?? "";
      const after = { ...made.state, questStage: made.ids[1] ?? null, cards: { ...made.state.cards, [drake]: { ...made.state.cards[drake]!, damage: to, zone } } };
      const one = fold();
      watch(one, after, [], { ...after, cards: { ...after.cards, [drake]: { ...after.cards[drake]!, damage: 5, zone: "setAside" } } });
      return one.marks().coldDrakeHealed ?? 0;
    };
    expect(heal("19024", "setAside", 2)).toBe(1);
    expect(heal("19025", "staging", 4)).toBe(1);
    expect(heal("19023", "setAside", 2)).toBe(0);
    expect(heal("19024", "victory", 0)).toBe(0);
    expect(heal("19024", "setAside", 5)).toBe(0);
  });

  it("counts the Corsairs that boarded one player in one round", () => {
    const made = table([{ code: "12125", zone: "engaged" }], { round: 3 });
    const boarded = (seat: 0 | 1): EngineStep => ({ kind: "engage", seat, enemyId: made.ids[0] ?? "", boarding: "ship" });
    const one = fold();
    watch(one, made.state, [boarded(0), boarded(0), boarded(1), { kind: "engage", seat: 0, enemyId: made.ids[0] ?? "" }]);
    expect(one.marks().boardedMost).toBe(2);
    watch(one, { ...made.state, round: 4 }, [boarded(1), boarded(1), boarded(1)]);
    expect(one.marks().boardedMost).toBe(3);
  });

  it("sets a flag when Dagnir attacks and destroys Melanwar", () => {
    const made = table([{ code: "19074", zone: "engaged" }, { code: "12169", zone: "play", patch: { controller: 0 } }, { code: "12169", zone: "play", patch: { controller: 0 } }]);
    const [dagnir, melanwar, other] = made.ids;
    const strike = (target: string): EngineStep => ({ kind: "strike", side: "enemy", enemyId: dagnir ?? "", targetId: target, attack: 5, defense: 0, undefended: false, cause: { rule: "rr.step-6-4-3" } });
    const none = fold();
    watch(none, made.state, [strike(other ?? ""), { kind: "destroy", targetId: melanwar ?? "" }]);
    expect(none.marks().melanwarByDagnir).toBeUndefined();
    const one = fold();
    watch(one, made.state, [strike(melanwar ?? ""), { kind: "damage", targetId: melanwar ?? "", amount: 5, cause: { rule: "rr.step-6-4-3" } }, { kind: "destroy", targetId: melanwar ?? "" }]);
    expect(one.marks().melanwarByDagnir).toBe(1);
  });

  it("sets a flag when one ranged character's attack deals the last damage to Dagnir", () => {
    // Dagnir has 20 hit points. Legolas (Ranged) strikes alone.
    const made = table([{ code: "19125", zone: "staging", patch: { damage: 15 } }, { code: "01005", zone: "heroes", patch: { controller: 0 } }, { code: "01001", zone: "heroes", patch: { controller: 0 } }]);
    const [dagnir, legolas, aragorn] = made.ids;
    const hit = (by: readonly (string | undefined)[]): MarksFold => {
      const one = fold();
      const before = made.state;
      const after = { ...before, cards: { ...before.cards, [dagnir ?? ""]: { ...before.cards[dagnir ?? ""]!, damage: 20 } } };
      one.observe(before, after, [{ kind: "attack", side: "player", seat: 0, enemyId: dagnir ?? "", attackerIds: by.filter((id): id is string => id != null) }, { kind: "strike", side: "player", enemyId: dagnir ?? "", targetId: dagnir ?? "", attack: 5, defense: 0, undefended: false, cause: { rule: "rr.step-6-8-3" } }]);
      return one;
    };
    expect(hit([legolas]).marks().dagnirByRanged).toBe(1);
    expect(hit([aragorn]).marks().dagnirByRanged).toBeUndefined();
    expect(hit([legolas, aragorn]).marks().dagnirByRanged).toBeUndefined();
  });

  it("counts the distinct Send for Help boons revealed, not a canceled one", () => {
    const made = table([{ code: "11211", zone: "staging" }, { code: "11212", zone: "staging" }, { code: "11213", zone: "staging" }, { code: "11214", zone: "staging" }]);
    const reveal = (id: string | undefined): EngineStep => ({ kind: "reveal", seat: 0, cardId: id ?? "", cause: { rule: "rr.step-3-1" } });
    const one = fold();
    watch(one, made.state, [reveal(made.ids[0]), reveal(made.ids[1]), reveal(made.ids[2])]);
    expect(one.marks().sendForHelpRevealed).toBe(3);
    watch(one, made.state, [reveal(made.ids[3]), { kind: "cancel", cardId: made.ids[2] ?? "" }]);
    expect(one.marks().sendForHelpRevealed).toBe(3);
  });

  it("leaves a mark out for a card the game never had", () => {
    const one = fold();
    watch(one, table([{ code: "01099", zone: "staging" }]).state);
    expect(one.marks().hillDamageEnd).toBeUndefined();
    expect(one.marks().havensSeen).toBeUndefined();
    expect(one.marks().havensUnderEnd).toBeUndefined();
    expect(one.marks().shipDamageEnd).toBeUndefined();
  });
});
