// Rules: ltp.shadow-discard, rr.shadow-effects, rr.travel, rr.forced, rr.cannot, rr.lasting-effects, rr.effects, mec112.saga-staging-rules (data/rules/entries.json); ledger lines 907201:A:2, 907201:A:3, 907203:A:1, 907206:A:1, 907207:A:1, 907208:A:2, 907208:A:3. What a card-spec row
// cannot hold on the Shelob's Lair Nightmare deck: a record that leaves a case alone (a row that holds without the records is no row), the shadow cards kept past the combat phase, the bar on travel, the seat of a destroyed character, a card that enters play after a
// lasting effect began and the end of a lasting effect that prints no duration. Each test title starts with the line it covers (scripts/checks/spec-coverage.test.ts).
import { describe, expect, it } from "vitest";

import { EFFECTS } from "../../../effects/index.ts";
import { discardShadows } from "../../../rules/combat/shadow.ts";
import { flaggedByClass } from "../../../rules/core/holder-classes.ts";
import { printedOf } from "../../../rules/core/printed.ts";
import { expireModifiers, flagged, updateCard, type ScenarioState } from "../../../rules/core/state.ts";
import { moveCard, shadowCards, spawn } from "../../../rules/core/zones.ts";
import { settle } from "../../../rules/engine/machine.ts";
import { legalTargets } from "../../../rules/engine/reduce.ts";
import { runInstruction } from "../../../rules/interpret/interpret.ts";
import { fireForced } from "../../../rules/windows/triggers.ts";
import { doRefresh } from "../../../rules/engine/refresh.ts";
import { idOf, tableFromLayout, type Layout } from "../../../../test/harness/scene-kit.ts";
import { playedLayout } from "../../../../test/harness/card-spec-play.ts";
import { attack, defend, endRound, reveal, resourcesOn, rowProblems, stat, zone, type Row } from "../../../../test/harness/card-spec.ts";

const ID = "shelobs-lair";
const SHELOB = "144040";
const CLEFT = "144045";
const at = (layout: Layout = {}, effects = EFFECTS) => tableFromLayout(ID, layout, { effects });
const holds = (row: Row): void => expect(rowProblems(ID, row, EFFECTS)).toEqual([]);
const without = (line: string) => EFFECTS.filter((effect) => !effect.lines.includes(line));
const shadowsOn = (state: ScenarioState, code: string): number => shadowCards(state.cards[idOf(state, code)]).length;

describe("the shadow cards Shelob keeps", () => {
  const afterCombat = (effects = EFFECTS): ScenarioState => {
    const made = at({ nightmare: "907201", engaged: [{ code: SHELOB, seat: 0 }, { code: "f3", seat: 0 }], deck: ["f0", "f0", "f0"] }, effects);
    const dealt = runInstruction(made.state, { verb: "DealShadowInPlay" }, { seat: 0, sourceId: null }, made.ctx, []);
    return discardShadows(dealt);
  };
  it("907201:A:2 keeps the facedown shadow cards of Shelob at the end of the combat phase and discards those of another enemy", () => {
    const done = afterCombat();
    expect(shadowsOn(done, SHELOB)).toBe(1);
    expect(shadowsOn(done, "f3")).toBe(0);
  });
  it("907201:A:2 discards the card an attack turned up on Shelob, and every card without the setup card", () => {
    const made = at({ nightmare: "907201", engaged: [{ code: SHELOB, seat: 0 }], deck: ["f0", "f0"] });
    const dealt = runInstruction(made.state, { verb: "DealShadowInPlay" }, { seat: 0, sourceId: null }, made.ctx, []);
    const shadowId = dealt.cards[idOf(dealt, SHELOB)]?.shadowId ?? "";
    expect(shadowsOn(discardShadows(updateCard(dealt, shadowId, { face: "up" })), SHELOB)).toBe(0);
    expect(shadowsOn(afterCombat(without("907201:A:2")), SHELOB)).toBe(0);
  });
});

describe("Cleft of Cirith Ungol's bar on travel", () => {
  const targets = (effects = EFFECTS): string[] => {
    const made = at({ phase: "Travel", nightmare: "907201", staging: [CLEFT, "144046", "144043", SHELOB], engaged: ["f3"], deck: ["f0"] }, effects);
    return legalTargets({ ...made.state, window: { kind: "travel" } }, { type: "Travel" }, made.ctx).map((id) => made.state.cards[id]?.code ?? id);
  };
  it("907201:A:3 allows only Cleft of Cirith Ungol while it is in the staging area, and any location without the setup card", () => {
    expect(targets()).toEqual([CLEFT]);
    expect(targets(without("907201:A:3")).sort()).toEqual([CLEFT, "144043", "144046"].sort());
  });
  it("907201:A:3 bars no location while Cleft of Cirith Ungol is not in the staging area", () => {
    const made = at({ phase: "Travel", nightmare: "907201", staging: ["144046", "144043"], engaged: ["f3"], deck: ["f0"] });
    expect(legalTargets({ ...made.state, window: { kind: "travel" } }, { type: "Travel" }, made.ctx)).toHaveLength(2);
  });
});

describe("what the Nightmare cards leave alone", () => {
  it("907203:A:1 Torech Ungol gives Shelob nothing while it is the active location", () =>
    holds({ line: "907203:A:1", layout: { active: "907203", staging: [SHELOB] }, act: [], expect: [stat(SHELOB, "attack", 4), stat(SHELOB, "defense", 4)] }));
  it("907208:A:2 Growing Stench is discarded as a revealed treachery when Shelob is out of play", () =>
    holds({ line: "907208:A:2", layout: { deck: ["f0", "f0"] }, act: reveal("907208"), expect: zone("907208", "encounterDiscard") }));
  it("907208:A:3 Growing Stench's Shadow places no resource on an attacker that is not Shelob, and none when Shelob's attack destroys no character", () => {
    holds({ line: "907208:A:3", layout: { play: [{ code: "ally", damage: 1 }], staging: [SHELOB] }, act: [attack("f3", { shadow: "907208" }), defend("ally")], expect: resourcesOn(SHELOB, 0) });
    holds({ line: "907208:A:3", layout: { engaged: [{ code: SHELOB, seat: 0 }] }, act: attack(SHELOB, { shadow: "907208", undefended: true }), expect: resourcesOn(SHELOB, 0) });
  });
});

describe("Under-gate Sentry's Forced effect", () => {
  const destroyed = (seat: number): ScenarioState => {
    const made = at({ seats: 2, hand: [{ code: "filler", seat: 0 }, { code: "filler", seat: 1 }], play: [{ code: "ally", seat }], engaged: [{ code: "907206", seat: 0 }] });
    const event = { trigger: "characterDestroyedByAttack", seat, subject: idOf(made.state, "ally"), other: idOf(made.state, "907206") } as const;
    return settle(fireForced({ ...made.state, window: null }, event, made.ctx, []), made.ctx, []);
  };
  it("907206:A:1 makes the engaged player discard a random card when a character they control is destroyed, and no other player", () => {
    expect(destroyed(0).seats[0]?.hand).toHaveLength(0);
    expect(destroyed(0).seats[1]?.hand).toHaveLength(1);
  });
  it("907206:A:1 does nothing when the destroyed character is controlled by another player, a Sentinel defender for example", () => {
    const done = destroyed(1);
    expect(done.seats[0]?.hand).toHaveLength(1);
    expect(done.seats[1]?.hand).toHaveLength(1);
  });
});

describe("Impenetrable Dark's lasting effect", () => {
  it("907207:A:1 reaches a character that enters play later in the round, and the refresh phase still readies the characters it exhausted", () => {
    const done = playedLayout(ID, { committed: ["dh1", "dh2"], deck: ["f0"] }, reveal("907207"));
    const entered = spawn(done.run.state, "ally", { zone: "play", seat: 0 });
    const card = entered.state.cards[entered.id]!;
    expect(flaggedByClass(entered.state, card, printedOf(done.table.cards, "ally"), "cannotReadyByPlayerCard")).toBe(true);
    // The refresh phase's step is a framework effect, no player card effect: it readies what the card exhausted.
    expect(done.run.state.cards[idOf(done.run.state, "dh1")]?.exhausted).toBe(true);
    const refreshed = doRefresh(done.run.state, done.table.ctx, []);
    expect(refreshed.cards[idOf(refreshed, "dh1")]?.exhausted).toBe(false);
    expect(refreshed.cards[idOf(refreshed, "dh2")]?.exhausted).toBe(false);
  });
});

describe("Growing Stench's duration", () => {
  it("907208:A:3 keeps the defending character from readying after the round ends, until it leaves play", () => {
    const done = playedLayout(ID, { play: ["ally"] }, [attack("f3", { shadow: "907208" }), defend("ally"), endRound]);
    const id = idOf(done.run.state, "ally");
    expect(flagged(done.run.state, id, "cannotReady")).toBe(true);
    const left = moveCard(done.run.state, id, { zone: "discard", seat: 0 });
    const back = moveCard(left, id, { zone: "play", seat: 0 });
    expect(flagged(back, id, "cannotReady")).toBe(false);
  });
});

describe("how long the lasting effects of Impenetrable Dark last", () => {
  it("907207:A:1 bars readying by player card effects until the end of the round, and no longer after it", () => {
    const done = playedLayout(ID, { committed: ["dh1"], deck: ["f0"] }, reveal("907207"));
    const barred = (state: ScenarioState): boolean => flaggedByClass(state, state.cards[idOf(state, "dh1")]!, printedOf(done.table.cards, "dh1"), "cannotReadyByPlayerCard");
    expect(barred(done.run.state)).toBe(true);
    expect(barred(expireModifiers(done.run.state, ["endOfRound"]))).toBe(false);
  });
  it("907207:A:2 keeps the exhausted character from readying until the end of the round, and no longer after it", () => {
    const done = playedLayout(ID, {}, attack("f3", { shadow: "907207", undefended: true }));
    const id = idOf(done.run.state, "dh1");
    expect(flagged(done.run.state, id, "cannotReady")).toBe(true);
    expect(flagged(expireModifiers(done.run.state, ["endOfRound"]), id, "cannotReady")).toBe(false);
  });
});
