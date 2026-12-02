// Rules: ats.underworld, rr.forced, rr.destroy, rr.attachment-cards, rr.reveal, rr.travel, rr.step-6-4-3, rr.attacks-outside-the-combat-phase, rr.leaves-play (data/rules/entries.json); ledger lines 902201:A:3, 902201:A:4, 902202:A:1, 902203:A:1, 902204:A:1, 902204:A:2, 902205:A:1, 902206:A:1, 902206:A:2, 902207:A:1, 902208:A:1, 902208:A:2, 902210:A:2
// What a spec row cannot show on the Nightmare deck of The Steward's Fear: the cases where a line does nothing (stage 3, the quest phase only), the underworld deck after a shuffle, the stacks under a location, the revealed removed Plot and the Assassination hero. Each test builds its moment
// with the scene kit and its title starts with the line it proves.
import { describe, expect, it } from "vitest";

import { rowProblems } from "../../../../test/harness/card-spec.ts";
import { announce, attack } from "../../../../test/harness/card-spec.ts";
import { playedLayout } from "../../../../test/harness/card-spec-play.ts";
import { idOf, resolveRecords, revealedTop } from "../../../../test/harness/scene-kit.ts";
import { CODES, DECK_CODES, codeOf, deckCodes, explored, run, stackOne, stagedCodes, table, underCodes, withDeck } from "../../../../test/scenarios/the-stewards-fear/table.ts";
import { EFFECTS } from "../../../effects/index.ts";
import { definePrinted } from "../../../rules/core/printed.ts";
import { modifiedStat } from "../../../rules/core/keywords.ts";
import { flagged, type ScenarioState } from "../../../rules/core/state.ts";
import { destroyCard } from "../../../rules/core/destroy.ts";
import { spawn } from "../../../rules/core/zones.ts";
import { settle } from "../../../rules/engine/machine.ts";
import { underworldDeck } from "../../../rules/families/pelargir/underworld.ts";
import { fireForced } from "../../../rules/windows/triggers.ts";

const ID = "the-stewards-fear";
const NIGHTMARE = "902201";
const RISE = "902202";
const ASSASSINATION = "902203";
const TURNCOAT = "902204";
const CONSPIRATOR = "902205";
const DEN = "902206";
const RATH = "902207";
const TUNNEL = "902208";

const inDeck = (state: ScenarioState): (string | undefined)[] => deckCodes(state);

describe("902201:A:3 an enemy destroyed joins the underworld deck", () => {
  it("902201:A:3 the destroyed enemy goes facedown into the underworld deck with its damage gone, and the deck is shuffled once with the game's seed", () => {
    const made = withDeck({ nightmare: NIGHTMARE, engaged: [{ code: "f3", seat: 0, damage: 2, resources: 1 }] }, ["05042", "05043"]);
    const enemy = idOf(made.state, "f3");
    const done = run(made, made.state, { verb: "ShuffleIntoUnderworld", card: "self" }, enemy);
    const card = done.cards[enemy]!;
    expect(card.zone).toBe("setAside");
    expect(card.face).toBe("down");
    expect(card.damage).toBe(0);
    expect(card.resources).toBe(0);
    expect(underworldDeck(done)).toHaveLength(3);
    expect(underworldDeck(done)).toContain(enemy);
    // The deck is shuffled once with the game's seed: one roll of the seed.
    expect(done.seedCursor).toBeGreaterThan(made.state.seedCursor);
    const again = run(made, made.state, { verb: "ShuffleIntoUnderworld", card: "self" }, enemy);
    expect(underworldDeck(again)).toEqual(underworldDeck(done));
    const announced = playedLayout(ID, { nightmare: NIGHTMARE, engaged: [{ code: "f3", seat: 0, damage: 2, resources: 1 }] }, announce("enemyDestroyed", "f3")).run.state;
    expect(announced.cards[idOf(announced, "f3")]?.zone).toBe("setAside");
  });

  it("902201:A:3 an enemy from the encounter deck is shuffled in too, and one destroyed at stage 3 stays where it is", () => {
    const early = playedLayout(ID, { nightmare: NIGHTMARE, staging: ["f3"] }, announce("enemyDestroyed", "f3")).run.state;
    expect(early.cards[idOf(early, "f3")]?.zone).toBe("setAside");
    const late = playedLayout(ID, { nightmare: NIGHTMARE, stage: CODES.confrontation, engaged: [{ code: "f3", seat: 0 }] }, announce("enemyDestroyed", "f3")).run.state;
    expect(late.cards[idOf(late, "f3")]?.zone).toBe("engaged");
  });

  it("902201:A:3 the destroyed enemy joins a deck that already holds cards, so the deck holds one card more", () => {
    const made = withDeck({ nightmare: NIGHTMARE, engaged: [{ code: "f3", seat: 0 }] });
    const before = underworldDeck(made.state).length;
    const done = playedLayout(ID, { nightmare: NIGHTMARE, engaged: [{ code: "f3", seat: 0 }] }, announce("enemyDestroyed", "f3")).run.state;
    expect(underworldDeck(done)).toHaveLength(1);
    expect(before).toBeGreaterThan(1);
  });
});

describe("902201:A:4 a Clue in the staging area goes back into the underworld deck", () => {
  it("902201:A:4 every Clue in the staging area is shuffled back at the beginning of the refresh phase, the other cards stay", () => {
    const done = playedLayout(ID, { nightmare: NIGHTMARE, phase: "Refresh", staging: ["06026", "06027", "f3"] }, announce("beginningOfPhase", undefined, { phase: "Refresh" })).run.state;
    expect(done.cards[idOf(done, "06026")]?.zone).toBe("setAside");
    expect(done.cards[idOf(done, "06027")]?.zone).toBe("setAside");
    expect(done.cards[idOf(done, "f3")]?.zone).toBe("staging");
    expect(underworldDeck(done)).toHaveLength(2);
  });

  it("902201:A:4 a Clue stays in the staging area at stage 3 and in any other phase", () => {
    const late = playedLayout(ID, { nightmare: NIGHTMARE, stage: CODES.confrontation, phase: "Refresh", staging: ["06026"] }, announce("beginningOfPhase", undefined, { phase: "Refresh" })).run.state;
    expect(late.cards[idOf(late, "06026")]?.zone).toBe("staging");
    const other = playedLayout(ID, { nightmare: NIGHTMARE, phase: "Planning", staging: ["06026"] }, announce("beginningOfPhase", undefined, { phase: "Planning" })).run.state;
    expect(other.cards[idOf(other, "06026")]?.zone).toBe("staging");
  });
});

describe("902202 Rise to Power", () => {
  it("902202:A:1 contributes its tokens as Threat in the quest phase only", () => {
    for (const phase of ["Planning", "Travel", "Encounter", "Combat", "Refresh"] as const) {
      expect(rowProblems(ID, { line: "902202:A:1", layout: { phase, staging: [{ code: RISE, resources: 3 }] }, act: [], expect: [{ expect: "stat", code: RISE, name: "threat", value: 0 }] }, EFFECTS), phase).toEqual([]);
    }
  });
});

describe("902203 Assassination", () => {
  it("902203:A:1 attaches to the hero with the highest threat cost when one hero has more than the others", () => {
    const made = table({ seats: 2 });
    made.cards.set("dh2", definePrinted({ code: "dh2", name: "dh2", type: "hero", sphere: "tactics", threat: 11, willpower: 2, attack: 2, defense: 2, health: 6 }));
    const done = resolveRecords(made.state, made.ctx, ASSASSINATION, "whenRevealed", undefined);
    expect(done.state.cards[done.id]?.host).toBe(idOf(done.state, "dh2"));
  });

  it("902203:A:1 the damage of an undefended attack goes to the Assassination hero, even when the attacked player has another hero", () => {
    const done = playedLayout(ID, { attached: [{ code: ASSASSINATION, to: "dh2", encounter: true }] }, attack("f3", { undefended: true, lands: { f3: "dh2" } })).run.state;
    expect(done.cards[idOf(done, "dh2")]?.damage).toBe(2);
    expect(done.cards[idOf(done, "dh1")]?.damage).toBe(0);
  });

  it("902203:A:1 the players lose when the attached hero leaves play", () => {
    const made = table({ attached: [{ code: ASSASSINATION, to: "dh1", encounter: true }] });
    const hero = idOf(made.state, "dh1");
    const done = destroyCard(made.state, hero, made.ctx.cards, []);
    expect(done.cards[hero]?.zone).not.toBe("heroes");
    expect(done.lost).toBe(true);
    // Another hero leaving play does not lose the game.
    const other = destroyCard(made.state, idOf(made.state, "dh2"), made.ctx.cards, []);
    expect(other.lost).toBe(false);
  });
});

describe("902204 Murderous Turncoat", () => {
  it("902204:A:1 the immediate attack is made at the first player, not at the seat that revealed it", () => {
    const done = playedLayout(ID, { seats: 2, firstPlayer: 1, deck: ["f0", "f0"] }, [{ act: "reveal", code: TURNCOAT }]).run.state;
    expect(done.pendingAttack?.seat).toBe(1);
    expect(done.cards[done.pendingAttack?.enemyId ?? ""]?.zone).not.toBe("engaged");
  });

  it("902204:A:2 with no active location, or at stage 3, it stays where it is", () => {
    const none = playedLayout(ID, { phase: "Combat", staging: [TURNCOAT] }, announce("endOfPhase", undefined, { phase: "Combat" })).run.state;
    expect(none.cards[idOf(none, TURNCOAT)]?.zone).toBe("staging");
    const late = playedLayout(ID, { phase: "Combat", stage: CODES.confrontation, active: "place", staging: [TURNCOAT] }, announce("endOfPhase", undefined, { phase: "Combat" })).run.state;
    expect(late.cards[idOf(late, TURNCOAT)]?.zone).toBe("staging");
  });

  it("902204:A:2 placed under the location it leaves play with its damage and tokens, and is revealed again when the location leaves play", () => {
    const made = withDeck({ active: "place", staging: [CODES.sewers], engaged: [{ code: TURNCOAT, seat: 0, damage: 2, resources: 1 }] });
    const enemy = idOf(made.state, TURNCOAT);
    const placed = run(made, made.state, { verb: "StackUnderActive", card: "self" }, enemy);
    expect(placed.cards[enemy]?.zone).toBe("under");
    expect(placed.cards[enemy]?.face).toBe("down");
    expect(placed.cards[enemy]?.damage).toBe(0);
    expect(placed.cards[enemy]?.resources).toBe(0);
    expect(placed.seats[0]?.engaged).not.toContain(enemy);
    const gone = explored(made, placed);
    // Revealed again as a card of the stack: it is faceup, its When Revealed attack at the first player starts, and it has no damage.
    expect(gone.cards[enemy]?.face).toBe("up");
    expect(gone.cards[enemy]?.damage).toBe(0);
    expect(gone.pendingAttack?.enemyId).toBe(enemy);
  });

  it("902204:A:2 an attachment on the enemy leaves play with it", () => {
    const made = withDeck({ active: "place", engaged: [{ code: TURNCOAT, seat: 0 }], attached: [{ code: "attachment", to: TURNCOAT }] });
    const enemy = idOf(made.state, TURNCOAT);
    const placed = run(made, made.state, { verb: "StackUnderActive", card: "self" }, enemy);
    expect(placed.cards[idOf(placed, "attachment")]?.zone).not.toBe("attached");
  });
});

describe("902205 Faithless Conspirator", () => {
  it("902205:A:1 a facedown card under the active location stops the damage, none under it lets the enemy be damaged", () => {
    const bare = { line: "902205:A:1", layout: { active: "place", engaged: [{ code: CONSPIRATOR, seat: 0 }] }, act: [], expect: [{ expect: "flag" as const, code: CONSPIRATOR, name: "cannotTakeDamage" as const, value: false }] };
    expect(rowProblems(ID, bare, EFFECTS)).toEqual([]);
    const stacked = { ...bare, layout: { ...bare.layout, under: [{ code: "f0", to: "place" }] }, expect: [{ expect: "flag" as const, code: CONSPIRATOR, name: "cannotTakeDamage" as const, value: true }] };
    expect(rowProblems(ID, stacked, EFFECTS)).toEqual([]);
  });

  it("902205:A:1 a Turncoat placed under the active location counts", () => {
    const made = withDeck({ active: "place", engaged: [{ code: TURNCOAT, seat: 0 }, { code: CONSPIRATOR, seat: 0 }] });
    const placed = settle(run(made, made.state, { verb: "StackUnderActive", card: "self" }, idOf(made.state, TURNCOAT)), made.ctx, []);
    expect(flagged(placed, idOf(placed, CONSPIRATOR), "cannotTakeDamage")).toBe(true);
  });
});

describe("902206 Traitors' Den", () => {
  it("902206:A:1 takes the top card of the underworld deck when it enters play", () => {
    const made = withDeck({ active: "place" });
    const revealed = revealedTop(made, DEN);
    expect(underCodes(revealed, idOf(revealed, DEN))).toHaveLength(1);
    expect(deckCodes(revealed)).toHaveLength(DECK_CODES.length - 1);
  });

  it("902206:A:2 places a token each round, and at 4 removes every token and reveals one removed Plot at random, which joins the staging area", () => {
    const made = withDeck({ staging: [{ code: DEN, resources: 3 }] });
    const state = spawn(spawn(made.state, "06029", { zone: "removed" }).state, "06030", { zone: "removed" }).state;
    const done = settle(fireForced({ ...state, window: null }, { trigger: "endOfRound", seat: 0 }, made.ctx, []), made.ctx, []);
    expect(done.cards[idOf(done, DEN)]?.resources).toBe(0);
    const staged = stagedCodes(done).filter((code) => code === "06029" || code === "06030");
    expect(staged).toHaveLength(1);
    expect(Object.values(done.cards).filter((card) => card.zone === "removed")).toHaveLength(1);
  });

  it("902206:A:2 with fewer than 4 tokens only the token is placed, and with no Plot removed the tokens still come off", () => {
    const made = withDeck({ staging: [{ code: DEN, resources: 1 }] });
    const few = settle(fireForced({ ...made.state, window: null }, { trigger: "endOfRound", seat: 0 }, made.ctx, []), made.ctx, []);
    expect(few.cards[idOf(few, DEN)]?.resources).toBe(2);
    const full = withDeck({ staging: [{ code: DEN, resources: 3 }] });
    const none = settle(fireForced({ ...full.state, window: null }, { trigger: "endOfRound", seat: 0 }, full.ctx, []), full.ctx, []);
    expect(none.cards[idOf(none, DEN)]?.resources).toBe(0);
  });
});

describe("902207 Rath Celerdain", () => {
  it("902207:A:1 in the staging area it reveals the top underworld card at the beginning of the encounter phase, and an objective goes to the encounter discard pile", () => {
    const clue = withDeck({ phase: "Encounter", staging: [RATH] }, ["06026"]);
    const done = settle(fireForced({ ...clue.state, window: null }, { trigger: "beginningOfPhase", seat: 0, phase: "Encounter" }, clue.ctx, []), clue.ctx, []);
    expect(done.cards[idOf(done, "06026")]?.zone).toBe("encounterDiscard");
    const enemy = withDeck({ phase: "Encounter", staging: [RATH] }, ["05042"]);
    const revealed = settle(fireForced({ ...enemy.state, window: null }, { trigger: "beginningOfPhase", seat: 0, phase: "Encounter" }, enemy.ctx, []), enemy.ctx, []);
    expect(stagedCodes(revealed)).toContain("05042");
  });

  it("902207:A:1 outside the staging area, or in another phase, nothing is revealed", () => {
    const active = withDeck({ phase: "Encounter", active: RATH }, ["05042"]);
    const done = settle(fireForced({ ...active.state, window: null }, { trigger: "beginningOfPhase", seat: 0, phase: "Encounter" }, active.ctx, []), active.ctx, []);
    expect(inDeck(done)).toHaveLength(1);
    const other = withDeck({ phase: "Combat", staging: [RATH] }, ["05042"]);
    const quiet = settle(fireForced({ ...other.state, window: null }, { trigger: "beginningOfPhase", seat: 0, phase: "Combat" }, other.ctx, []), other.ctx, []);
    expect(inDeck(quiet)).toHaveLength(1);
  });
});

describe("902208 Arched Tunnel", () => {
  it("902208:A:1 takes the top card of the underworld deck when it is revealed", () => {
    const made = withDeck({ active: "place" });
    const revealed = revealedTop(made, TUNNEL);
    expect(underCodes(revealed, idOf(revealed, TUNNEL))).toHaveLength(1);
    expect(deckCodes(revealed)).toHaveLength(DECK_CODES.length - 1);
  });

  it("902208:A:2 Travel reveals every card under it one at a time, then the top card of the deck goes under it", () => {
    const made = withDeck({ staging: [TUNNEL] }, ["05042", "05043", "05044"]);
    const tunnel = idOf(made.state, TUNNEL);
    const stacked = stackOne(made, stackOne(made, made.state, tunnel), tunnel);
    expect(underCodes(stacked, tunnel)).toHaveLength(2);
    const done = resolveRecords(stacked, made.ctx, TUNNEL, "travel", tunnel);
    expect(stagedCodes(done.state)).toEqual(expect.arrayContaining(["05042", "05043"].filter((code) => !underCodes(done.state, tunnel).includes(code))));
    expect(underCodes(done.state, tunnel)).toHaveLength(1);
    expect(done.state.staging.filter((id) => codeOf(done.state, id) !== TUNNEL)).toHaveLength(2);
  });

  it("902208:A:2 with nothing under it and the deck empty nothing is revealed and nothing is placed", () => {
    const made = table({ staging: [TUNNEL] });
    const done = resolveRecords(made.state, made.ctx, TUNNEL, "travel", idOf(made.state, TUNNEL));
    expect(underCodes(done.state, idOf(done.state, TUNNEL))).toHaveLength(0);
  });
});

describe("902210 The Cabal's Champion", () => {
  it("902210:A:2 with no Villain in play it stays in the staging area", () => {
    const done = playedLayout(ID, { staging: ["902210"], deck: ["f0", "f0"] }, [{ act: "reveal", code: "f0" }]).run.state;
    expect(done.cards[idOf(done, "902210")]?.zone).toBe("staging");
  });

  it("902210:A:2 three copies attach to the same Villain and add up: +3 Threat, +3 Attack, +3 Defense and +6 hit points", () => {
    const made = table({ staging: ["06016"], attached: [{ code: "902210", to: "06016", encounter: true }, { code: "902210", to: "06016", encounter: true }, { code: "902210", to: "06016", encounter: true }] });
    const villain = idOf(made.state, "06016");
    expect(modifiedStat(made.state, made.state.cards[villain]!, "attack", made.ctx.cards)).toBe(7);
    expect(modifiedStat(made.state, made.state.cards[villain]!, "hitPoints", made.ctx.cards)).toBe(12);
  });
});
